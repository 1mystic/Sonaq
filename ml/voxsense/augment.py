"""Device-realism augmentation (waveform, CPU, per sample) and SpecAugment (GPU, per batch)."""
from __future__ import annotations

import random
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torch.nn.functional as F

from . import config as C


def _load_dir(d: str | None, limit: int = 400) -> list[Path]:
    if not d:
        return []
    exts = {".wav", ".flac", ".ogg"}
    return [p for p in sorted(Path(d).rglob("*")) if p.suffix.lower() in exts][:limit]


def _read_mono(p: Path) -> torch.Tensor:
    x, sr = sf.read(str(p), dtype="float32", always_2d=True)
    w = torch.from_numpy(x.mean(1))
    if sr != C.SAMPLE_RATE:
        import torchaudio
        w = torchaudio.functional.resample(w, sr, C.SAMPLE_RATE)
    return w


def codec_roundtrip(w: torch.Tensor, kbps: int) -> torch.Tensor:
    """Opus in WebM at `kbps` (what MediaRecorder produces). Needs ffmpeg with libopus;
    falls back to a band-limit + 8-bit-ish quantisation emulation when it is missing."""
    n = w.numel()
    if shutil.which("ffmpeg"):
        try:
            with tempfile.TemporaryDirectory() as td:
                a, b, c = f"{td}/a.wav", f"{td}/b.webm", f"{td}/c.wav"
                sf.write(a, w.numpy(), C.SAMPLE_RATE)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", a, "-c:a", "libopus", "-b:a", f"{kbps}k", b], check=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", b, "-ar", str(C.SAMPLE_RATE), "-ac", "1", c], check=True)
                y, _ = sf.read(c, dtype="float32")
                y = torch.from_numpy(y)
                return F.pad(y, (0, max(0, n - y.numel())))[:n]
        except Exception:  # noqa: BLE001
            pass
    spec = torch.fft.rfft(w)
    cut = int(spec.numel() * min(1.0, 0.5 + kbps / 100))
    spec[cut:] = 0
    y = torch.fft.irfft(spec, n=n)
    return torch.round(y * 127) / 127


def random_eq(w: torch.Tensor, max_db: float = 8.0) -> torch.Tensor:
    """Random smooth mic response: gain curve interpolated from a handful of log-spaced control points."""
    spec = torch.fft.rfft(w)
    k = 6
    pts = torch.empty(k).uniform_(-max_db, max_db)
    # phones roll off lows and highs
    pts[0] -= random.uniform(0, 6)
    pts[-1] -= random.uniform(0, 6)
    curve_db = F.interpolate(pts.view(1, 1, -1), size=spec.numel(), mode="linear", align_corners=True).view(-1)
    return torch.fft.irfft(spec * (10 ** (curve_db / 20)), n=w.numel())


def synth_ir(rt60: float) -> torch.Tensor:
    n = int(C.SAMPLE_RATE * rt60)
    t = torch.arange(n) / C.SAMPLE_RATE
    ir = torch.randn(n) * torch.exp(-6.9 * t / rt60)
    ir[0] = 1.0
    return ir / ir.abs().sum().clamp_min(1e-6) * 4


def apply_ir(w: torch.Tensor, ir: torch.Tensor) -> torch.Tensor:
    n = w.numel()
    nfft = 1 << (n + ir.numel() - 1).bit_length()
    y = torch.fft.irfft(torch.fft.rfft(w, nfft) * torch.fft.rfft(ir, nfft), nfft)[:n]
    return y * (w.pow(2).mean().sqrt() / y.pow(2).mean().sqrt().clamp_min(1e-6))


