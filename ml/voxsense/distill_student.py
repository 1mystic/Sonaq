"""Step 4 and 5: train VoxSense-Tiny (with PCRG) by distillation, or an ablation.

  python -m voxsense.distill_student --data DIR --targets teacher/teacher_targets.npz --out student_full
  python -m voxsense.distill_student --data DIR --targets ... --out student_nofilm --no-film       # ablations
  python -m voxsense.distill_student --data DIR --targets ... --out student_noadv  --no-adv
  python -m voxsense.distill_student --data DIR --targets ... --out student_softmax --no-ordinal
  python -m voxsense.distill_student --data DIR --out student_nokd --no-kd                          # no teacher
"""
from __future__ import annotations

import argparse
import copy
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import DataLoader, WeightedRandomSampler

from . import config as C
from .augment import WaveAugment, spec_augment, mixup_same_register
from .dataset import ShardDataset, class_weights
from .evaluate import quick_metrics
from .features import LogMel
from .losses import HintAdapter, dann_lambda, student_loss
from .student import StudentConfig, VoxSenseTiny, count_params
from .train_teacher import seed_all, to_dev


class EMA:
    def __init__(self, model: torch.nn.Module, decay: float = 0.999) -> None:
        self.m = copy.deepcopy(model).eval()
        self.decay = decay
        for p in self.m.parameters():
            p.requires_grad = False

    @torch.no_grad()
    def update(self, model: torch.nn.Module) -> None:
        for e, p in zip(self.m.state_dict().values(), model.state_dict().values()):
            if e.dtype.is_floating_point:
                e.mul_(self.decay).add_(p.detach(), alpha=1 - self.decay)
            else:
                e.copy_(p)


@torch.no_grad()
def run_eval(model: VoxSenseTiny, dl: DataLoader, logmel: LogMel, dev) -> dict:
    model.eval()
    acc = {"reg": [], "pos": [], "tech_p": [], "tech_y": [], "reg_y": [], "midi": []}
    for b in dl:
        b = to_dev(b, dev)
        o = model.forward_train(logmel(b["wav"]), b["aux"])
        acc["reg"].append(o["reg_logits"].argmax(1).cpu())
        acc["pos"].append(o["pos"].cpu())
        acc["tech_p"].append(torch.sigmoid(o["tech_logits"]).cpu())
        acc["tech_y"].append(b["tech"].cpu())
        acc["reg_y"].append(b["reg"].cpu())
        acc["midi"].append(b["midi"].cpu())
    return quick_metrics({k: torch.cat(v).numpy() for k, v in acc.items()})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--targets", help="teacher_targets.npz (train split order)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--epochs", type=int, default=60)
    ap.add_argument("--batch", type=int, default=256)
    ap.add_argument("--lr", type=float, default=3e-3)
    ap.add_argument("--seed", type=int, default=C.SEED)
    ap.add_argument("--no-film", action="store_true")
    ap.add_argument("--no-adv", action="store_true")
    ap.add_argument("--no-ordinal", action="store_true")
    ap.add_argument("--no-kd", action="store_true")
    ap.add_argument("--noise-dir")
    ap.add_argument("--ir-dir")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--l-tech", type=float, default=1.0)
    ap.add_argument("--l-strain", type=float, default=0.5)
    ap.add_argument("--l-kd", type=float, default=1.0)
    ap.add_argument("--l-adv", type=float, default=0.3)
    a = ap.parse_args()
    seed_all(a.seed)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    use_kd = not a.no_kd and a.targets is not None
    cfg = StudentConfig(use_film=not a.no_film, use_adv=not a.no_adv, ordinal=not a.no_ordinal)
    model = VoxSenseTiny(cfg).to(dev)
    print("params", count_params(model))
    ema = EMA(model)
    logmel = LogMel().to(dev)
    adapter = HintAdapter(2 * cfg.dim, C.TEACHER_DIM).to(dev) if use_kd else None

    tgt_all = None
    if use_kd:
        z = np.load(a.targets)
        tgt_all = {k: torch.from_numpy(z[k].astype(np.float32)) for k in z.files}

    tr = ShardDataset(a.data, "train", augment=WaveAugment(a.noise_dir, a.ir_dir), jitter_f0=True)
    va = ShardDataset(a.data, "val")
    if tgt_all is not None:
        assert len(tgt_all["pos"]) == len(tr), "teacher targets must match the train split order (re-run --dump)"
    sampler = WeightedRandomSampler(class_weights(tr), num_samples=len(tr), replacement=True)
    dl_tr = DataLoader(tr, batch_size=a.batch, sampler=sampler, num_workers=a.workers, drop_last=True, pin_memory=True)
    dl_va = DataLoader(va, batch_size=128, shuffle=False, num_workers=a.workers)

    params = list(model.parameters()) + (list(adapter.parameters()) if adapter else [])
    opt = torch.optim.AdamW(params, lr=a.lr, weight_decay=0.02)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=a.lr, total_steps=a.epochs * len(dl_tr), pct_start=0.15)
    w = {"tech": a.l_tech, "strain": a.l_strain, "kd": a.l_kd if use_kd else 0.0, "adv": a.l_adv}
    scaler = torch.amp.GradScaler("cuda", enabled=dev.type == "cuda")

    best, step, total = -1.0, 0, a.epochs * len(dl_tr)
    for ep in range(a.epochs):
        model.train()
        for b in dl_tr:
            b = to_dev(b, dev)
            tgt = None
            if tgt_all is not None:
                idx = b["uid"].cpu()
                tgt = {k: v[idx].to(dev) for k, v in tgt_all.items()}
            lam = dann_lambda(step / total)
            with torch.no_grad():
                mel = logmel(b["wav"])
                mel = spec_augment(mel)
                if step % 4 == 0:
                    mel = mixup_same_register(mel, b["reg"])
            with torch.autocast(device_type=dev.type, dtype=torch.float16, enabled=dev.type == "cuda"):
                o = model.forward_train(mel, b["aux"], adv_lambda=lam)
            o = {k: v.float() for k, v in o.items()}
            loss, parts = student_loss(o, b, tgt, getattr(model.protos, "protos", None), adapter, w, ordinal=cfg.ordinal)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.unscale_(opt)
            torch.nn.utils.clip_grad_norm_(params, 2.0)
            scaler.step(opt)
            scaler.update()
            sched.step()
            ema.update(model)
            step += 1
            if step % 100 == 0:
                print(f"ep {ep} step {step}/{total} loss {loss.item():.4f} {parts}")
        m = run_eval(ema.m, dl_va, logmel, dev)
        score = m["register_macro_f1"] + m["technique_macro_auroc"]
        print(f"ep {ep} val(EMA) {m}")
        if score > best:
            best = score
            torch.save({"model": ema.m.state_dict(), "cfg": cfg.to_dict(), "val": m, "epoch": ep}, out / "student.pt")
    print("best", best)


if __name__ == "__main__":
    main()
