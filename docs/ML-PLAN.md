# VoxSense: on-device vocal technique and quality model (plan)

> Status: **plan only.** Train on Kaggle free tier first. Integrate into Sonaq only if the evaluation gates in section 8 pass.

## 1. The job (why this model)

Pitch tracking already tells a singer *where* they are. It cannot tell them *how* they are producing the sound. VoxSense predicts, per 1 s window of a recording:

| Head | Output | Used in the app for |
|---|---|---|
| Register | continuous **chest ↔ head position** (0..1), plus the class chest / mix / head / falsetto | live register meter in exercises; "you flipped into falsetto at E4" in Archive feedback |
| Technique | multi-label: breathy, pressed, belt, vocal fry, vibrato, straight, trill/lip-trill | checks that a "breathy" or "belt" exercise is actually being done; technique tags on takes |
| Strain risk | advisory score 0..1 ("possible tension", never a diagnosis) | gentle "ease off" prompts; feeds the engine's existing `strain` back-off |
| Speech style (stretch goal) | monotone ↔ expressive, rushed ↔ measured, uptalk | Executive Presence and voice-actor feedback |

Constraints: runs **in the browser and the Android WebView**, CPU/WASM only (WebGPU optional), **< 5 MB** model, **< 40 ms per 1 s window** on a mid-range phone, private (no upload), free.

## 2. Architecture (trending + custom)

**Teacher (offline, Kaggle GPU):** a self-supervised speech encoder fine-tuned on our labels.
- Primary: **WavLM Base+** (HF `microsoft/wavlm-base-plus`, 95M params), with weighted-sum pooling over all transformer layers. Layer weighting matters because register and phonation cues sit in middle layers.
- Alternative: **MERT-v1-95M** (music-aware SSL, HF `m-a-p/MERT-v1-95M`), which may beat WavLM on singing. Train both and keep the better teacher, or ensemble them as a teacher.

