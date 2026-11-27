"""Step 6: export VoxSense-Tiny to ONNX (opset 17), simplify, int8 dynamic-quantise, verify, size-check.

  python -m voxsense.export_onnx --ckpt student_full/student.pt --out voxsense-tiny.int8.onnx

Only MatMul/Gemm weights are quantised: the depthwise/pointwise convolutions stay fp32 because
onnxruntime-web's WASM backend has no ConvInteger kernel. Size is still well under 5 MB.
"""
from __future__ import annotations

import argparse
import shutil
from pathlib import Path

import numpy as np
import torch

from . import config as C
from .evaluate import load_student


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ckpt", required=True)
    ap.add_argument("--out", default="voxsense-tiny.int8.onnx")
    ap.add_argument("--quantize-conv", action="store_true", help="also int8 Conv (smaller, but onnxruntime-web WASM may lack ConvInteger: test in the browser)")
    ap.add_argument("--copy-to", help="optional: e.g. app/public/models/voxsense-tiny.int8.onnx")
    a = ap.parse_args()
    out = Path(a.out)
    fp32 = out.with_name("voxsense-tiny.fp32.onnx")
    simp = out.with_name("voxsense-tiny.sim.onnx")

    model = load_student(a.ckpt, torch.device("cpu"))
    mel = torch.randn(1, C.N_FRAMES, C.N_MELS) * 3 - 4
    aux = torch.zeros(1, C.N_FRAMES, C.AUX_CH)
    kw = dict(input_names=[C.ONNX_INPUT_MEL, C.ONNX_INPUT_AUX], output_names=C.ONNX_OUTPUTS, opset_version=17,
              dynamic_axes={n: {0: "batch"} for n in [C.ONNX_INPUT_MEL, C.ONNX_INPUT_AUX] + C.ONNX_OUTPUTS})
    try:
        torch.onnx.export(model, (mel, aux), str(fp32), dynamo=False, **kw)
    except TypeError:  # older torch without the dynamo flag
        torch.onnx.export(model, (mel, aux), str(fp32), **kw)

    import onnx
    from onnxsim import simplify
    m = onnx.load(str(fp32))
    m_s, ok = simplify(m)
    onnx.save(m_s if ok else m, str(simp))
    print("onnxsim", "ok" if ok else "failed, using the raw export")

    from onnxruntime.quantization import QuantType, quantize_dynamic
    quantize_dynamic(str(simp), str(out), weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul", "Gemm"] + (["Conv"] if a.quantize_conv else []))

    # parity check fp32 torch vs int8 ORT on random batches
    import onnxruntime as ort
    s = ort.InferenceSession(str(out), providers=["CPUExecutionProvider"])
    mel_b = torch.randn(8, C.N_FRAMES, C.N_MELS) * 3 - 4
    aux_b = torch.cat([torch.randn(8, C.N_FRAMES, 1).clamp(-1, 1), torch.ones(8, C.N_FRAMES, 1)], dim=-1)
    with torch.no_grad():
        ref = [t.numpy() for t in model(mel_b, aux_b)]
    got = s.run(None, {C.ONNX_INPUT_MEL: mel_b.numpy(), C.ONNX_INPUT_AUX: aux_b.numpy()})
    for name, r, g in zip(C.ONNX_OUTPUTS, ref, got):
        err = float(np.abs(r - g).max())
        print(f"{name}: max abs err fp32 vs int8 = {err:.4f}")
        if name == "register_pos" and err > 0.1:
            print("WARNING: register position drifted more than 0.1 after quantisation")

    mb = out.stat().st_size / 1024 / 1024
    print(f"int8 model: {mb:.2f} MB (limit {C.MAX_MODEL_BYTES / 1024 / 1024:.0f} MB) ->", "PASS" if out.stat().st_size <= C.MAX_MODEL_BYTES else "FAIL")
    if a.copy_to:
        Path(a.copy_to).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(out, a.copy_to)
        print("copied to", a.copy_to)


if __name__ == "__main__":
    main()
