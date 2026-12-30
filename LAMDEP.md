# lamdep · AI Clean

Tiện ích Chromium Manifest V3 xóa bóng trên ảnh tài liệu. Nhấn biểu tượng lamdep để mở trình chỉnh ảnh trong thẻ riêng. Tiện ích không xin quyền đọc trang web và xử lý ảnh tại máy.

## Cài đặt

1. Giải nén lamdep.zip. Mở chrome://extensions hoặc edge://extensions.
2. Bật **Chế độ dành cho nhà phát triển**, bấm **Tải tiện ích đã giải nén** và chọn thư mục chứa manifest.json.
3. Chọn ảnh, kéo thả hoặc dán bằng Ctrl + V. Nên cắt sát mép giấy trước khi mở.
4. Kéo đường phân cách để kiểm tra nét chữ, dấu và chữ ký. Giảm **Làm trắng nền** khi giấy màu hoặc mực nhạt. **Lưu ảnh PNG** xuất toàn bộ ảnh đã lọc, bất kể vị trí đường phân cách.

Ảnh JPG, PNG, WebP tối đa 30 MB. Ảnh lớn được thu về tối đa 8 triệu điểm ảnh và cạnh dài tối đa 4096 px để giảm bộ nhớ. Ảnh trong suốt được đặt lên nền trắng. Luôn giữ bản gốc. Vùng cháy sáng hoặc mất chi tiết không thể được khôi phục đáng tin cậy.

## Cách hoạt động

- Worker lấy trung bình diện tích toàn trang về 256 × 256 BGR, NCHW, giá trị 0–1.
- U-Net illum-deshadow (~4,25 triệu tham số) dự đoán bản đồ chiếu sáng ba kênh. Chọn TFLite FP16 mặc định (LiteRT.js CPU) hoặc ONNX FP32 (ONNX Runtime Web CPU). FP16 là độ chính xác của trọng số lưu trữ. Cả hai sử dụng tensor vào và ra float32. Chỉ mô hình đang chọn được nạp.
- C++ biên dịch sang WebAssembly lấy phân vị 98 của độ sáng dự đoán làm chuẩn, nội suy song tuyến tính, bù từng kênh tối đa 5 lần và nâng trắng có chọn lọc vùng sáng gần trung tính. Hai thanh chỉnh dùng lại bản đồ đã tính. Đây là bản hậu xử lý nhẹ riêng cho trình duyệt. Chuỗi OpenCV gốc vẫn ở cpp/.
- Có thể phục vụ thư mục build/lamdep qua HTTPS cho trình duyệt di động có WebAssembly SIMD. Chưa đo hiệu năng trên điện thoại. Khi phục vụ qua web, máy khách phải tải runtime và mô hình từ máy chủ.

## Đóng gói từ mã nguồn

Cần Node.js và npm, Python 3.10+, curl. Chạy từ thư mục gốc của kho.

```sh
npm ci --ignore-scripts
python build.py
```

Bản dựng tải hai trọng số v1.0.0, kiểm SHA-256 theo models/SHA256SUMS, sao chép runtime nội bộ và tạo build/lamdep.zip. Nạp thư mục build/lamdep, không nạp trực tiếp extension/. Để biên dịch lại clean.wasm sau khi sửa clean.cpp, chạy python -m pip install ziglang==0.13.0 rồi sh compile.sh trước khi đóng gói.

## Kiểm thử

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py --web
python tests/browser.py
```

Chế độ --web dùng máy chủ loopback với chính sách CSP của tiện ích. Lệnh cuối cần Chromium đầy đủ hỗ trợ nạp extension. Có thể đặt CHROME trỏ tới tệp thực thi. Kiểm thử chạy hai ảnh samples/ với cả hai mô hình, kiểm tra tăng sáng trung bình, tải PNG và so khớp điểm ảnh khi hai thanh bằng 0. Đây là kiểm thử chức năng, chưa đánh giá độ chính xác OCR.

## Ghi công

[illum-deshadow by Nguyen Chi Cong](https://github.com/nccong85/illum-deshadow) · [Trọng số gốc CC BY-SA 4.0](models/LICENSE) · [Mã nguồn Apache-2.0](LICENSE). LiteRT.js 2.6.0 (Apache-2.0, điều chỉnh đường dẫn import nội bộ), ONNX Runtime Web 1.22.0 (MIT). Xem thêm [model card](MODEL_CARD.md).
