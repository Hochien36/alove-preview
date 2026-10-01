# ALOVE — Website demo đặt vé phim & concert

Website HTML/CSS/JavaScript responsive, không cần bước build.

## Chạy tại máy

Yêu cầu Node.js. Trong thư mục `alove`, chạy:

```sh
node serve.cjs
```

Mở http://127.0.0.1:4173. Cần phục vụ qua HTTP localhost hoặc HTTPS để Web Crypto hoạt động.

## Chức năng

- Trang khám phá, poster, phim/concert và chi tiết sự kiện.
- Tìm theo tiêu đề/nghệ sĩ; lọc loại sự kiện, thể loại, địa điểm và thời gian.
- Trailer YouTube, chọn ngày/giờ, khu vực concert Standard/VIP và ghế.
- Tài khoản demo: đăng ký, đăng nhập, đăng xuất, sửa tên. Mật khẩu được dẫn xuất bằng PBKDF2 SHA-256, salt ngẫu nhiên, 100.000 vòng.
- Giữ ghế 5 phút, tối đa 6 ghế; giải phóng khi hết hạn hoặc đóng luồng đặt vé. Đổi lịch/khu vực giải phóng lựa chọn cũ.
- Mã ALOVE10 giảm 10% tối đa 50.000đ cho đơn từ 100.000đ.
- Thanh toán mô phỏng thành công/thất bại, vé QR quét được, lịch sử giao dịch.
- WebMCP tìm sự kiện khi trình duyệt hỗ trợ.

## Giới hạn demo

Toàn bộ tài khoản, ghế và đơn lưu trong localStorage của trình duyệt; phiên đăng nhập lưu trong sessionStorage. Web Locks phối hợp đặt ghế giữa các tab cùng trình duyệt khi được hỗ trợ. Đây không phải xác thực máy chủ; người dùng có thể sửa dữ liệu lưu trên thiết bị. Các trình duyệt/thiết bị khác nhau không dùng chung tồn kho ghế. Không dùng dữ liệu đăng nhập thật. QR chứa `ALOVE-DEMO:<mã vé>` và không có giá trị vào cửa.

Thanh toán không thu tiền, không gọi cổng thanh toán. Lịch diễn, giá vé, rạp và concert là dữ liệu giả lập; một số ghế được đánh dấu đã bán để minh họa. Chưa có backend, quản trị, hoàn/hủy vé, OTP/Google/Apple, thông báo, yêu thích, combo, túi mù, sticker hoặc soát vé thật.

Để triển khai thực tế cần backend, cơ sở dữ liệu, xác thực máy chủ, transaction/ràng buộc ghế, xác nhận thanh toán qua webhook và quản lý vé/soát vé. Không dùng localStorage làm nguồn dữ liệu thật.

## Tài nguyên

- Poster: [Dune: Part Two](https://www.themoviedb.org/movie/693134-dune-part-two), [Interstellar](https://www.themoviedb.org/movie/157336-interstellar), [Spider-Man: Across the Spider-Verse](https://www.themoviedb.org/movie/569094-spider-man-across-the-spider-verse), lưu trên TMDB. Các hình thuộc chủ sở hữu tương ứng; cần rà soát quyền sử dụng trước khi khai thác thương mại.
- QR: qrcode-generator 1.4.4, MIT license (thông báo bản quyền trong dist/qrcode.js).
- Font: Be Vietnam Pro, Google Fonts. Website vẫn có font hệ thống khi không tải được.

## Cấu trúc

- `dist/index.html`: trang và khung giao diện.
- `dist/style.css`: giao diện và responsive.
- `dist/app.js`: dữ liệu demo và các luồng chức năng.
- `dist/qrcode.js`: thư viện QR.
- `serve.cjs`: máy chủ phát triển tại localhost.
- `.openai/hosting.json`: cấu hình Sites cho thư mục tĩnh `dist`.
