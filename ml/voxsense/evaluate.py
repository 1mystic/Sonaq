"""Evaluation (ML-PLAN section 7) and go/no-go gates (section 8).

  python -m voxsense.evaluate --data DIR --ckpt student_full/student.pt \
      --ablation student_nofilm/student.pt --onnx voxsense-tiny.int8.onnx --out metrics.json
"""
from __future__ import annotations

import argparse
import json
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

from . import config as C


# ------------------------------------------------------------ metric helpers --


def macro_f1(y: np.ndarray, p: np.ndarray, n: int = C.N_REG) -> float:
    from sklearn.metrics import f1_score
    if len(y) == 0:
        return float("nan")
    return float(f1_score(y, p, average="macro", labels=[k for k in range(n) if (y == k).any()], zero_division=0))


def auroc(y: np.ndarray, s: np.ndarray) -> float:
    from sklearn.metrics import roc_auc_score
    return float(roc_auc_score(y, s)) if len(np.unique(y)) == 2 else float("nan")


def quick_metrics(d: dict) -> dict:
    """Cheap validation summary used during training."""
    known = d["reg_y"] >= 0
    f1 = macro_f1(d["reg_y"][known], d["reg"][known]) if known.any() else 0.0
    aucs = []
    for k in range(C.N_TECH):
        m = d["tech_y"][:, k] >= 0
        a = auroc(d["tech_y"][m, k], d["tech_p"][m, k]) if m.any() else float("nan")
        if not np.isnan(a):
            aucs.append(a)
    return {"register_macro_f1": round(f1, 4), "technique_macro_auroc": round(float(np.mean(aucs)) if aucs else 0.0, 4)}


def pitch_controlled_accuracy(y: np.ndarray, p: np.ndarray, midi: np.ndarray, bin_semitones: float = 3.0) -> float:
    """Balanced accuracy inside matched pitch bins, averaged over bins that contain >= 2 register classes.
    A model that infers register from pitch alone scores near chance here."""
    scores = []
    bins = np.floor(midi / bin_semitones)
    for b in np.unique(bins):
        m = (bins == b) & (y >= 0)
        classes = np.unique(y[m])
        if len(classes) < 2 or m.sum() < 10:
            continue
        scores.append(np.mean([(p[m & (y == c)] == c).mean() for c in classes]))
    return float(np.mean(scores)) if scores else float("nan")


def spearman(a: np.ndarray, b: np.ndarray) -> float:
    from scipy.stats import spearmanr
    return float(spearmanr(a, b).statistic) if len(a) > 2 else float("nan")


def ece(prob: np.ndarray, y: np.ndarray, bins: int = 10) -> float:
    edges = np.linspace(0, 1, bins + 1)
    e = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (prob > lo) & (prob <= hi)
        if m.any():
            e += m.mean() * abs(prob[m].mean() - y[m].mean())
    return float(e)


def fit_temperature(logit: np.ndarray, y: np.ndarray) -> float:
    ts = np.linspace(0.3, 5.0, 95)
    def nll(t: float) -> float:
        p = 1 / (1 + np.exp(-logit / t))
        return float(-np.mean(y * np.log(p + 1e-9) + (1 - y) * np.log(1 - p + 1e-9)))
    return float(ts[int(np.argmin([nll(t) for t in ts]))])


def threshold_for_precision(y: np.ndarray, s: np.ndarray, target: float = 0.90) -> float:
    from sklearn.metrics import precision_recall_curve
    p, r, t = precision_recall_curve(y, s)
    ok = np.where(p[:-1] >= target)[0]
    return float(t[ok[0]]) if len(ok) else 1.01


def best_f1_threshold(y: np.ndarray, s: np.ndarray) -> float:
    ts = np.linspace(0.05, 0.95, 37)
    f = [((s >= t) == (y == 1)).mean() if y.sum() == 0 else (2 * ((s >= t) & (y == 1)).sum() / max(1, (s >= t).sum() + (y == 1).sum())) for t in ts]
    return float(ts[int(np.argmax(f))])


# ---------------------------------------------------------------- inference ---


