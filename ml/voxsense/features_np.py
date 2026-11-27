"""Log-mel features. Two implementations of the SAME math:
  * `log_mel_np`: numpy reference, also used for the golden file.
  * `LogMel` (features.py): torch module used during training.
The TypeScript port lives in app/src/ml/features.ts.

Definition (no centering, no padding):
  frame i = x[i*HOP : i*HOP + N_FFT]   (N_FFT = 512)
  window  = periodic Hann of WIN_LENGTH (400), centred inside the 512 frame
  power   = |rfft(frame * window)|^2            (257 bins)
  mel     = HTK triangular filterbank, 64 bands, 50..8000 Hz, no area norm
  out     = ln(mel + 1e-6)                      shape [N_FRAMES, N_MELS]
"""
from __future__ import annotations

import numpy as np
from . import config as C


def hz_to_mel(f):
    return 2595.0 * np.log10(1.0 + np.asarray(f, dtype=np.float64) / 700.0)


def mel_to_hz(m):
    return 700.0 * (10.0 ** (np.asarray(m, dtype=np.float64) / 2595.0) - 1.0)


def mel_filterbank(sr: int = C.SAMPLE_RATE, n_fft: int = C.N_FFT, n_mels: int = C.N_MELS,
                   fmin: float = C.FMIN, fmax: float = C.FMAX) -> np.ndarray:
    """Return [n_fft//2+1, n_mels] HTK triangular filters (torchaudio-compatible, norm=None)."""
    n_freqs = n_fft // 2 + 1
    all_freqs = np.linspace(0, sr / 2, n_freqs)
    m_pts = np.linspace(hz_to_mel(fmin), hz_to_mel(fmax), n_mels + 2)
    f_pts = mel_to_hz(m_pts)
    f_diff = f_pts[1:] - f_pts[:-1]
    slopes = f_pts[None, :] - all_freqs[:, None]          # [n_freqs, n_mels+2]
    down = -slopes[:, :-2] / f_diff[:-1]
    up = slopes[:, 2:] / f_diff[1:]
    return np.maximum(0.0, np.minimum(down, up))


def analysis_window() -> np.ndarray:
    """Periodic Hann of WIN_LENGTH, zero-padded symmetrically to N_FFT."""
    n = np.arange(C.WIN_LENGTH)
    w = 0.5 - 0.5 * np.cos(2.0 * np.pi * n / C.WIN_LENGTH)
    out = np.zeros(C.N_FFT)
    off = (C.N_FFT - C.WIN_LENGTH) // 2
    out[off:off + C.WIN_LENGTH] = w
    return out


def log_mel_np(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=np.float64)
    n_frames = 1 + (len(x) - C.N_FFT) // C.HOP_LENGTH
    win = analysis_window()
    fb = mel_filterbank()
    out = np.empty((n_frames, C.N_MELS))
    for i in range(n_frames):
        fr = x[i * C.HOP_LENGTH: i * C.HOP_LENGTH + C.N_FFT] * win
        p = np.abs(np.fft.rfft(fr)) ** 2
        out[i] = np.log(p @ fb + C.LOG_EPS)
    return out


def golden_signal() -> np.ndarray:
    """Deterministic 1 s test tone (no RNG): two partials, a slow amplitude
    envelope, and a 5.5 Hz vibrato-like phase modulation. Mirrored exactly in TS."""
    n = np.arange(C.WINDOW_SAMPLES, dtype=np.float64)
    t = n / C.SAMPLE_RATE
    env = 0.6 + 0.4 * np.sin(2.0 * np.pi * 2.0 * t)
    phase = 2.0 * np.pi * 220.0 * t + 3.0 * np.sin(2.0 * np.pi * 5.5 * t)
    x = env * (0.5 * np.sin(phase) + 0.25 * np.sin(3.0 * phase) + 0.05 * np.sin(2.0 * np.pi * 3100.0 * t))
    return x
