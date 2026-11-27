"""Torch log-mel (same math as features_np.py; see that file for the definition)."""
from __future__ import annotations

import torch
from torch import nn

from . import config as C
from .features_np import analysis_window, mel_filterbank, golden_signal, log_mel_np  # noqa: F401


class LogMel(nn.Module):
    """Batched torch version. Input [B, T] float waveform, output [B, frames, N_MELS]."""

    def __init__(self) -> None:
        super().__init__()
        self.register_buffer("window", torch.tensor(analysis_window(), dtype=torch.float32), persistent=False)
        self.register_buffer("fb", torch.tensor(mel_filterbank(), dtype=torch.float32), persistent=False)

    @torch.no_grad()
    def forward(self, wav: torch.Tensor) -> torch.Tensor:
        spec = torch.stft(wav.float(), n_fft=C.N_FFT, hop_length=C.HOP_LENGTH, win_length=C.N_FFT,
                          window=self.window, center=False, return_complex=True)  # [B, 257, frames]
        power = spec.real ** 2 + spec.imag ** 2
        mel = torch.einsum("bft,fm->btm", power, self.fb)
        return torch.log(mel + C.LOG_EPS)
