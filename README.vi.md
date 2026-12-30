# lamdep · AI Clean

[Tiện ích xóa bóng tài liệu · Cài đặt và đóng gói](LAMDEP.md) · TFLite FP16 / ONNX FP32 · C++ WebAssembly

# illum-deshadow

[English](README.md) · Tiếng Việt · [日本語](README.ja.md)

Xóa bóng khỏi ảnh chụp tài liệu. Một mạng nhỏ (khoảng 4,3 triệu tham số) dự đoán bản đồ độ sáng 256×256, rồi trang ở độ
phân giải gốc được chia cho bản đồ này. Sau đó một chuỗi hậu xử lý C++ làm trắng nền giấy và dọn phần bóng còn sót. Mô
hình không tự sinh ra chữ: mọi nét chữ đều lấy từ ảnh gốc.

## Demo

<img src="samples/app_demo.gif" width="300" alt="Một hóa đơn có bóng được làm sạch trong ứng dụng e-Scanner">

Quay màn hình ứng dụng e-Scanner trên iPhone: chọn một hóa đơn mẫu, thấy bộ lọc cổ điển "Magic Color" để lại vệt ám xanh
ở chỗ có bóng, chuyển sang "AI Clean" (bộ lọc dùng mô hình này), rồi lưu PDF. Ứng dụng có thêm vài bước làm sạch so với
repo này. [Video (MP4)](samples/app_demo.mp4)

## Tải mô hình

Tải các file từ [bản phát hành v1.0.0](https://github.com/nccong85/illum-deshadow/releases/tag/v1.0.0) vào thư mục
`models/`, rồi kiểm tra:

```sh
cd models && shasum -a 256 -c SHA256SUMS
```

| File | Dùng cho |
|---|---|
| `illum_deshadow_256.onnx` | Công cụ dòng lệnh, script Python và phần đánh giá bên dưới |
| `illum_deshadow_256_fp16.tflite` | LiteRT trên thiết bị di động (xem phiên bản runtime trong [MODEL_CARD.md](MODEL_CARD.md)) |

## C++

Cần CMake 3.20 trở lên, trình biên dịch C++17 và OpenCV 4 (từ 4.5 trở lên; chưa hỗ trợ OpenCV 5). Mới thử trên macOS
(Apple silicon). Gói `opencv` của Homebrew hiện cài bản 5, nên hãy cài bản 4 và chỉ cho CMake đường dẫn tới nó:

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

Thêm `--model-only` để bỏ qua bước hậu xử lý. Khi build test, CMake sẽ tải GoogleTest; tắt test bằng
`-DILLUM_BUILD_TESTS=OFF`.

```cpp
#include "illum_deshadow/pipeline.h"

illum_deshadow::ShadingModel model("models/illum_deshadow_256.onnx");
cv::Mat shading = model.predict(page);
cv::Mat clean = illum_deshadow::remove_shadow(page, shading);
```

Nếu dùng runtime khác, truyền bản đồ độ sáng 256×256 kiểu `CV_32FC3` (BGR) của bạn vào `remove_shadow`. Bản đồ có giá trị
NaN hoặc vô cực sẽ bị từ chối bằng `cv::Exception`.

## Python (chỉ mô hình)

```sh
pip install -r python/requirements.txt
python python/illum_deshadow.py models/illum_deshadow_256.onnx samples/soft_input.jpg out.jpg
```

## Kết quả

Phần test của hai bộ dữ liệu công khai, ở đúng độ phân giải của file. Điểm từng ảnh nằm trong `benchmark/*.csv`.

| Bộ dữ liệu | Cách xử lý | PSNR ↑ | SSIM ↑ | RMSE ↓ | PSNR sau cân kênh ↑ |
|---|---|---|---|---|---|
| Jung (20) | Ảnh gốc | 12.93 | 0.796 | 61.34 | 17.81 |
| | Chỉ mô hình | **21.67** | **0.847** | **22.89** | **23.98** |
| | Cả chuỗi | 18.84 | 0.780 | 30.11 | 19.41 |
| Kligler (28) | Ảnh gốc | 13.25 | 0.814 | 56.75 | 14.00 |
| | Chỉ mô hình | **20.87** | **0.870** | **27.28** | **26.79** |
| | Cả chuỗi | 11.77 | 0.731 | 66.31 | 23.08 |

"Sau cân kênh" nghĩa là mỗi kênh màu được nhân với một hệ số để khớp với ảnh đích trước khi chấm điểm. Cách này loại bỏ
khác biệt về độ sáng chung và cân bằng trắng.

**Cả chuỗi cho điểm thấp hơn chỉ dùng mô hình, và trên Kligler còn thấp hơn ảnh gốc ở PSNR thường.** Chuỗi này được làm
để biến nền giấy thành trắng. Ảnh đích lại giữ giấy màu xám (khoảng 160–180 ở ba trang Kligler đã kiểm, so với khoảng 250
sau chuỗi). Chuỗi cũng tăng độ tương phản, nên mép bóng còn sót dễ thấy hơn. Dùng `--model-only` để giữ gần với ảnh gốc,
và dùng cả chuỗi khi muốn trang trắng như bản scan.

Để chạy lại, lấy bộ dữ liệu từ tác giả, sắp phần test thành `input/` và `target/` với tên file khớp nhau, rồi chạy:

```sh
pip install -r python/requirements.txt
python benchmark/run.py path/to/test benchmark/result.csv
```

SSIM được tính trên ảnh xám với cửa sổ Gauss 11×11. Các bài báo dùng độ phân giải và cài đặt SSIM khác nhau, nên đừng so
trực tiếp các con số này với bảng đã công bố.

## Hạn chế

- Mép bóng sắc có thể để lại một đường kẻ.
- Giấy màu được làm sạch ít hơn giấy trắng, và các mảng màu nhạt, phẳng có thể bị phai.
- Cả chuỗi có thể thêm những đốm màu mờ, thấy ở trang độ phân giải thấp (khoảng 0,3 MP).
- Bút chì rất mờ và bút dạ quang mới được thử ít.

## Giấy phép

- Mã nguồn và ảnh mẫu: [Apache-2.0](LICENSE).
- Trọng số mô hình (`.onnx` và `.tflite`): [CC BY-SA 4.0](models/LICENSE). Ghi công "illum-deshadow by Nguyen Chi Cong"
  kèm đường dẫn tới repo này, và chia sẻ trọng số đã sửa đổi theo cùng giấy phép.
- Cần giấy phép thương mại không kèm điều khoản ShareAlike, hoặc hỗ trợ tích hợp cho mục đích thương mại, xin liên hệ
  [nccong85@gmail.com](mailto:nccong85@gmail.com).

Bộ dữ liệu đánh giá không đi kèm repo và có điều khoản riêng.

---

Từ tác giả của **e-Scanner**, ứng dụng scan tài liệu có PDF và OCR:
[App Store](https://apps.apple.com/app/id6790476934?pt=129164581&ct=github&mt=8) ·
[Google Play](https://play.google.com/store/apps/details?id=io.pbsolutions.escanner&referrer=utm_source%3Dgithub) ·
[Website](https://escanner.pbsolutions.io/vi/?utm_source=github)
