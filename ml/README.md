# VoxSense training pipeline (Kaggle free tier)

Binding plan: `docs/ML-PLAN.md`. Nothing here has been trained yet. The app ships an on-device DSP
fallback ("VoxSense Lite") and switches to the model automatically once
`app/public/models/voxsense-tiny.int8.onnx` exists.

Code layout (`ml/voxsense/`): `config.py` (all constants), `features_np.py` / `features.py` (log-mel),
`data_prep.py`, `dataset.py`, `augment.py`, `teacher.py`, `student.py`, `losses.py`,
`train_teacher.py`, `distill_student.py`, `evaluate.py`, `export_onnx.py`, `features_golden.py`.

## 0. Before you start
- Verify every dataset licence. GTSinger and RAVDESS are non-commercial.
- Kaggle account with phone verification (needed for GPU and internet). Free quota is about 30 GPU h/week.

## 1. Create Kaggle datasets (upload once)
1. `vocalset`: download VocalSet 1.2 from https://zenodo.org/records/1193957 , unzip, upload the folder that contains `FULL/`.
2. `gtsinger`: clone/download https://github.com/GTSinger/GTSinger (follow its README for the audio), upload. Check the folder layout against `gtsinger_records()` in `data_prep.py`.
3. `sonaq-inhouse` (optional, strongly recommended for the phone-mic gate): `manifest.csv` with columns
   `path,singer,sex,lang,register,techniques,strain` plus the wavs.
4. `voxsense-noise` (optional): MUSAN `noise/` and `music/` subsets plus an IR set (OpenAIR / MIT IR survey). Without it, augmentation uses synthetic coloured noise and synthetic IRs.
5. `voxsense-code`: zip of this `ml/` folder (so `import voxsense` works). Or `git clone` the repo in the notebook.

## 2. Run order (each is a Kaggle notebook; `!cd /kaggle/input/voxsense-code && pip install -r requirements.txt`)
| Step | Accelerator | Command | GPU time |
|---|---|---|---|
| 0 data prep | CPU | `python -m voxsense.data_prep --vocalset /kaggle/input/vocalset --gtsinger /kaggle/input/gtsinger --inhouse /kaggle/input/sonaq-inhouse/manifest.csv --out /kaggle/working/features` then save output as dataset `voxsense-features` | none |
| 1 teacher | T4 x2 or P100, internet on | `python -m voxsense.train_teacher --data /kaggle/input/voxsense-features --out /kaggle/working/teacher --noise-dir /kaggle/input/voxsense-noise` | 6 to 8 h |
| 3 soft labels | GPU | `python -m voxsense.train_teacher --data ... --out /kaggle/working/teacher --dump` | ~1 h |
| 4 student | GPU | `python -m voxsense.distill_student --data ... --targets /kaggle/input/teacher/teacher_targets.npz --out /kaggle/working/student_full` | 4 to 6 h |
| 5 ablations | GPU | same as 4 with `--no-film`, `--no-adv`, `--no-ordinal`, `--no-kd` (the last needs no targets) into separate `--out` folders | ~6 h |
| 6 evaluate | GPU or CPU | `python -m voxsense.evaluate --data ... --ckpt student_full/student.pt --ablation student_nofilm/student.pt --out metrics.json` | minutes |
| 7 export | CPU | `python -m voxsense.export_onnx --ckpt student_full/student.pt --out voxsense-tiny.int8.onnx` | minutes |

Total about 18 to 23 GPU hours for one pass (step 2, the optional MERT teacher, is not wired up). Run the 3-seed final
student by repeating step 4 with `--seed 1`, `--seed 2`, `--seed 3` as separate runs. Save outputs between sessions as Kaggle datasets
(sessions cap at 9 to 12 h).

Smoke test first: `data_prep.py --limit 40`, `train_teacher.py --epochs 1`, `distill_student.py --epochs 1 --no-kd`.

## 3. Gates
`evaluate.py` prints PASS/FAIL per gate from ML-PLAN section 8 and an overall GO/NO-GO. Latency printed there is
native CPU; confirm on a mid-range Android phone in WASM before integrating. If any gate fails, fix data
before architecture.

## 4. Ship the model
Download `voxsense-tiny.int8.onnx` from the notebook output and put it at:

    app/public/models/voxsense-tiny.int8.onnx

Also copy the ORT runtime files as described in `app/public/models/README.md`, then `cd app && npm run build`. No code changes: `getVoxSense()` finds it with a HEAD request and switches
from Lite to Model. Input contract (must stay in sync with `config.py`): `mel [B,97,64]` raw log-mel,
`aux [B,97,2]` (F0 relative to the singer's range, voicing); outputs `register_pos`, `register_logits`,
`tech_logits`, `strain_logit`. Normalisation is baked into the graph.

## 5. Features golden file
The TypeScript log-mel is tested against `app/src/ml/golden/features.golden.json`. After changing any feature
constant: `cd ml && python -m voxsense.features_golden` (needs only numpy).
