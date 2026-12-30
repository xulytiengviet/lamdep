# lamdep · AI Clean

[Tiện ích xóa bóng tài liệu · Cài đặt và đóng gói](LAMDEP.md) · TFLite FP16 / ONNX FP32 · C++ WebAssembly

# illum-deshadow

English · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md)

Removes shadows from photos of documents. A small network (about 4.3 M parameters) predicts a 256×256 shading map, and
the full-resolution page is divided by it. A C++ post-processing chain then whitens the paper and cleans up what is left
of the shadow. Text is never generated: every stroke comes from the input photo.

## Demo

<img src="samples/app_demo.gif" width="300" alt="A shadowed receipt cleaned in the e-Scanner app">

Screen recording of the e-Scanner iPhone app: pick a sample receipt, see the classical "Magic Color" filter leave a blue
cast where the shadow was, switch to "AI Clean" (the filter that uses this model), then save the PDF. The app runs a few
more clean-up steps than this repo. [Video (MP4)](samples/app_demo.mp4)

## Get the model

Download the files from the [v1.0.0 release](https://github.com/nccong85/illum-deshadow/releases/tag/v1.0.0) into
`models/`, then check them:

```sh
cd models && shasum -a 256 -c SHA256SUMS
```

| File | Use |
|---|---|
| `illum_deshadow_256.onnx` | The CLI, the Python script and the benchmark below |
| `illum_deshadow_256_fp16.tflite` | LiteRT on mobile (see [MODEL_CARD.md](MODEL_CARD.md) for runtime versions) |

## C++

Needs CMake 3.20+, a C++17 compiler and OpenCV 4 (4.5 or newer; OpenCV 5 is not supported yet). Tested on macOS
(Apple silicon) only. Homebrew's `opencv` formula now installs version 5, so install version 4 and point CMake to it:

```sh
brew install cmake opencv@4
export OpenCV_DIR="$(brew --prefix opencv@4)/lib/cmake/opencv4"
```

```sh
cmake -S . -B build
cmake --build build -j
ctest --test-dir build
./build/illum-deshadow models/illum_deshadow_256.onnx samples/soft_input.jpg out.jpg
```

Add `--model-only` to skip the post-processing. Building the tests downloads GoogleTest; turn them off with
`-DILLUM_BUILD_TESTS=OFF`.

```cpp
#include "illum_deshadow/pipeline.h"

illum_deshadow::ShadingModel model("models/illum_deshadow_256.onnx");
cv::Mat shading = model.predict(page);
cv::Mat clean = illum_deshadow::remove_shadow(page, shading);
```

With another runtime, pass your own 256×256 `CV_32FC3` BGR shading map to `remove_shadow`. Maps with NaN or infinite
values are refused with a `cv::Exception`.

## Python (model only)

```sh
pip install -r python/requirements.txt
python python/illum_deshadow.py models/illum_deshadow_256.onnx samples/soft_input.jpg out.jpg
```

## Results

Test splits of two public datasets, at the resolution of the files. Per-image scores are in `benchmark/*.csv`.

| Dataset | Method | PSNR ↑ | SSIM ↑ | RMSE ↓ | PSNR after gain ↑ |
|---|---|---|---|---|---|
| Jung (20) | Input | 12.93 | 0.796 | 61.34 | 17.81 |
| | Model only | **21.67** | **0.847** | **22.89** | **23.98** |
| | Full chain | 18.84 | 0.780 | 30.11 | 19.41 |
| Kligler (28) | Input | 13.25 | 0.814 | 56.75 | 14.00 |
| | Model only | **20.87** | **0.870** | **27.28** | **26.79** |
| | Full chain | 11.77 | 0.731 | 66.31 | 23.08 |

"After gain" scales each colour channel by one factor to match the target before scoring, which removes differences in
overall brightness and white balance.

**The full chain scores lower than the model alone, and on Kligler lower than the input in plain PSNR.** It is built to
turn paper white. The target photos keep grey paper (around 160–180 in the three Kligler pages we checked, against
about 250 after the chain). It also raises contrast, which makes leftover shadow edges easier to see. Use `--model-only`
to stay close to the original photo, and the full chain for a scan-like white page.

To reproduce, get the datasets from their authors, arrange each test split as `input/` and `target/` with matching file
names, and run:

```sh
pip install -r python/requirements.txt
python benchmark/run.py path/to/test benchmark/result.csv
```

SSIM is computed on grey images with an 11×11 Gaussian window. Papers use different resolutions and SSIM settings, so do
not compare these numbers directly with published tables.

## Limits

- Hard shadow edges can leave a line.
- Coloured paper gets less cleanup than white paper, and pale flat tints can fade.
- The full chain can add faint colour mottling, seen on low-resolution pages (about 0.3 MP).
- Very faint pencil and highlighter have had little testing.

## Licence

- Code and sample images: [Apache-2.0](LICENSE).
- Model weights (`.onnx` and `.tflite`): [CC BY-SA 4.0](models/LICENSE). Credit "illum-deshadow by Nguyen Chi Cong" with
  a link to this repository, and share modified weights under the same licence.
- For a commercial licence without the ShareAlike terms, or help with commercial integration, contact
  [nccong85@gmail.com](mailto:nccong85@gmail.com).

The benchmark datasets are not included and have their own terms.

---

From the maker of **e-Scanner**, a document scanner with PDF and OCR:
[App Store](https://apps.apple.com/app/id6790476934?pt=129164581&ct=github&mt=8) ·
[Google Play](https://play.google.com/store/apps/details?id=io.pbsolutions.escanner&referrer=utm_source%3Dgithub) ·
[Website](https://escanner.pbsolutions.io/en/?utm_source=github)