**Student (shipped):** "VoxSense-Tiny", about 1.5 to 3M params.
- Input: 64-bin log-mel at 16 kHz, 25 ms window, 10 ms hop, **plus 2 aux channels: log-F0 and voicing probability** (from a tiny pitch estimator, or the app's own pitchy track at inference).
- Body: 4 depthwise-separable conv blocks (ConvNeXt-style) → 2 **Conformer-lite** blocks (4 heads, d=144) → attentive statistics pooling.
- Heads: register (regression + 4-class), technique (multi-label sigmoid), strain (sigmoid with a calibrated threshold).

### 2.1 Novel mechanism: Pitch-Conditioned Register Gating (PCRG) + ordinal prototypes

Register and pitch are entangled: high notes are usually head voice, so a naive model learns "high pitch = head" and fails on chest belts or low falsetto. We break that shortcut with three pieces:

1. **F0-FiLM gating.** A small MLP turns the per-frame log-F0 relative to the singer's comfortable range (the app knows this from onboarding) into FiLM scale/shift parameters that modulate every conv block. The model is told the pitch explicitly, so it learns timbre cues **given** pitch instead of using pitch as a proxy.
2. **Pitch-adversarial branch.** A gradient-reversal head tries to predict the absolute pitch class from the pooled register embedding. Reversing its gradient removes residual pitch information from the register representation.
3. **Ordinal register prototypes.** Instead of plain softmax, learn 4 prototype vectors on a 1-D manifold (chest → mix → head → falsetto) with an **ordinal contrastive loss**. Distance to a neighbouring prototype costs less than distance to a far one, and the continuous chest↔head position is the projection onto that line. This gives the smooth "mix meter" singers actually want, not hard flips.

**Total loss:**
`L = L_reg_ord + λ1·L_tech_BCE(focal) + λ2·L_strain_BCE + λ3·L_KD(teacher logits + layer-feature hint) − λ4·L_pitch_adv`
- λ4 is ramped in with the usual DANN schedule.
- Distillation uses temperature T=2 on the logits, plus a feature-hint loss from the teacher's pooled layer-weighted embedding to the student's pooled embedding through a linear adapter.

### 2.2 Why not the alternatives
- **Whisper-tiny encoder (39M):** strong for speech but too large for the < 5 MB budget after int8, and weaker on sustained singing.
- **CREPE alone:** pitch only, so it doesn't solve the job.
- **Server inference on a free HF Space (2 vCPU):** a fallback for heavy batch re-analysis only. Privacy and latency favour on-device.

## 3. Data (free, public; verify each licence before use)

| Dataset | What it gives | Licence (to verify) |
|---|---|---|
| **VocalSet** (Wilkins et al., 2018) | 20 trained singers; techniques: belt, breathy, vibrato, straight, vocal fry, lip trill, trill, inhaled, plus scales/arpeggios/long tones on 5 vowels | CC BY 4.0 |
| **GTSinger** (2024) | multi-singer, multi-language technique-annotated singing (mixed voice, falsetto, breathy, pharyngeal, vibrato, glissando) with phoneme alignments | CC BY-NC-SA (non-commercial: fine for research; check before shipping) |
| **Sonaq in-house set** (built in phase 0) | 30 to 60 volunteers recording the app's own exercises on phone mics, labelled by the exercise intent (e.g. "head-ooh", "chest-mum") plus self-report of register and strain | our own consent form; the closest match to real usage |
| **MUSAN** (noise/music) + an **OpenAIR / MIT IR survey** room IR set | augmentation | CC BY 4.0 / per-file |
| **RAVDESS** / **CREMA-D** (speech stretch goal) | expressive vs neutral speech, prosody | CC BY-NC-SA / ODbL |
| *(optional)* Saarbruecken Voice Database | pathological vs healthy phonation, used only to pre-train the strain head | free with registration, research use |

**Label mapping:** VocalSet and GTSinger technique tags map to our technique heads. Register labels come from GTSinger (mixed, falsetto), VocalSet's register-specific tasks, and the in-house set. Strain is weakly labelled from pressed/belt/fry segments plus in-house self-reports, and is treated as **advisory only**.

## 4. Cleaning and quality control

1. Resample to 16 kHz mono and loudness-normalise to −23 LUFS. Drop clips with clipping > 0.5% or SNR < 15 dB (estimated with a VAD).
2. VAD-trim silences (Silero-VAD), then split into 1.0 s windows with 0.5 s hop. Drop windows with < 60% voicing.
3. De-duplicate near-identical takes using an audio fingerprint (chromaprint) per singer.
4. **Singer-disjoint splits:** train 70 / val 15 / test 15 by *singer*, never by clip, so we measure generalisation to new voices. Stratify by sex/voice type and language.
5. Label audit: 5% of windows spot-checked by 2 listeners. Compute Cohen's κ and drop or merge tags with κ < 0.5.
6. Balance: class-balanced sampling plus focal loss for rare techniques (fry, inhaled).

## 5. Input transformations and augmentation (match phones, not studios)

- **Features:** 64-bin log-mel (fmin 50, fmax 8000) plus log-F0 and voicing (pYIN offline; at inference the app supplies its pitchy track, so train on a **pitchy-like** F0 with jitter added for robustness).
- **Device realism:** random mic EQ curves, **Opus/WebM codec round-trip at 24 to 48 kbps** (what MediaRecorder produces), room IR convolution, MUSAN noise at 5 to 25 dB SNR, AGC-like compression, and gain jitter ±6 dB.
- **Careful with pitch shifting:** at most ±1 semitone, because larger shifts change register realism. Instead of shifting, rely on F0 conditioning.
- **SpecAugment:** time masks 2×20 frames and frequency masks 2×8 bins. Mixup only within the same register class.

## 6. Training on Kaggle free tier (about 30 GPU h/week, T4×2 or P100)

| Step | Notebook | GPU time | Output |
|---|---|---|---|
| 0 | `00_data_prep` (CPU): download, clean, split, cache features as fp16 `.npy` shards in a Kaggle Dataset | CPU | `voxsense-features` dataset |
| 1 | `01_teacher_wavlm`: freeze for 2 epochs, then unfreeze the top 6 layers; AdamW, LR 2e-5 / 1e-3 heads; mixed precision; 10 to 15 epochs | ~6 to 8 h | teacher checkpoint + val metrics |
| 2 | `02_teacher_mert` (optional comparison) | ~6 h | second teacher |
| 3 | `03_teacher_logits`: dump teacher soft labels and pooled embeddings for all train windows (no augmentation) | ~1 h | KD targets |
| 4 | `04_student_pcrg`: train VoxSense-Tiny with the full loss; OneCycle LR 3e-3, batch 256, 60 epochs, EMA weights | ~4 to 6 h | student checkpoint |
| 5 | `05_ablations`: student without FiLM, without adversarial branch, softmax instead of ordinal prototypes, without KD | ~6 h | ablation table (proves the novel mechanism helps) |
| 6 | `06_export`: ONNX export (opset 17), onnxsim, **int8 dynamic quantisation**, accuracy-drop check | CPU | `voxsense-tiny.int8.onnx` |

Tracking: Weights & Biases free tier, or a CSV log committed to the Kaggle notebook outputs. Seeds fixed, with 3 seeds for the final student.

## 7. Evaluation

- **Register:** macro-F1 (4-class), plus Spearman ρ of the continuous chest↔head position against labels. Also **pitch-controlled accuracy**: accuracy within matched pitch bins. This is the key metric for PCRG.
- **Technique:** per-tag AUROC and macro-F1 at a tuned threshold.
- **Strain:** AUROC and recall at 90% precision (we prefer fewer false alarms). Calibration via ECE < 0.05 after temperature scaling.
- **Robustness:** a held-out **phone-mic test set** from the in-house recordings (different singers), plus a codec-degraded copy of the test split.
- **On-device:** model size, onnxruntime-web WASM latency per 1 s window on a mid-range Android phone (Chrome WebView), and memory.
- **Fairness:** metrics broken down by voice type, sex and language. Flag any group more than 5 points worse.

## 8. Go / no-go gates for integrating into Sonaq

| Gate | Threshold |
|---|---|
| Register macro-F1 (singer-disjoint, phone-mic set) | ≥ 0.75 |
| Pitch-controlled register accuracy improvement vs no-PCRG ablation | ≥ +5 points |
| Technique macro-AUROC | ≥ 0.85 |
| Strain precision at the chosen threshold | ≥ 0.90 (advisory only) |
| Model size (int8) | ≤ 5 MB |
| Latency per 1 s window, mid phone, WASM | ≤ 40 ms |
| No group more than 5 points below the mean | required |

If the gates fail: iterate on data (more in-house phone recordings) before architecture. If the size or latency gates fail, drop the Conformer-lite blocks (CNN-only) or move the heavy re-analysis to the HF Space fallback.

## 9. Integration plan (only after the gates pass)

1. `app/src/ml/voxsense.ts`: lazy-load `onnxruntime-web` (WASM SIMD, WebGPU if available) and the model from `/models/voxsense-tiny.int8.onnx` (cached by the service worker). Inference runs in a Worker.
2. Feature extraction in the Worker: the same log-mel (implement it in TS with the same constants, and unit-test it against the Python reference with a golden-file test), plus F0 from the existing pitchy track.
3. Use it in:
   - **Voice Archive:** register timeline and technique tags per take, and register-aware feedback ("you stayed in chest up to D4, then flipped").
   - **Exercise Player:** a live register meter on register exercises, at about 2 windows/s.
   - **Engine:** a strain-risk signal feeds the existing `strain` back-off. It's never a diagnosis, and the UI copy says "possible tension".
4. Settings toggle "Smart voice analysis (on device)", with a model download size notice.
5. Monitoring: on-device only (no telemetry by default). An opt-in "share anonymous feedback" thumbs up/down on predictions helps improve labels later.

## 10. ML lifecycle

```mermaid
flowchart LR
  A[Collect<br/>VocalSet, GTSinger,<br/>in-house phone set] --> B[Clean & QC<br/>resample 16k, LUFS, VAD,<br/>dedupe, singer-disjoint split,<br/>label audit kappa]
  B --> C[Transform<br/>log-mel 64 + F0 + voicing,<br/>codec / IR / noise / EQ aug,<br/>SpecAugment]
  C --> D[Teacher<br/>WavLM Base+ / MERT<br/>fine-tune on Kaggle]
  D --> E[Distil<br/>VoxSense-Tiny with PCRG:<br/>F0-FiLM, pitch-adversarial,<br/>ordinal prototypes, KD]
  E --> F[Evaluate<br/>singer-disjoint, phone-mic,<br/>pitch-controlled, fairness,<br/>calibration, ablations]
  F -->|gates fail| A
  F -->|gates pass| G[Export<br/>ONNX opset 17, int8,<br/>size and latency check]
  G --> H[Integrate<br/>onnxruntime-web in a Worker:<br/>Archive, Exercise Player, engine]
  H --> I[Monitor<br/>on-device only,<br/>opt-in feedback labels]
  I --> A
```

## 11. Milestones

| Phase | Deliverable | Effort |
|---|---|---|
| P0 | In-house recording protocol + consent form, and an export of labelled takes from the Voice Archive (opt-in) | 1 week |
| P1 | Kaggle `00_data_prep` dataset published (private) | 2 to 3 days |
| P2 | Teacher trained, baseline metrics | 1 week (GPU quota bound) |
| P3 | Student with PCRG, plus the ablation table | 1 to 2 weeks |
| P4 | Export, browser latency benchmark (a small standalone HTML harness) | 3 days |
| P5 | Go/no-go review against section 8, then integration if passed | review |

## 12. Risks and ethics

- **Label noise in register:** even experts disagree near the passaggio. Hence the ordinal or continuous output, and we show confidence.
- **Not medical:** strain is advisory, with copy that points to rest, hydration, and an ENT/SLP for persistent symptoms.
- **Licences:** GTSinger and RAVDESS are non-commercial. If Sonaq becomes commercial, retrain without them, or with permission, before shipping.
- **Bias:** under-represented voices (children, older adults, some languages) need in-house data, tracked with fairness metrics.
- **Privacy:** inference is on device, and any data contribution is opt-in with deletion support.
