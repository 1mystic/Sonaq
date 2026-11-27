"""Step 1 and 3: fine-tune the WavLM teacher, then dump soft targets for distillation.

  python -m voxsense.train_teacher --data /kaggle/input/voxsense-features --out /kaggle/working/teacher
  python -m voxsense.train_teacher --data ... --out ... --dump     # step 3, after training
"""
from __future__ import annotations

import argparse
import random
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader, WeightedRandomSampler

from . import config as C
from .augment import WaveAugment
from .dataset import ShardDataset, class_weights
from .evaluate import quick_metrics
from .teacher import Teacher, teacher_loss


def seed_all(s: int) -> None:
    random.seed(s)
    np.random.seed(s)
    torch.manual_seed(s)
    torch.cuda.manual_seed_all(s)


def to_dev(b: dict, dev) -> dict:
    return {k: v.to(dev, non_blocking=True) if torch.is_tensor(v) else v for k, v in b.items()}


@torch.no_grad()
def run_eval(model: Teacher, dl: DataLoader, dev) -> dict:
    model.eval()
    outs = {"reg": [], "pos": [], "tech_p": [], "tech_y": [], "reg_y": [], "midi": []}
    for b in dl:
        b = to_dev(b, dev)
        with torch.autocast(device_type=dev.type, dtype=torch.float16, enabled=dev.type == "cuda"):
            o = model(b["wav"])
        outs["reg"].append(o["reg_logits"].float().argmax(1).cpu())
        outs["pos"].append(o["pos"].float().cpu())
        outs["tech_p"].append(torch.sigmoid(o["tech_logits"].float()).cpu())
        outs["tech_y"].append(b["tech"].cpu())
        outs["reg_y"].append(b["reg"].cpu())
        outs["midi"].append(b["midi"].cpu())
    return quick_metrics({k: torch.cat(v).numpy() for k, v in outs.items()})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--epochs", type=int, default=12)
    ap.add_argument("--freeze-epochs", type=int, default=2)
    ap.add_argument("--unfreeze-top", type=int, default=6)
    ap.add_argument("--batch", type=int, default=32)
    ap.add_argument("--lr-enc", type=float, default=2e-5)
    ap.add_argument("--lr-head", type=float, default=1e-3)
    ap.add_argument("--noise-dir")
    ap.add_argument("--ir-dir")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--dump", action="store_true", help="step 3: write teacher soft targets for the train split")
    a = ap.parse_args()
    seed_all(C.SEED)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = Teacher().to(dev)

    if a.dump:
        model.load_state_dict(torch.load(out / "teacher.pt", map_location=dev)["model"])
        model.eval()
        ds = ShardDataset(a.data, "train")                    # no augmentation: clean soft labels
        dl = DataLoader(ds, batch_size=64, shuffle=False, num_workers=a.workers)
        keys = ["reg_logits", "pos", "tech_logits", "strain_logit", "pooled"]
        acc = {k: [] for k in keys}
        with torch.no_grad():
            for b in dl:
                with torch.autocast(device_type=dev.type, dtype=torch.float16, enabled=dev.type == "cuda"):
                    o = model(b["wav"].to(dev))
                for k in keys:
                    acc[k].append(o[k].float().cpu().numpy().astype(np.float16 if k == "pooled" else np.float32))
        np.savez(out / "teacher_targets.npz", **{k: np.concatenate(v) for k, v in acc.items()})
        print("wrote", out / "teacher_targets.npz")
        return

    aug = WaveAugment(a.noise_dir, a.ir_dir)
    tr = ShardDataset(a.data, "train", augment=aug)
    va = ShardDataset(a.data, "val")
    sampler = WeightedRandomSampler(class_weights(tr), num_samples=len(tr), replacement=True)
    dl_tr = DataLoader(tr, batch_size=a.batch, sampler=sampler, num_workers=a.workers, drop_last=True, pin_memory=True)
    dl_va = DataLoader(va, batch_size=64, shuffle=False, num_workers=a.workers)

    scaler = torch.amp.GradScaler("cuda", enabled=dev.type == "cuda")
    best = -1.0
    total_steps = a.epochs * len(dl_tr)
    opt = None
    sched = None
    for ep in range(a.epochs):
        if ep == 0:
            model.freeze_encoder()
        if ep == a.freeze_epochs or ep == 0 and a.freeze_epochs == 0:
            model.unfreeze_top(a.unfreeze_top)
        if ep in (0, a.freeze_epochs):  # (re)build the optimiser when the trainable set changes
            enc = [p for p in model.encoder.parameters() if p.requires_grad]
            groups = [{"params": list(model.head_parameters()), "lr": a.lr_head}]
            if enc:
                groups.append({"params": enc, "lr": a.lr_enc})
            opt = torch.optim.AdamW(groups, weight_decay=0.01)
            remaining = total_steps - ep * len(dl_tr)
            sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=[g["lr"] for g in groups], total_steps=max(remaining, 1), pct_start=0.1)
        model.train()
        if ep < a.freeze_epochs:
            model.encoder.eval()
        for i, b in enumerate(dl_tr):
            b = to_dev(b, dev)
            with torch.autocast(device_type=dev.type, dtype=torch.float16, enabled=dev.type == "cuda"):
                o = model(b["wav"])
                loss = teacher_loss({k: v.float() for k, v in o.items()}, b)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.unscale_(opt)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(opt)
            scaler.update()
            sched.step()
            if i % 100 == 0:
                print(f"ep {ep} it {i}/{len(dl_tr)} loss {loss.item():.4f}")
        m = run_eval(model, dl_va, dev)
        score = m["register_macro_f1"] + m["technique_macro_auroc"]
        print(f"ep {ep} val {m}")
        if score > best:
            best = score
            torch.save({"model": model.state_dict(), "val": m, "epoch": ep}, out / "teacher.pt")
    print("best val score", best)


if __name__ == "__main__":
    main()
