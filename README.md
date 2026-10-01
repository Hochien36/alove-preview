# Alove — Website demo đặt vé phim & concert

Website HTML/CSS/JavaScript responsive, không cần bước build.

## Chạy tại máy

Yêu cầu Node.js. Trong thư mục `alove`, chạy:

```sh
node serve.cjs
```

Mở http://127.0.0.1:4173. Cần phục vụ qua HTTP localhost hoặc HTTPS để Web Crypto hoạt động.

## Chức năng

- Bố cục tham khảo trang chủ Beta Cinemas: thanh tài khoản, logo/địa điểm/menu, banner ngang, tab gạch chân, lưới bốn cột và footer ba cột. Giữ nền charcoal và điểm nhấn lime của Alove; logo không dấu chấm.
- 11 phim và 10 concert từ tài liệu nhóm; poster và trailer tìm từ trang rạp. Trạng thái, thời lượng, định dạng, độ tuổi, ngày và tên được giữ theo tài liệu, kể cả khi trang ngoài có thông tin khác.
- Bảng giá 12 danh mục cùng giá Blind Box, ưu đãi và mô tả sticker/merchandise từ file.
- Tìm theo tiêu đề/nghệ sĩ; lọc loại sự kiện, thể loại, địa điểm và thời gian.
- Trailer YouTube nhúng từ nguồn rạp, có liên kết mở YouTube khi không phát được. Chọn lịch demo, rạp demo, hạng phim Standard/VIP/U22 hoặc concert GA/VIP/VVIP, ghế A–F và cột 1–20.
- Tài khoản demo: đăng ký, đăng nhập, đăng xuất, sửa tên. Mật khẩu được dẫn xuất bằng PBKDF2 SHA-256, salt ngẫu nhiên, 100.000 vòng.
- Giữ ghế 5 phút, tối đa 6 ghế; giải phóng khi hết hạn hoặc đóng luồng đặt vé. Đổi lịch/khu vực giải phóng lựa chọn cũ.
- Mã ALOVE10 giảm 10% tối đa 50.000đ cho đơn từ 100.000đ.
- Thanh toán mô phỏng thành công/thất bại, vé QR quét được, lịch sử giao dịch.
- WebMCP tìm sự kiện khi trình duyệt hỗ trợ.

## Giới hạn demo

Toàn bộ tài khoản, ghế và đơn lưu trong localStorage của trình duyệt; phiên đăng nhập lưu trong sessionStorage. Web Locks phối hợp đặt ghế giữa các tab cùng trình duyệt khi được hỗ trợ. Đây không phải xác thực máy chủ; người dùng có thể sửa dữ liệu lưu trên thiết bị. Các trình duyệt/thiết bị khác nhau không dùng chung tồn kho ghế. Không dùng dữ liệu đăng nhập thật. QR chứa `ALOVE-DEMO:<mã vé>` và không có giá trị vào cửa.

Thanh toán không thu tiền, không gọi cổng thanh toán. Lịch concert, khởi chiếu và khoảng giá lấy từ tài liệu; chưa có rạp/địa chỉ/suất chiếu hoặc giá theo từng sự kiện. Luồng đặt vé ghi rõ các trường mô phỏng, dùng giá thấp nhất của khoảng tương ứng: phim 65.000/90.000/45.000đ và concert 500.000/2.000.000/5.000.000đ. Một số ghế được đánh dấu đã bán để minh họa. HSSV cần xác minh khi triển khai thật; U22 và Standard dùng cùng kho ghế. Concert chỉ có tháng hoặc đã hết vé/kết thúc không cho đặt. Các phim sắp chiếu hiện chưa mở lịch demo.

Mã ALOVE10 là mã demo của bản trước, không nằm trong file. Bảng giá combo và Blind Box là nội dung tham khảo, không phải chức năng mở túi hoặc đổi quà: tài liệu chưa quy định cách nhận lượt, xác suất, thời hạn, mã voucher, hoặc tệp PNG/GIF. Chưa có backend, quản trị, hoàn/hủy vé, OTP/Google/Apple, thông báo, yêu thích, mua combo, mở túi mù, tải sticker hay soát vé thật. Đơn demo của bản trước vẫn đọc được nhờ dữ liệu sự kiện cũ được giữ riêng, không xuất hiện trong danh sách mới.

Để triển khai thực tế cần backend, cơ sở dữ liệu, xác thực máy chủ, transaction/ràng buộc ghế, xác nhận thanh toán qua webhook và quản lý vé/soát vé. Không dùng localStorage làm nguồn dữ liệu thật.

## Tài nguyên

- Nguồn bố cục: https://betacinemas.vn/home.htm . Nguồn tìm poster/trailer: Beta Cinemas, Galaxy Cinema và CGV. Không lấy logo hoặc thông tin liên hệ kinh doanh của rạp cho Alove. Nội dung ảnh/trailer thuộc chủ sở hữu tương ứng.
- Banner Trại Buôn Người và Quỷ Dắt Tay: https://www.galaxycine.vn/ . Nghỉ Hè Sợ Nghỉ Hưu: https://www.cgv.vn/default/nghi-he-so-nghi-huu.html . Quỷ Dắt Tay: https://www.galaxycine.vn/dat-ve/hold-to-death-hand-in-hand/ .
- QR: qrcode-generator 1.4.4, MIT license (thông báo bản quyền trong dist/qrcode.js).
- Font: Be Vietnam Pro, Google Fonts. Website vẫn có font hệ thống khi không tải được.

## Cấu trúc

- `dist/index.html`: trang và khung giao diện.
- `dist/style.css`: giao diện và responsive.
- `dist/cinema.css`: bố cục rạp phim và giữ bảng màu hiện có.
- `dist/catalog.js`: danh sách sự kiện và bảng giá từ tài liệu nhóm.
- `dist/app.js`: dữ liệu demo và các luồng chức năng.
- `dist/qrcode.js`: thư viện QR.
- `serve.cjs`: máy chủ phát triển tại localhost.
- `.openai/hosting.json`: cấu hình Sites cho thư mục tĩnh `dist`.

Concert posters use public Ticketbox, organizer, and press image URLs. Sources and edition notes are stored in VERIFIED_CONCERT_ASSETS and shown in event details; older or other-location posters are explicitly labeled as reference images. Event names, dates, prices and lineups remain from the group document.
