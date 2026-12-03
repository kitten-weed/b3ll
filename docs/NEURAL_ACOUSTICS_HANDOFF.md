# B3LL Layer 2: Offline Neural Formant & Glottal Estimator Handoff

## 1. Objective
Supplement B3LL's classical **Layer 1 DSP engine** (`src/bell-dsp.js`, `offline-v3-burg`: Burg LPC + Aberth-Ehrlich roots + Viterbi tracking + Iseli `H1*-H2*` + 2D CPPS) with a **< 3 MB INT8-quantized neural acoustic estimator** (`bell-acoustics-net.onnx`) running **100% locally** inside Electron / WebAssembly (`onnxruntime-web` WASM or WebGPU) inside an `AudioWorklet`.

**Why Layer 2 exists:** Classical Burg LPC achieves ~21–27 Hz MAE on clean vowels, but degrades on:
- Very high fundamental frequencies (`F0 > 260 Hz`) where sparse harmonics under-sample the vocal-tract envelope.
- Strongly breathy/aspirated phonation (`HNR < 8 dB`) where aspiration noise masks F2/F3 poles.
- Low-SNR laptop microphones (`SNR < 15 dB`) and heavy room reverberation.

---

## 2. Exact Input / Output Contract (Matches `BellDSP.analyseBuffer`)

### Input Tensor
- **Shape:** `[1, 64, T]` (`float32`), 64-bin log-Mel spectrogram at `16 kHz` (`n_fft=512`, `win_length=400` [25 ms], `hop_length=160` [10 ms], `fmin=50 Hz`, `fmax=7600 Hz`, per-utterance CMVN).
- **Streaming / Chunked Window:** `T = 100` frames (`1.0 s`) or variable-length up to `T = 600` (`6.0 s`).

### Output Tensors (Per-Frame Predictions at 100 Hz)
| Head | Shape | Units / Range | Loss Function |
|---|---|---|---|
| `voicing_prob` | `[1, 1, T]` | `[0, 1]` probability | BCEWithLogitsLoss |
| `formants_hz` | `[1, 4, T]` | `(F1, F2, F3, F4)` in Hz (normalized `/ 5000`) | Voiced-masked Huber (SmoothL1) + delta-smoothness penalty |
| `formant_sigma` | `[1, 4, T]` | Predicted log-variance (aleatoric uncertainty) | Gaussian NLL (used for Layer 1 + Layer 2 fusion!) |
| `glottal_oq` | `[1, 2, T]` | `(open_quotient [0.3..0.9], h1h2_star_db [-10..20])` | Voiced-masked SmoothL1 |
| `vtl_cm` | `[1, 1, T]` | Vocal tract length (`12.0..19.5 cm`) | Voiced-masked SmoothL1 |

---

## 3. Training Data Pipeline (Zero-Leak, Scientifically Grounded)

### Stage A: Synthetic Ground-Truth Pretraining (Exact Labels, 200k Clips)
1. **Parametric Klatt / Rosenberg-LF Synthesizer** (expanding `tests/benchmark-dsp.cjs` into Python/PyTorch):
   - Sample `F0` continuously across `75–420 Hz` (with natural pitch contours, vibrato, and micro-jitter).
   - Sample `VTL` (`12.5–19.0 cm`) and vowel trajectories `(F1, F2, F3, F4)` + realistic bandwidths `(B1..B4)` from the Hillenbrand / Peterson-Barney acoustic vowel space.
   - Sample glottal **Open Quotient (`OQ ∈ [0.32, 0.90]`)** and **Return Phase (`Ra`)** so `H1*-H2*` and vocal weight have exact mathematical ground truth.
2. **Real-World Mic & Room Augmentation (Critical for Laptop Robustness)**:
   - Convolve with open Room Impulse Responses (MIT IR Survey / OpenSLR SLR28).
   - Apply random biquad EQ tilts (`±10 dB` shelf/tilt) to force **microphone-EQ invariance**.
   - Mix MUSAN / DNS-Challenge background noise at `SNR ∈ [5, 35] dB` + browser WebRTC-style 300 Hz high-pass / AGC compression.

### Stage B: Real Speech Fine-Tuning (Praat + Weakly Supervised Pseudo-Labels)
- **Datasets:** Hillenbrand (1995) hand-verified vowel formants, VTR-TIMIT (hand-corrected F1–F3 trajectories), Saarbrücken Voice Database (healthy + breathy/pressed phonation), and LibriTTS-R clean speech labeled via **Praat Burg + Parselmouth** (filtered to high-clarity vowel nuclei).
- **Holdout Benchmark:** Never train on the `tests/benchmark-dsp.cjs` synthetic cases or VTR-TIMIT test split.

---

## 4. Recommended Model Architecture (< 3 MB INT8)
A depthwise-separable **1D ConvNeXt / Conformer-Lite** backbone keeps latency under `15 ms` per 3-second take on CPU WASM:
- **Stem:** `Conv1d(64 -> 96, k=5, pad=2)` + LayerNorm + GELU
- **Backbone:** 4× Depthwise-Separable Conformer blocks (`d_model=96`, `kernel=7`, `heads=4`, `ffn=192`, `dropout=0.1`) — ~380k parameters total (~1.5 MB FP32, **~420 KB INT8**!).
- **Heads:** Linear projections per output head above.

### Export & Quantization Command
```bash
# 1. Export PyTorch model with dynamic time axis T
python3 export_onnx.py --ckpt best.pt --out bell-acoustics-fp32.onnx --opset 17

# 2. Dynamic INT8 quantization for WebAssembly SIMD
python3 -c "from onnxruntime.quantization import quantize_dynamic, QuantType; quantize_dynamic('bell-acoustics-fp32.onnx', 'bell-acoustics-int8.onnx', weight_type=QuantType.QInt8)"
```

---

## 5. Runtime Fusion Contract with Layer 1 (`src/bell-dsp.js`)
Never blindly trust a neural net over physics. Fuse Layer 1 (Burg + Viterbi) and Layer 2 (`bell-acoustics-int8.onnx`) per frame using **inverse-variance (Bayesian) fusion**:

```javascript
// Pseudocode for Layer 1 + Layer 2 fusion
const wDsp = (clarity >= 0.72 && f0 <= 240 && snr >= 18) ? 0.65 : 0.25;
const wNet = (1 - wDsp) * clamp(1 / (1 + netSigma), 0.1, 1.0);
const f2Fused = (wDsp * f2Burg + wNet * f2Net) / (wDsp + wNet);
```

- **Fallback guarantee:** If `onnxruntime-web` or the `.onnx` file is absent (e.g. single-file standalone HTML build), B3LL runs 100% on Layer 1 (`offline-v3-burg`) with zero degradation.
- **Validation gate:** A trained Layer 2 model only ships if it beats Layer 1 on `node tests/benchmark-dsp.cjs` AND reduces `F2 MAE` on `SNR <= 15 dB` and `F0 >= 260 Hz` stress cases without increasing Mic-EQ drift.
