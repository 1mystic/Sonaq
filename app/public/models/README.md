# VoxSense model slot

Place the trained, int8-quantised model here as:

    voxsense-tiny.int8.onnx

When this file exists, the app lazy-loads onnxruntime-web in a Web Worker and uses the model for the
Voice insights meter ("Model" badge). When it is missing, the app silently uses VoxSense Lite
(on-device signal analysis, "Lite" badge). No code change is needed either way.

Also copy the ONNX Runtime web files next to it (kept out of the bundle on purpose, about 15 MB):

    mkdir -p public/models/ort
    cp node_modules/onnxruntime-web/dist/{ort.wasm.min.mjs,ort-wasm-simd-threaded.mjs,ort-wasm-simd-threaded.wasm} public/models/ort/

If the PWA build then complains the wasm is over the precache limit, add `workbox: { globIgnores: ['**/*.wasm', 'models/**'] }`
to the VitePWA options in vite.config.ts (the model and runtime are fetched at runtime and cached by the browser).

Status: no model has been trained yet. See `ml/README.md` (Kaggle steps) and `docs/ML-PLAN.md`.

Contract (must match `ml/voxsense/config.py`):
- inputs: `mel` float32 [B,97,64] raw log-mel; `aux` float32 [B,97,2] (F0 relative to the singer's range, voicing)
- outputs: `register_pos`, `register_logits` (4), `tech_logits` (7), `strain_logit`
- size budget 5 MB, latency budget 40 ms per 1 s window in WASM
