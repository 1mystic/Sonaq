"""VoxSense-Tiny with Pitch-Conditioned Register Gating (PCRG).

Input  mel [B,T,64] log-mel and aux [B,T,2] (log-F0 relative to the singer's range, voicing).
Body   stem -> 4 depthwise-separable ConvNeXt-style stages, each FiLM-modulated by the F0 track
       -> Conformer-lite x2 -> attentive statistics pooling.
Heads  register: ordinal prototypes (distance on a 1-D chest->falsetto manifold) + position
       technique: multi-label logits, strain: single logit
       pitch-adversarial: gradient-reversal head predicting the pitch class from the register embedding.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

import torch
import torch.nn as nn
import torch.nn.functional as F

from . import config as C


@dataclass
class StudentConfig:
    dim: int = C.STUDENT_DIM
    heads: int = C.STUDENT_HEADS
    channels: tuple[int, ...] = tuple(C.STUDENT_CONV_CH)
    depths: tuple[int, ...] = (1, 1, 2, 2)
    conformer_blocks: int = C.STUDENT_CONFORMER_BLOCKS
    reg_dim: int = 64
    use_film: bool = True          # ablation: F0-FiLM gating
    use_adv: bool = True           # ablation: pitch-adversarial branch
    ordinal: bool = True           # ablation: ordinal prototypes vs plain linear softmax
    dropout: float = 0.1

    def to_dict(self) -> dict:
        return asdict(self)

    @staticmethod
    def from_dict(d: dict) -> "StudentConfig":
        d = dict(d)
        for k in ("channels", "depths"):
            d[k] = tuple(d[k])
        return StudentConfig(**d)


class _GRL(torch.autograd.Function):
    @staticmethod
    def forward(ctx, x, lam):  # type: ignore[override]
        ctx.lam = lam
        return x.view_as(x)

    @staticmethod
    def backward(ctx, g):  # type: ignore[override]
        return -ctx.lam * g, None


def grad_reverse(x: torch.Tensor, lam: float) -> torch.Tensor:
    return _GRL.apply(x, lam)


class FiLMBank(nn.Module):
    """Shared F0 encoder that emits one (gamma, beta) pair per conv block, per frame."""

    def __init__(self, channels: list[int], hidden: int = 32) -> None:
        super().__init__()
        self.enc = nn.Sequential(nn.Linear(C.AUX_CH, hidden), nn.GELU(), nn.Linear(hidden, hidden), nn.GELU())
        self.out = nn.ModuleList([nn.Linear(hidden, 2 * c) for c in channels])
        for m in self.out:                    # start as identity modulation
            nn.init.zeros_(m.weight)
            nn.init.zeros_(m.bias)

    def forward(self, aux: torch.Tensor) -> list[tuple[torch.Tensor, torch.Tensor]]:
        h = self.enc(aux)                     # [B,T,H]
        res = []
        for lin in self.out:
            g, b = lin(h).chunk(2, dim=-1)    # [B,T,C]
            res.append((g.transpose(1, 2).unsqueeze(-1), b.transpose(1, 2).unsqueeze(-1)))  # [B,C,T,1]
        return res


class ConvBlock(nn.Module):
    """ConvNeXt-style: depthwise 3x7 -> BN -> pointwise expand x2 -> GELU -> pointwise project, residual, FiLM."""

    def __init__(self, c: int) -> None:
        super().__init__()
        self.dw = nn.Conv2d(c, c, (3, 7), padding=(1, 3), groups=c)
        self.bn = nn.BatchNorm2d(c)
        self.pw1 = nn.Conv2d(c, 2 * c, 1)
        self.act = nn.GELU()
        self.pw2 = nn.Conv2d(2 * c, c, 1)

    def forward(self, x: torch.Tensor, film: tuple[torch.Tensor, torch.Tensor] | None) -> torch.Tensor:
        h = self.pw2(self.act(self.pw1(self.bn(self.dw(x)))))
        if film is not None:
            g, b = film
            h = h * (1.0 + g) + b
        return x + h


class FFN(nn.Module):
    def __init__(self, d: int, p: float) -> None:
        super().__init__()
        self.net = nn.Sequential(nn.LayerNorm(d), nn.Linear(d, 4 * d), nn.SiLU(), nn.Dropout(p), nn.Linear(4 * d, d), nn.Dropout(p))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class ConformerLite(nn.Module):
    def __init__(self, d: int, heads: int, p: float) -> None:
        super().__init__()
        self.ff1, self.ff2 = FFN(d, p), FFN(d, p)
        self.ln_att = nn.LayerNorm(d)
        self.att = nn.MultiheadAttention(d, heads, dropout=p, batch_first=True)
        self.ln_conv = nn.LayerNorm(d)
        self.pw_in = nn.Conv1d(d, 2 * d, 1)
        self.dw = nn.Conv1d(d, d, 15, padding=7, groups=d)
        self.bn = nn.BatchNorm1d(d)
        self.pw_out = nn.Conv1d(d, d, 1)
        self.ln_out = nn.LayerNorm(d)
        self.drop = nn.Dropout(p)

    def forward(self, x: torch.Tensor) -> torch.Tensor:  # [B,T,D]
        x = x + 0.5 * self.ff1(x)
        h = self.ln_att(x)
        x = x + self.drop(self.att(h, h, h, need_weights=False)[0])
        h = self.ln_conv(x).transpose(1, 2)
        h = F.glu(self.pw_in(h), dim=1)
        h = self.pw_out(F.silu(self.bn(self.dw(h))))
        x = x + self.drop(h.transpose(1, 2))
        x = x + 0.5 * self.ff2(x)
        return self.ln_out(x)


class AttnStatsPool(nn.Module):
    def __init__(self, d: int) -> None:
        super().__init__()
        self.att = nn.Sequential(nn.Linear(d, d // 2), nn.Tanh(), nn.Linear(d // 2, 1))

    def forward(self, x: torch.Tensor) -> torch.Tensor:  # [B,T,D] -> [B,2D]
        a = torch.softmax(self.att(x), dim=1)
        mu = (a * x).sum(1)
        var = (a * (x - mu.unsqueeze(1)) ** 2).sum(1)
        return torch.cat([mu, torch.sqrt(var + 1e-5)], dim=-1)


class OrdinalPrototypes(nn.Module):
    """K learnable prototypes ordered along a line. Class logits are negative squared distances
    (scaled by a learnable temperature); the continuous position is the projection of the
    embedding onto the p_0 -> p_{K-1} axis, clamped to 0..1."""

    def __init__(self, dim: int, k: int = C.N_REG) -> None:
        super().__init__()
        init = torch.randn(1, dim) * 0.1
        step = torch.randn(1, dim)
        step = step / step.norm()
        self.protos = nn.Parameter(init + torch.arange(k).float().unsqueeze(1) * step)
        self.log_scale = nn.Parameter(torch.tensor(0.0))

    def forward(self, z: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        d2 = torch.cdist(z, self.protos).pow(2)                         # [B,K]
        logits = -d2 * torch.exp(self.log_scale)
        axis = self.protos[-1] - self.protos[0]
        pos = ((z - self.protos[0]) @ axis) / axis.pow(2).sum().clamp_min(1e-6)
        return logits, pos.clamp(0.0, 1.0)


class VoxSenseTiny(nn.Module):
    def __init__(self, cfg: StudentConfig | None = None) -> None:
        super().__init__()
        self.cfg = cfg or StudentConfig()
        ch = list(self.cfg.channels)
        d = self.cfg.dim
        # stem halves time and frequency: [B,1,T,64] -> [B,ch0,~T/2,32]
        self.stem = nn.Sequential(nn.Conv2d(1, ch[0], 3, stride=2, padding=1), nn.BatchNorm2d(ch[0]), nn.GELU())
        self.film = FiLMBank(ch) if self.cfg.use_film else None
        self.stages = nn.ModuleList()
        self.downs = nn.ModuleList()
        for i, (c, n) in enumerate(zip(ch, self.cfg.depths)):
            self.stages.append(nn.ModuleList([ConvBlock(c) for _ in range(n)]))
            if i < len(ch) - 1:           # halve frequency only, keep time
                self.downs.append(nn.Sequential(nn.Conv2d(c, ch[i + 1], (1, 2), stride=(1, 2)), nn.BatchNorm2d(ch[i + 1])))
        f_out = 32 // 2 ** (len(ch) - 1)  # 32 -> 4
        self.to_seq = nn.Linear(ch[-1] * f_out, d)
        self.conformer = nn.ModuleList([ConformerLite(d, self.cfg.heads, self.cfg.dropout) for _ in range(self.cfg.conformer_blocks)])
        self.pool = AttnStatsPool(d)
        self.reg_proj = nn.Sequential(nn.Linear(2 * d, self.cfg.reg_dim))
        self.protos = OrdinalPrototypes(self.cfg.reg_dim) if self.cfg.ordinal else None
        self.reg_lin = nn.Linear(self.cfg.reg_dim, C.N_REG + 1)   # used when ordinal=False: logits + position
        self.tech = nn.Sequential(nn.Dropout(self.cfg.dropout), nn.Linear(2 * d, C.N_TECH))
        self.strain = nn.Sequential(nn.Dropout(self.cfg.dropout), nn.Linear(2 * d, 1))
        self.adv = nn.Sequential(nn.Linear(self.cfg.reg_dim, 64), nn.ReLU(), nn.Linear(64, C.N_PITCH_CLASSES)) if self.cfg.use_adv else None

    def encode(self, mel: torch.Tensor, aux: torch.Tensor) -> torch.Tensor:
        mel = (mel + C.MEL_SHIFT) / C.MEL_SCALE
        x = self.stem(mel.unsqueeze(1))                                 # [B,C,T',32]
        t = x.shape[2]
        a = F.avg_pool1d(aux.transpose(1, 2), 3, 2, padding=1, count_include_pad=False).transpose(1, 2)[:, :t]
        films = self.film(a) if self.film is not None else [None] * len(self.stages)
        for i, blocks in enumerate(self.stages):
            for blk in blocks:
                x = blk(x, films[i])
            if i < len(self.downs):
                x = self.downs[i](x)
        B, Cc, T, Fq = x.shape
        seq = self.to_seq(x.permute(0, 2, 1, 3).reshape(B, T, Cc * Fq))
        for blk in self.conformer:
            seq = blk(seq)
        return self.pool(seq)                                           # [B,2D]

    def heads(self, h: torch.Tensor) -> dict[str, torch.Tensor]:
        z = self.reg_proj(h)
        if self.protos is not None:
            logits, pos = self.protos(z)
        else:
            o = self.reg_lin(z)
            logits, pos = o[:, :C.N_REG], torch.sigmoid(o[:, C.N_REG])
        return {"z": z, "reg_logits": logits, "pos": pos, "tech_logits": self.tech(h), "strain_logit": self.strain(h).squeeze(-1), "pooled": h}

    def forward_train(self, mel: torch.Tensor, aux: torch.Tensor, adv_lambda: float = 0.0) -> dict[str, torch.Tensor]:
        out = self.heads(self.encode(mel, aux))
        if self.adv is not None:
            out["adv_logits"] = self.adv(grad_reverse(out["z"], adv_lambda))
        return out

    def forward(self, mel: torch.Tensor, aux: torch.Tensor):
        """Export signature: (register_pos [B], register_logits [B,4], tech_logits [B,7], strain_logit [B])."""
        o = self.heads(self.encode(mel, aux))
        return o["pos"], o["reg_logits"], o["tech_logits"], o["strain_logit"]


def count_params(m: nn.Module) -> int:
    return sum(p.numel() for p in m.parameters())