def add_noise(w: torch.Tensor, noise: torch.Tensor, snr_db: float) -> torch.Tensor:
    if noise.numel() < w.numel():
        noise = noise.repeat(w.numel() // noise.numel() + 1)
    s = random.randint(0, noise.numel() - w.numel())
    noise = noise[s:s + w.numel()]
    pw, pn = w.pow(2).mean().clamp_min(1e-9), noise.pow(2).mean().clamp_min(1e-9)
    return w + noise * torch.sqrt(pw / (pn * 10 ** (snr_db / 10)))


def colored_noise() -> torch.Tensor:
    n = C.WINDOW_SAMPLES * 2
    spec = torch.fft.rfft(torch.randn(n))
    f = torch.arange(spec.numel()).clamp_min(1).float()
    return torch.fft.irfft(spec / f ** random.uniform(0.0, 1.0), n=n)


def agc(w: torch.Tensor) -> torch.Tensor:
    """Crude compressor: smoothed-envelope gain towards a target level."""
    env = F.avg_pool1d(w.abs().view(1, 1, -1), 1600, 160, padding=800).view(-1)
    env = F.interpolate(env.view(1, 1, -1), size=w.numel(), mode="linear", align_corners=False).view(-1)
    return w * (0.1 / (env + 0.02)).clamp(0.5, 4.0) ** random.uniform(0.2, 0.6)


class WaveAugment:
    def __init__(self, noise_dir: str | None = None, ir_dir: str | None = None, p_codec: float = 0.3, p_noise: float = 0.6,
                 p_ir: float = 0.35, p_eq: float = 0.6, p_agc: float = 0.2):
        self.noise_files = _load_dir(noise_dir)
        self.ir_files = _load_dir(ir_dir, 200)
        self.p = dict(codec=p_codec, noise=p_noise, ir=p_ir, eq=p_eq, agc=p_agc)

    def __call__(self, w: torch.Tensor) -> torch.Tensor:
        if random.random() < self.p["eq"]:
            w = random_eq(w)
        if random.random() < self.p["ir"]:
            ir = _read_mono(random.choice(self.ir_files))[: C.SAMPLE_RATE] if self.ir_files else synth_ir(random.uniform(0.15, 0.8))
            w = apply_ir(w, ir)
        if random.random() < self.p["agc"]:
            w = agc(w)
        if random.random() < self.p["noise"]:
            nz = _read_mono(random.choice(self.noise_files)) if self.noise_files else colored_noise()
            w = add_noise(w, nz, random.uniform(5, 25))
        w = w * (10 ** (random.uniform(-6, 6) / 20))
        if random.random() < self.p["codec"]:
            w = codec_roundtrip(w.clamp(-1, 1), random.choice([24, 32, 40, 48]))
        # keep peak sane after gain jitter, never clip
        peak = w.abs().max().clamp_min(1e-6)
        if peak > 0.99:
            w = w * (0.99 / peak)
        return w if torch.isfinite(w).all() else torch.zeros_like(w)


def spec_augment(mel: torch.Tensor, n_time: int = 2, t_width: int = 20, n_freq: int = 2, f_width: int = 8) -> torch.Tensor:
    """mel [B, T, F] log-mel. Masks with the per-example mean (cheap, device-agnostic)."""
    mel = mel.clone()
    B, T, Fq = mel.shape
    for b in range(B):
        fill = mel[b].mean()
        for _ in range(n_time):
            w = random.randint(0, t_width)
            s = random.randint(0, max(0, T - w))
            mel[b, s:s + w, :] = fill
        for _ in range(n_freq):
            w = random.randint(0, f_width)
            s = random.randint(0, max(0, Fq - w))
            mel[b, :, s:s + w] = fill
    return mel


def mixup_same_register(mel: torch.Tensor, reg: torch.Tensor, alpha: float = 0.3):
    """Mixup only between examples sharing a known register class (log-mel domain)."""
    out = mel.clone()
    lam = np.random.beta(alpha, alpha)
    for k in reg.unique():
        if int(k) < 0:
            continue
        idx = (reg == k).nonzero(as_tuple=True)[0]
        if len(idx) > 1:
            out[idx] = lam * mel[idx] + (1 - lam) * mel[idx[torch.randperm(len(idx))]]
    return out
