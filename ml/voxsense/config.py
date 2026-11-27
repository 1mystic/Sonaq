"""All shared constants. The TypeScript front end (app/src/ml/features.ts)
mirrors the feature constants here. Change them in both places and
regenerate the golden file with `python -m voxsense.features_golden`."""
from __future__ import annotations

# ---- audio / features (must match app/src/ml/features.ts) -------------------
SAMPLE_RATE = 16000
N_MELS = 64
WIN_MS = 25
HOP_MS = 10
WIN_LENGTH = SAMPLE_RATE * WIN_MS // 1000      # 400
HOP_LENGTH = SAMPLE_RATE * HOP_MS // 1000      # 160
N_FFT = 512
FMIN = 50.0
FMAX = 8000.0
LOG_EPS = 1e-6
WINDOW_SEC = 1.0
WINDOW_SAMPLES = int(SAMPLE_RATE * WINDOW_SEC)  # 16000
# frames per 1 s window with center=False and n_fft=512: 1 + (16000-512)//160
N_FRAMES = 1 + (WINDOW_SAMPLES - N_FFT) // HOP_LENGTH  # 97
WINDOW_HOP_SEC = 0.5
TARGET_LUFS = -23.0
# Fixed input normalisation baked INTO the model graph: x = (log_mel + MEL_SHIFT) / MEL_SCALE
MEL_SHIFT = 5.0
MEL_SCALE = 5.0

# ---- F0 side channels -------------------------------------------------------
F0_MIN = 50.0
F0_MAX = 1400.0
# Comfortable-range reference when the singer's range is unknown (C3..C5 midpoint)
DEFAULT_RANGE_MIDI = (48.0, 72.0)

# ---- labels -----------------------------------------------------------------
REGISTERS = ["chest", "mix", "head", "falsetto"]          # ordinal order
TECHNIQUES = ["breathy", "pressed", "belt", "fry", "vibrato", "straight", "trill"]
N_REG = len(REGISTERS)
N_TECH = len(TECHNIQUES)
N_PITCH_CLASSES = 12
IGNORE_INDEX = -100

# ---- datasets -> labels -----------------------------------------------------
# VocalSet technique folder names -> technique tags (multi-label)
VOCALSET_TECH_MAP = {
    "belt": ["belt"],
    "breathy": ["breathy"],
    "vibrato": ["vibrato"],
    "straight": ["straight"],
    "vocal_fry": ["fry"],
    "fry": ["fry"],
    "trill": ["trill"],
    "trillo": ["trill"],
    "lip_trill": ["trill"],
    "spoken": [],
    "inhaled": [],
    "forte": [],
    "pp": ["breathy"],
}
# GTSinger technique tags -> technique tags / register
GTSINGER_TECH_MAP = {
    "breathy": ["breathy"],
    "pharyngeal": ["pressed"],
    "vibrato": ["vibrato"],
    "glissando": [],
}
GTSINGER_REGISTER_MAP = {
    "mixed_voice": "mix",
    "falsetto": "falsetto",
    "chest": "chest",
    "head": "head",
}
# Weak strain label: techniques that are produced with heavy effort
STRAIN_TECHS = {"pressed", "belt", "fry"}

# ---- model ------------------------------------------------------------------
STUDENT_DIM = 144
STUDENT_HEADS = 4
STUDENT_CONV_CH = [32, 48, 96, 144]
STUDENT_CONFORMER_BLOCKS = 2
AUX_CH = 2               # log-F0 (relative to singer range) + voicing
TEACHER_NAME = "microsoft/wavlm-base-plus"
TEACHER_DIM = 768
TEACHER_LAYERS = 13      # CNN embedding + 12 transformer layers (hidden_states)
MAX_MODEL_BYTES = 5 * 1024 * 1024

# ---- ONNX contract (must match app/src/ml/voxsense.worker.ts) ---------------
ONNX_INPUT_MEL = "mel"        # [B, N_FRAMES, N_MELS] float32 log-mel
ONNX_INPUT_AUX = "aux"        # [B, N_FRAMES, 2] float32 (log-f0 rel., voicing)
ONNX_OUTPUTS = ["register_pos", "register_logits", "tech_logits", "strain_logit"]

# ---- evaluation gates (docs/ML-PLAN.md section 8) ---------------------------
GATES = {
    "register_macro_f1": 0.75,
    "pcrg_gain_points": 5.0,
    "technique_macro_auroc": 0.85,
    "strain_precision": 0.90,
    "model_mb": 5.0,
    "latency_ms": 40.0,
    "fairness_max_gap_points": 5.0,
}
SEED = 1337
