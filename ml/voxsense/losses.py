"""Losses. Label conventions: reg int (-100 unknown), tech float (-1 unknown), strain float (-1 unknown), pc int (-100 unknown)."""
from __future__ import annotations

import math

import torch
import torch.nn as nn
import torch.nn.functional as F

from . import config as C


def masked_ce(logits: torch.Tensor, y: torch.Tensor) -> torch.Tensor:
    if (y >= 0).any():
        return F.cross_entropy(logits, y, ignore_index=C.IGNORE_INDEX)
    return logits.sum() * 0.0


def focal_bce(logits: torch.Tensor, y: torch.Tensor, gamma: float = 2.0, alpha: float = 0.5) -> torch.Tensor:
    p = torch.sigmoid(logits)
    ce = F.binary_cross_entropy_with_logits(logits, y, reduction="none")
    pt = p * y + (1 - p) * (1 - y)
    a = alpha * y + (1 - alpha) * (1 - y)
    return a * (1 - pt) ** gamma * ce


def masked_bce(logits: torch.Tensor, y: torch.Tensor, focal: bool = True) -> torch.Tensor:
    mask = (y >= 0).float()
    yy = y.clamp(0, 1)
    l = focal_bce(logits, yy) if focal else F.binary_cross_entropy_with_logits(logits, yy, reduction="none")
    return (l * mask).sum() / mask.sum().clamp_min(1.0)


def strain_bce(logit: torch.Tensor, y: torch.Tensor) -> torch.Tensor:
    mask = (y >= 0).float()
    l = F.binary_cross_entropy_with_logits(logit, y.clamp(0, 1), reduction="none")
    return (l * mask).sum() / mask.sum().clamp_min(1.0)


def ordinal_contrastive(logits: torch.Tensor, y: torch.Tensor, sigma: float = 0.8) -> torch.Tensor:
    """Soft-target CE where the target mass decays with ordinal distance |k - y|, so landing
    on a neighbouring prototype costs less than landing on a far one."""
    keep = y >= 0
    if not keep.any():
        return logits.sum() * 0.0
    logits, y = logits[keep], y[keep]
    k = torch.arange(logits.shape[1], device=logits.device).float().unsqueeze(0)
    q = torch.softmax(-(k - y.float().unsqueeze(1)).abs() / sigma, dim=1)
    return -(q * F.log_softmax(logits, dim=1)).sum(1).mean()


def prototype_order_reg(protos: torch.Tensor, margin: float = 0.5) -> torch.Tensor:
    """Distances between prototypes must grow with ordinal separation (keeps the 1-D manifold ordered)."""
    k = protos.shape[0]
    d = torch.cdist(protos, protos)
    loss = protos.sum() * 0.0
    n = 0
    for i in range(k):
        for j in range(i + 1, k):
            for m in range(j + 1, k):
                loss = loss + F.relu(d[i, j] + margin - d[i, m])   # |i-j| < |i-m|
                n += 1
    return loss / max(n, 1)


def dann_lambda(progress: float, gamma: float = 10.0) -> float:
    """Standard DANN ramp 0 -> 1 over training progress in [0,1]."""
    return 2.0 / (1.0 + math.exp(-gamma * progress)) - 1.0


class HintAdapter(nn.Module):
    """Linear map from the student's pooled embedding to the teacher's pooled layer-weighted embedding."""

    def __init__(self, d_student: int, d_teacher: int) -> None:
        super().__init__()
        self.lin = nn.Linear(d_student, d_teacher)

    def forward(self, h: torch.Tensor) -> torch.Tensor:
        return self.lin(h)


def kd_kl(student_logits: torch.Tensor, teacher_logits: torch.Tensor, T: float = 2.0) -> torch.Tensor:
    return F.kl_div(F.log_softmax(student_logits / T, dim=1), F.softmax(teacher_logits / T, dim=1), reduction="batchmean") * T * T


def student_loss(out: dict[str, torch.Tensor], b: dict[str, torch.Tensor], tgt: dict[str, torch.Tensor] | None, protos: torch.Tensor | None,
                 adapter: HintAdapter | None, w: dict[str, float], ordinal: bool = True, T: float = 2.0) -> tuple[torch.Tensor, dict[str, float]]:
    """L = L_reg_ord + l1 L_tech(focal) + l2 L_strain + l3 L_KD(logits + hint) + l4 L_pitch_adv.
    The adversarial term enters with a plus sign: the gradient-reversal layer inside the model flips
    its gradient for the encoder (i.e. the encoder maximises it), as in DANN."""
    parts: dict[str, torch.Tensor] = {}
    if ordinal:
        parts["reg"] = ordinal_contrastive(out["reg_logits"], b["reg"])
        if protos is not None:
            parts["proto"] = 0.1 * prototype_order_reg(protos)
    else:
        parts["reg"] = masked_ce(out["reg_logits"], b["reg"])
    known = b["reg"] >= 0
    if known.any():
        parts["pos"] = F.smooth_l1_loss(out["pos"][known], b["reg"][known].float() / (C.N_REG - 1))
    parts["tech"] = w["tech"] * masked_bce(out["tech_logits"], b["tech"])
    parts["strain"] = w["strain"] * strain_bce(out["strain_logit"], b["strain"])
    if tgt is not None and w["kd"] > 0:
        kd = kd_kl(out["reg_logits"], tgt["reg_logits"], T)
        kd = kd + F.mse_loss(out["pos"], tgt["pos"])
        kd = kd + F.mse_loss(torch.sigmoid(out["tech_logits"] / T), torch.sigmoid(tgt["tech_logits"] / T))
        kd = kd + F.mse_loss(torch.sigmoid(out["strain_logit"]), torch.sigmoid(tgt["strain_logit"]))
        if adapter is not None and "pooled" in tgt:
            kd = kd + F.mse_loss(adapter(out["pooled"]), tgt["pooled"])
        parts["kd"] = w["kd"] * kd
    if "adv_logits" in out:
        ok = b["pc"] >= 0
        if ok.any():
            parts["adv"] = w["adv"] * F.cross_entropy(out["adv_logits"][ok], b["pc"][ok])
    total = sum(parts.values())
    return total, {k: float(v.detach()) for k, v in parts.items()}