def predict(model, ds, logmel, dev, codec: bool = False, batch: int = 128) -> dict:
    import torch
    from torch.utils.data import DataLoader
    from .augment import codec_roundtrip
    model.eval()
    acc = defaultdict(list)
    with torch.no_grad():
        for b in DataLoader(ds, batch_size=batch, shuffle=False, num_workers=2):
            wav = b["wav"]
            if codec:
                wav = torch.stack([codec_roundtrip(w, 32) for w in wav])
            o = model.forward_train(logmel(wav.to(dev)), b["aux"].to(dev))
            acc["pos"].append(o["pos"].cpu())
            acc["reg_logits"].append(o["reg_logits"].cpu())
            acc["tech_logits"].append(o["tech_logits"].cpu())
            acc["strain_logit"].append(o["strain_logit"].cpu())
            for k in ("reg", "tech", "strain", "midi"):
                acc[k + "_y" if k != "midi" else "midi"].append(b[k])
    r = {k: torch.cat(v).numpy() for k, v in acc.items()}
    r["reg"] = r["reg_logits"].argmax(1)
    r["tech_p"] = 1 / (1 + np.exp(-r["tech_logits"]))
    return r


def evaluate_split(r: dict, thr: dict | None = None) -> dict:
    known = r["reg_y"] >= 0
    m: dict = {}
    m["register_macro_f1"] = macro_f1(r["reg_y"][known], r["reg"][known]) if known.any() else float("nan")
    m["register_spearman"] = spearman(r["pos"][known], r["reg_y"][known]) if known.any() else float("nan")
    m["pitch_controlled_acc"] = pitch_controlled_accuracy(r["reg_y"], r["reg"], r["midi"])
    aucs, f1s, th = {}, [], {}
    for k, name in enumerate(C.TECHNIQUES):
        mk = r["tech_y"][:, k] >= 0
        if not mk.any():
            continue
        y, s = r["tech_y"][mk, k].astype(int), r["tech_p"][mk, k]
        a = auroc(y, s)
        if np.isnan(a):
            continue
        aucs[name] = a
        t = (thr or {}).get("tech", {}).get(name) or best_f1_threshold(y, s)
        th[name] = t
        pred = s >= t
        tp = (pred & (y == 1)).sum()
        f1s.append(2 * tp / max(1, pred.sum() + (y == 1).sum()))
    m["technique_auroc"] = aucs
    m["technique_macro_auroc"] = float(np.mean(list(aucs.values()))) if aucs else float("nan")
    m["technique_macro_f1"] = float(np.mean(f1s)) if f1s else float("nan")
    m["tech_thresholds"] = th
    ms = r["strain_y"] >= 0
    if ms.any() and len(np.unique(r["strain_y"][ms])) == 2:
        y, lg = r["strain_y"][ms].astype(int), r["strain_logit"][ms]
        T = (thr or {}).get("T") or fit_temperature(lg, y)
        p = 1 / (1 + np.exp(-lg / T))
        t = (thr or {}).get("strain") or threshold_for_precision(y, p)
        pred = p >= t
        m["strain_auroc"] = auroc(y, p)
        m["strain_precision"] = float((y[pred] == 1).mean()) if pred.any() else float("nan")
        m["strain_recall_at_p90"] = float(((pred) & (y == 1)).sum() / max(1, (y == 1).sum()))
        m["strain_ece_calibrated"] = ece(p, y)
        m["strain_temperature"], m["strain_threshold"] = T, t
    return m


def fairness(model, ds, logmel, dev) -> dict:
    r = predict(model, ds, logmel, dev)
    res = {}
    for key in ("sex", "lang", "dataset"):
        groups = np.array(ds.group(key))
        per = {}
        for g in np.unique(groups):
            mk = (groups == g) & (r["reg_y"] >= 0)
            if mk.sum() >= 30:
                per[str(g)] = macro_f1(r["reg_y"][mk], r["reg"][mk])
        if per:
            mean = float(np.mean(list(per.values())))
            res[key] = {"groups": per, "mean": mean,
                        "flagged": [g for g, v in per.items() if (mean - v) * 100 > C.GATES["fairness_max_gap_points"]],
                        "max_gap_points": max((mean - v) * 100 for v in per.values())}
    return res


def onnx_latency(path: str, runs: int = 50) -> float:
    import onnxruntime as ort
    s = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
    feed = {C.ONNX_INPUT_MEL: np.random.randn(1, C.N_FRAMES, C.N_MELS).astype(np.float32) - 4,
            C.ONNX_INPUT_AUX: np.zeros((1, C.N_FRAMES, C.AUX_CH), np.float32)}
    for _ in range(5):
        s.run(None, feed)
    t = time.perf_counter()
    for _ in range(runs):
        s.run(None, feed)
    return (time.perf_counter() - t) / runs * 1000


