"""Step 0 (CPU): download notes, clean, window, split, cache fp16 shards.

DATASETS (download yourself, verify each licence before use; see ml/README.md)
  VocalSet 1.2  https://zenodo.org/records/1193957  (CC BY 4.0)
      unzip so that   <root>/FULL/<singer f1..m11>/<excerpts|techniques>/<tech>/*.wav  exists
      (the zip is called VocalSet1-2.zip and contains a top-level "FULL" folder)
  GTSinger      https://github.com/GTSinger/GTSinger  (CC BY-NC-SA 4.0, non-commercial)
      layout (verify after download): <root>/<Language>/<Singer>/<Technique>/<Song>/<Group>/*.wav
      with a sibling .json per wav. We only read the folder names; adjust
      `gtsinger_records()` if your copy differs.
  In-house      a CSV with columns: path,singer,sex,lang,register,techniques,strain
      register in {chest,mix,head,falsetto,''}; techniques is '|' separated; strain in {0,1,''}.

OUTPUT (one folder, upload it as a Kaggle Dataset called `voxsense-features`):
  meta.jsonl            one JSON row per 1 s window
  splits.json           singer -> train|val|test
  singer_range.json     singer -> [lo_midi, hi_midi] (5th/95th percentile of voiced F0)
  <split>-NNNN.npz      wav [N,16000] fp16, midi [N,97] fp16 (0 where unvoiced),
                        voiced [N,97] fp16 (0..1)

Usage:
  python -m voxsense.data_prep --vocalset /kaggle/input/vocalset --gtsinger /kaggle/input/gtsinger \
      --inhouse /kaggle/input/sonaq-inhouse/manifest.csv --out /kaggle/working/features
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio

from . import config as C

# ---------------------------------------------------------------- records ----


@dataclass
class Rec:
    path: str
    singer: str
    dataset: str
    sex: str = "u"
    lang: str = "en"
    register: str = ""                      # one of C.REGISTERS or ''
    techs: list[str] = field(default_factory=list)
    strain: int = -1                        # -1 unknown


# weak register labels from heavy techniques (VocalSet has no register annotation)
VOCALSET_REGISTER_WEAK = {"belt": "chest", "vocal_fry": "chest", "fry": "chest"}


def vocalset_records(root: Path) -> list[Rec]:
    out: list[Rec] = []
    for p in sorted((root / "FULL").rglob("*.wav")) if (root / "FULL").exists() else sorted(root.rglob("*.wav")):
        parts = [x.lower() for x in p.parts]
        singer = next((x for x in parts if len(x) >= 2 and x[0] in "fm" and x[1:].isdigit()), None)
        if singer is None:
            continue
        tokens = set(p.stem.lower().replace("-", "_").split("_")) | set(parts)
        techs: list[str] = []
        reg = ""
        for key, mapped in C.VOCALSET_TECH_MAP.items():
            if key in tokens or key in p.stem.lower():
                techs += mapped
                reg = VOCALSET_REGISTER_WEAK.get(key, reg)
        techs = sorted(set(techs))
        # sustained "straight" and "vibrato" are mutually informative negatives
        strain = 1 if set(techs) & C.STRAIN_TECHS else (0 if techs or "long" in p.stem.lower() else -1)
        out.append(Rec(str(p), f"vs_{singer}", "vocalset", "f" if singer[0] == "f" else "m", "en", reg, techs, strain))
    return out


def gtsinger_records(root: Path) -> list[Rec]:
    out: list[Rec] = []
    for p in sorted(root.rglob("*.wav")):
        rel = [x.lower() for x in p.relative_to(root).parts]
        if len(rel) < 3:
            continue
        lang, singer = rel[0], rel[1]
        techs: list[str] = []
        reg = ""
        for part in rel[2:-1]:
            key = part.replace(" ", "_")
            techs += C.GTSINGER_TECH_MAP.get(key, [])
            reg = C.GTSINGER_REGISTER_MAP.get(key, reg)
        sex = "f" if "woman" in singer or "female" in singer or singer.startswith("f") else "m" if "man" in singer or "male" in singer or singer.startswith("m") else "u"
        techs = sorted(set(techs))
        strain = 1 if set(techs) & C.STRAIN_TECHS else (0 if techs or reg else -1)
        out.append(Rec(str(p), f"gt_{lang}_{singer}", "gtsinger", sex, lang[:2], reg, techs, strain))
    return out


def inhouse_records(manifest: Path) -> list[Rec]:
    out: list[Rec] = []
    with open(manifest, newline="") as f:
        for r in csv.DictReader(f):
            p = Path(r["path"])
            if not p.is_absolute():
                p = manifest.parent / p
            techs = [t for t in r.get("techniques", "").split("|") if t in C.TECHNIQUES]
            reg = r.get("register", "")
            st = r.get("strain", "")
            out.append(Rec(str(p), f"ih_{r['singer']}", "inhouse", r.get("sex", "u") or "u", r.get("lang", "en") or "en",
                           reg if reg in C.REGISTERS else "", techs, int(st) if st in ("0", "1") else -1))
    return out


# ------------------------------------------------------------- audio utils ---

_VAD = None


def load_audio(path: str) -> torch.Tensor | None:
    try:
        x, sr = sf.read(path, dtype="float32", always_2d=True)
    except Exception as e:  # noqa: BLE001
        print("skip unreadable", path, e)
        return None
    w = torch.from_numpy(x.mean(axis=1))
    if sr != C.SAMPLE_RATE:
        w = torchaudio.functional.resample(w, sr, C.SAMPLE_RATE)
    return w


def normalise_lufs(w: torch.Tensor) -> torch.Tensor:
    import pyloudnorm as pyln
    if w.numel() < C.SAMPLE_RATE // 2:
        return w
    meter = pyln.Meter(C.SAMPLE_RATE)
    loud = meter.integrated_loudness(w.numpy().astype(np.float64))
    if not np.isfinite(loud):
        return w
    gain = 10 ** ((C.TARGET_LUFS - loud) / 20)
    return (w * gain).clamp(-1.0, 1.0)


def clipping_fraction(w: torch.Tensor) -> float:
    return float((w.abs() >= 0.999).float().mean())


def voiced_spans(w: torch.Tensor) -> list[tuple[int, int]]:
    """Silero-VAD speech spans in samples; falls back to an energy gate when unavailable."""
    global _VAD
    try:
        if _VAD is None:
            _VAD = torch.hub.load("snakers4/silero-vad", "silero_vad", trust_repo=True)
        model, utils = _VAD
        get_ts = utils[0]
        ts = get_ts(w, model, sampling_rate=C.SAMPLE_RATE, threshold=0.35, min_speech_duration_ms=200)
        return [(t["start"], t["end"]) for t in ts]
    except Exception:  # noqa: BLE001  (offline Kaggle without internet: use energy)
        hop = 400
        n = w.numel() // hop
        if n == 0:
            return []
        e = w[: n * hop].view(n, hop).pow(2).mean(1).sqrt()
        thr = max(float(e.max()) * 0.05, 1e-4)
        act = (e > thr).tolist()
        spans, s = [], None
        for i, a in enumerate(act + [False]):
            if a and s is None:
                s = i
            if not a and s is not None:
                if (i - s) * hop >= 3200:
                    spans.append((s * hop, i * hop))
                s = None
        return spans


def f0_track(w: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """pYIN F0 (Hz) and voicing probability at the 10 ms hop, resampled to the log-mel frame centres."""
    import librosa
    f0, _, prob = librosa.pyin(w, fmin=C.F0_MIN, fmax=1000.0, sr=C.SAMPLE_RATE, frame_length=1024,
                               hop_length=C.HOP_LENGTH, center=True)
    t_f0 = np.arange(len(f0)) * C.HOP_LENGTH
    t_mel = np.arange(C.N_FRAMES) * C.HOP_LENGTH + C.N_FFT // 2
    midi = np.where(np.isfinite(f0), 69 + 12 * np.log2(np.maximum(f0, 1e-3) / 440.0), 0.0)
    voiced = np.nan_to_num(prob, nan=0.0) * np.isfinite(f0)
    return np.interp(t_mel, t_f0, midi), np.interp(t_mel, t_f0, voiced)


# ----------------------------------------------------------------- pipeline --


def windows_from(w: torch.Tensor, spans: list[tuple[int, int]]):
    size = C.WINDOW_SAMPLES
    hop = int(C.WINDOW_HOP_SEC * C.SAMPLE_RATE)
    for a, b in spans:
        for s in range(a, b - size + 1, hop):
            yield s, w[s:s + size]


def split_singers(recs: list[Rec], seed: int = C.SEED) -> dict[str, str]:
    """70/15/15 by singer, stratified by (dataset, sex). Never splits a singer."""
    groups: dict[tuple[str, str], set[str]] = defaultdict(set)
    for r in recs:
        groups[(r.dataset, r.sex)].add(r.singer)
    rng = random.Random(seed)
    out: dict[str, str] = {}
    for _, singers in sorted(groups.items()):
        s = sorted(singers)
        rng.shuffle(s)
        n = len(s)
        n_val = max(1, round(n * 0.15)) if n >= 3 else 0
        n_test = max(1, round(n * 0.15)) if n >= 3 else 0
        for i, name in enumerate(s):
            out[name] = "test" if i < n_test else "val" if i < n_test + n_val else "train"
    return out


def run(args: argparse.Namespace) -> None:
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    recs: list[Rec] = []
    if args.vocalset:
        recs += vocalset_records(Path(args.vocalset))
    if args.gtsinger:
        recs += gtsinger_records(Path(args.gtsinger))
    if args.inhouse:
        recs += inhouse_records(Path(args.inhouse))
    if args.limit:
        random.Random(C.SEED).shuffle(recs)
        recs = recs[: args.limit]
    print(f"{len(recs)} source clips")
    splits = split_singers(recs)
    (out / "splits.json").write_text(json.dumps(splits, indent=1))

    buf: dict[str, dict[str, list]] = {s: defaultdict(list) for s in ("train", "val", "test")}
    shard_no = {"train": 0, "val": 0, "test": 0}
    meta_f = open(out / "meta.jsonl", "w")
    seen: set[str] = set()
    singer_midi: dict[str, list[float]] = defaultdict(list)
    dropped = defaultdict(int)

    def flush(split: str) -> None:
        b = buf[split]
        if not b["wav"]:
            return
        np.savez(out / f"{split}-{shard_no[split]:04d}.npz", wav=np.stack(b["wav"]).astype(np.float16),
                 midi=np.stack(b["midi"]).astype(np.float16), voiced=np.stack(b["voiced"]).astype(np.float16))
        shard_no[split] += 1
        buf[split] = defaultdict(list)

    rows_in_shard = {"train": 0, "val": 0, "test": 0}
    for i, r in enumerate(recs):
        w = load_audio(r.path)
        if w is None or w.numel() < C.WINDOW_SAMPLES:
            dropped["short_or_bad"] += 1
            continue
        if clipping_fraction(w) > 0.005:
            dropped["clipping"] += 1
            continue
        w = normalise_lufs(w)
        spans = voiced_spans(w)
        split = splits[r.singer]
        for start, win in windows_from(w, spans):
            key = r.singer + hashlib.md5((win[::16] * 1000).round().numpy().astype(np.int16).tobytes()).hexdigest()
            if key in seen:
                dropped["duplicate"] += 1
                continue
            midi, voiced = f0_track(win.numpy())
            if (voiced > 0.5).mean() < 0.6:
                dropped["unvoiced"] += 1
                continue
            seen.add(key)
            vm = midi[voiced > 0.5]
            singer_midi[r.singer] += vm[::5].tolist()
            pc = int(round(float(np.median(vm)))) % 12
            b = buf[split]
            b["wav"].append(win.numpy())
            b["midi"].append(midi)
            b["voiced"].append(voiced)
            meta_f.write(json.dumps({
                "split": split, "shard": shard_no[split], "row": rows_in_shard[split], "singer": r.singer,
                "dataset": r.dataset, "sex": r.sex, "lang": r.lang, "clip": Path(r.path).name, "start": start,
                "reg": C.REGISTERS.index(r.register) if r.register else C.IGNORE_INDEX,
                "tech": [(1.0 if t in r.techs else 0.0) if r.techs or r.strain >= 0 else -1.0 for t in C.TECHNIQUES],
                "strain": r.strain, "pc": pc,
            }) + "\n")
            rows_in_shard[split] += 1
            if len(b["wav"]) >= args.shard_size:
                flush(split)
                rows_in_shard[split] = 0
        if i % 50 == 0:
            print(f"{i}/{len(recs)} clips, dropped={dict(dropped)}")
    for s in buf:
        flush(s)
    meta_f.close()
    rng = {k: [float(np.percentile(v, 5)), float(np.percentile(v, 95))] for k, v in singer_midi.items() if len(v) > 20}
    (out / "singer_range.json").write_text(json.dumps(rng, indent=1))
    print("done. dropped:", dict(dropped), "shards:", shard_no)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--vocalset")
    ap.add_argument("--gtsinger")
    ap.add_argument("--inhouse", help="manifest CSV")
    ap.add_argument("--out", required=True)
    ap.add_argument("--shard-size", type=int, default=4096)
    ap.add_argument("--limit", type=int, default=0, help="debug: only process N clips")
    run(ap.parse_args())


if __name__ == "__main__":
    main()
