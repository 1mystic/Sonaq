"""Shard dataset shared by teacher, student and evaluation."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import Dataset

from . import config as C


def rel_f0(midi: np.ndarray, voiced: np.ndarray, rng: tuple[float, float]) -> np.ndarray:
    """Aux channels [T, 2]: log-F0 relative to the singer's comfortable range (-1..1) and voicing (0..1)."""
    lo, hi = rng
    mid, half = (lo + hi) / 2.0, max(6.0, (hi - lo) / 2.0)
    rel = np.clip((midi - mid) / half, -1.5, 1.5) * (voiced > 0.5)
    return np.stack([rel, voiced], axis=-1).astype(np.float32)


class ShardDataset(Dataset):
    def __init__(self, root: str, split: str, augment=None, jitter_f0: bool = False, datasets: tuple[str, ...] | None = None):
        self.root = Path(root)
        self.split = split
        self.augment = augment
        self.jitter_f0 = jitter_f0
        ranges = json.loads((self.root / "singer_range.json").read_text()) if (self.root / "singer_range.json").exists() else {}
        self.ranges = {k: tuple(v) for k, v in ranges.items()}
        self.meta = [m for m in map(json.loads, open(self.root / "meta.jsonl")) if m["split"] == split
                     and (datasets is None or m["dataset"] in datasets)]
        self._cache: dict[int, dict] = {}

    def __len__(self) -> int:
        return len(self.meta)

    def _shard(self, k: int) -> dict:
        if k not in self._cache:
            if len(self._cache) > 3:
                self._cache.pop(next(iter(self._cache)))
            z = np.load(self.root / f"{self.split}-{k:04d}.npz")
            self._cache[k] = {n: z[n] for n in z.files}
        return self._cache[k]

    def __getitem__(self, i: int) -> dict:
        m = self.meta[i]
        sh = self._shard(m["shard"])
        r = m["row"]
        wav = torch.from_numpy(sh["wav"][r].astype(np.float32))
        midi = sh["midi"][r].astype(np.float32)
        voiced = sh["voiced"][r].astype(np.float32)
        if self.jitter_f0:  # emulate the in-app pitchy track: noisy, occasionally dropped
            midi = midi + np.random.normal(0, 0.15, midi.shape).astype(np.float32)
            voiced = voiced * (np.random.rand(*voiced.shape) > 0.03)
        if self.augment is not None:
            wav = self.augment(wav)
        rng = self.ranges.get(m["singer"], C.DEFAULT_RANGE_MIDI)
        return {
            "uid": i, "wav": wav, "aux": torch.from_numpy(rel_f0(midi, voiced, rng)),
            "midi": torch.tensor(float(np.median(midi[voiced > 0.5])) if (voiced > 0.5).any() else 0.0),
            "reg": torch.tensor(m["reg"]), "tech": torch.tensor(m["tech"], dtype=torch.float32),
            "strain": torch.tensor(float(m["strain"])), "pc": torch.tensor(m["pc"]),
        }

    def group(self, key: str) -> list[str]:
        return [m[key] for m in self.meta]


def class_weights(ds: ShardDataset) -> torch.Tensor:
    """Per-sample sampling weights: inverse frequency of the register class (unknown = mean weight)."""
    regs = np.array([m["reg"] for m in ds.meta])
    w = np.ones(len(regs), dtype=np.float64)
    for k in range(C.N_REG):
        n = (regs == k).sum()
        if n:
            w[regs == k] = len(regs) / (C.N_REG * n)
    return torch.tensor(w, dtype=torch.double)
