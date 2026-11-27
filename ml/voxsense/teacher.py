"""Teacher: WavLM Base+ with learned layer-weighted pooling and three heads."""
from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F
from transformers import WavLMModel

from . import config as C


class AttnPool(nn.Module):
    def __init__(self, d: int) -> None:
        super().__init__()
        self.score = nn.Sequential(nn.Linear(d, d // 4), nn.Tanh(), nn.Linear(d // 4, 1))

    def forward(self, x: torch.Tensor) -> torch.Tensor:  # [B,T,D] -> [B,D]
        a = torch.softmax(self.score(x), dim=1)
        return (a * x).sum(1)


class Teacher(nn.Module):
    def __init__(self, name: str = C.TEACHER_NAME) -> None:
        super().__init__()
        self.encoder = WavLMModel.from_pretrained(name)
        self.encoder.config.apply_spec_augment = False
        n_layers = self.encoder.config.num_hidden_layers + 1
        d = self.encoder.config.hidden_size
        self.layer_logits = nn.Parameter(torch.zeros(n_layers))   # softmax-weighted sum over layers
        self.pool = AttnPool(d)
        self.proj = nn.Sequential(nn.LayerNorm(d), nn.Linear(d, 256), nn.GELU(), nn.Dropout(0.1))
        self.head_reg = nn.Linear(256, C.N_REG)
        self.head_pos = nn.Linear(256, 1)
        self.head_tech = nn.Linear(256, C.N_TECH)
        self.head_strain = nn.Linear(256, 1)

    # ---- freezing schedule: frozen for 2 epochs, then unfreeze the top N transformer layers
    def freeze_encoder(self) -> None:
        for p in self.encoder.parameters():
            p.requires_grad = False

    def unfreeze_top(self, n: int = 6) -> None:
        for p in self.encoder.parameters():
            p.requires_grad = False
        for layer in self.encoder.encoder.layers[-n:]:
            for p in layer.parameters():
                p.requires_grad = True

    def head_parameters(self):
        for m in (self.pool, self.proj, self.head_reg, self.head_pos, self.head_tech, self.head_strain):
            yield from m.parameters()
        yield self.layer_logits

    @staticmethod
    def prep(wav: torch.Tensor) -> torch.Tensor:
        """Zero-mean unit-variance per clip, as the WavLM feature extractor does."""
        return (wav - wav.mean(1, keepdim=True)) / (wav.std(1, keepdim=True) + 1e-5)

    def forward(self, wav: torch.Tensor) -> dict[str, torch.Tensor]:
        out = self.encoder(self.prep(wav), output_hidden_states=True)
        hs = torch.stack(out.hidden_states, dim=0)                       # [L,B,T,D]
        w = torch.softmax(self.layer_logits, dim=0).view(-1, 1, 1, 1)
        h = (w * hs).sum(0)                                              # [B,T,D]
        emb = self.proj(self.pool(h))                                    # [B,256]
        return {
            "emb": emb,
            "pooled": self.pool(h),
            "reg_logits": self.head_reg(emb),
            "pos": torch.sigmoid(self.head_pos(emb)).squeeze(-1),
            "tech_logits": self.head_tech(emb),
            "strain_logit": self.head_strain(emb).squeeze(-1),
        }


def teacher_loss(o: dict[str, torch.Tensor], b: dict[str, torch.Tensor]) -> torch.Tensor:
    from .losses import masked_ce, masked_bce, strain_bce
    reg = b["reg"]
    loss = masked_ce(o["reg_logits"], reg)
    known = reg >= 0
    if known.any():
        loss = loss + F.smooth_l1_loss(o["pos"][known], reg[known].float() / (C.N_REG - 1))
    return loss + masked_bce(o["tech_logits"], b["tech"]) + 0.5 * strain_bce(o["strain_logit"], b["strain"])