def check_gates(m: dict) -> bool:
    g = C.GATES
    rows = []
    def add(name: str, val, ok: bool | None, thr: str) -> None:
        rows.append((name, val, "PASS" if ok else "FAIL" if ok is not None else "FAIL (not measured)", thr))
    f1 = m.get("phone_mic", {}).get("register_macro_f1", m["test"]["register_macro_f1"])
    add("register macro-F1 (singer-disjoint, phone-mic if present)", f1, f1 >= g["register_macro_f1"], f">= {g['register_macro_f1']}")
    gain = m.get("pcrg_gain_points")
    add("pitch-controlled gain vs no-FiLM ablation (points)", gain, None if gain is None else gain >= g["pcrg_gain_points"], f">= {g['pcrg_gain_points']}")
    a = m["test"]["technique_macro_auroc"]
    add("technique macro-AUROC", a, a >= g["technique_macro_auroc"], f">= {g['technique_macro_auroc']}")
    sp = m["test"].get("strain_precision")
    add("strain precision at threshold (advisory)", sp, None if sp is None else sp >= g["strain_precision"], f">= {g['strain_precision']}")
    mb = m.get("model_mb")
    add("model size int8 (MB)", mb, None if mb is None else mb <= g["model_mb"], f"<= {g['model_mb']}")
    lat = m.get("latency_ms_native_cpu")
    add("latency per 1 s window (native CPU proxy; confirm on a phone in WASM)", lat, None if lat is None else lat <= g["latency_ms"], f"<= {g['latency_ms']}")
    gap = max([v["max_gap_points"] for v in m.get("fairness", {}).values()] or [0.0])
    add("fairness max group gap (points)", gap, gap <= g["fairness_max_gap_points"], f"<= {g['fairness_max_gap_points']}")
    print("\n=== GO / NO-GO GATES ===")
    for name, val, res, thr in rows:
        v = "n/a" if val is None else f"{val:.3f}" if isinstance(val, float) else str(val)
        print(f"[{res:>20}] {name}: {v} (need {thr})")
    allok = all(r[2] == "PASS" for r in rows)
    print("OVERALL:", "GO" if allok else "NO-GO")
    return allok


def load_student(path: str, dev):
    import torch
    from .student import StudentConfig, VoxSenseTiny
    ck = torch.load(path, map_location=dev)
    model = VoxSenseTiny(StudentConfig.from_dict(ck["cfg"])).to(dev)
    model.load_state_dict(ck["model"])
    return model.eval()


def main() -> None:
    import torch
    from .dataset import ShardDataset
    from .features import LogMel
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--ckpt", required=True)
    ap.add_argument("--ablation", help="student trained with --no-film, for the PCRG gain gate")
    ap.add_argument("--onnx", help="exported int8 model for the size and latency gates")
    ap.add_argument("--out", default="metrics.json")
    a = ap.parse_args()
    dev = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logmel = LogMel().to(dev)
    model = load_student(a.ckpt, dev)
    val, test = ShardDataset(a.data, "val"), ShardDataset(a.data, "test")

    rv = predict(model, val, logmel, dev)
    mv = evaluate_split(rv)
    thr = {"tech": mv["tech_thresholds"], "T": mv.get("strain_temperature"), "strain": mv.get("strain_threshold")}
    rt = predict(model, test, logmel, dev)
    out: dict = {"val": mv, "test": evaluate_split(rt, thr)}

    phone = ShardDataset(a.data, "test", datasets=("inhouse",))
    if len(phone):
        out["phone_mic"] = evaluate_split(predict(model, phone, logmel, dev), thr)
    out["codec_degraded"] = evaluate_split(predict(model, test, logmel, dev, codec=True), thr)
    out["fairness"] = fairness(model, test, logmel, dev)

    if a.ablation:
        mb = load_student(a.ablation, dev)
        ab = evaluate_split(predict(mb, test, logmel, dev))
        out["ablation_no_film"] = ab
        out["pcrg_gain_points"] = (out["test"]["pitch_controlled_acc"] - ab["pitch_controlled_acc"]) * 100
    if a.onnx:
        out["model_mb"] = Path(a.onnx).stat().st_size / 1024 / 1024
        out["latency_ms_native_cpu"] = onnx_latency(a.onnx)

    Path(a.out).write_text(json.dumps(out, indent=1, default=float))
    print(json.dumps({k: out[k] for k in ("test",) if k in out}, indent=1, default=float))
    check_gates(out)


if __name__ == "__main__":
    main()
