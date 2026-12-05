# Tự động xác nhận chuyển khoản — chuẩn bị tích hợp

Ngày đối chiếu tài liệu: 05/12/2026. Adapter SePay đã có mã nguồn và kiểm thử; **chưa kết nối tài khoản ngân hàng, chưa nhận tiền thật và chưa bật trên database sử dụng**. Mặc định `PAYMENT_PROVIDER=manual_bank_transfer` tiếp tục đối soát thủ công. Không đăng ký tài khoản/gói, không gọi dịch vụ bên ngoài khi chạy test.

## Điều kiện trước khi bật

1. Chủ tài khoản tự liên kết ngân hàng với dịch vụ có hỗ trợ phương thức nhận giao dịch của tài khoản đó. Tài khoản Techcombank hiện tại không xuất hiện trong bảng kết nối API chính thức được đối chiếu; cần xác nhận trực tiếp khả năng kết nối, phương thức và phí. Có trang API Techcombank không đồng nghĩa tài khoản hiện tại được hỗ trợ miễn phí. Không tự đổi tài khoản nhận tiền hoặc ảnh QR.
2. Xác nhận chi phí và giới hạn: bảng giá SePay hiện ghi Free 50 giao dịch/tháng, **cho vượt và tính phí sau vượt**; không mặc định miễn phí mãi, không bật nếu chưa kiểm soát được phát sinh phí theo yêu cầu chủ dự án.
3. Server cần URL HTTPS công khai mà dịch vụ truy cập được. `127.0.0.1`, IP LAN và website chỉ hosting thư mục `dist` không đủ. Chưa cấu hình hosting, tunnel, proxy, chứng chỉ hay mở router. Chỉ triển khai online khi được yêu cầu và đã rõ chi phí.
4. Nhập dữ liệu kinh doanh đã xác nhận; không chuyển tiền thật cho lịch/quà thử nghiệm. Cần thử một giao dịch thật có kiểm soát sau khi người vận hành tự hoàn tất kết nối. Bộ test hiện chỉ gửi payload fixture vào server riêng.

## Cấu hình sau khi đủ điều kiện

Chạy tại thư mục dự án: `.\alove.cmd webhook-key`. Lệnh chỉ tạo file bí mật `data/sepay-webhook.key`, không ghi đè khóa cũ, không đổi cấu hình hoặc tạo tài khoản. File nằm trong thư mục được git ignore. Không gửi khóa vào chat; bảo vệ quyền đọc file trên máy và bản sao lưu.

Chép giá trị file vào `.env` cục bộ và trường xác thực API Key khi tạo webhook của dịch vụ. Đây là **khóa xác thực webhook tự chọn**, không phải mật khẩu/OTP ngân hàng hoặc token User API. Không đưa khóa vào frontend, URL hoặc git.

```dotenv
PAYMENT_PROVIDER=sepay
PUBLIC_ORIGIN=https://TEN-MIEN-DA-CAU-HINH
COOKIE_SECURE=true
SEPAY_WEBHOOK_API_KEY=KHOA-THAT-TU-FILE-CUC-BO
SEPAY_ACCOUNT_NUMBER=SO-TAI-KHOAN-DA-LIEN-KET
SEPAY_BANK_GATEWAY=TEN-GATEWAY-CHINH-XAC-TRONG-GIAO-DICH
```

Giá trị trên là placeholder, không dùng nguyên văn. Tài khoản nhận phải khớp cấu hình ngân hàng và snapshot của đơn. Sau khi sửa biến môi trường phải khởi động lại server. Thiếu khóa 32–256 ký tự, thiếu tài khoản/gateway hoặc URL không HTTPS sẽ không cho khởi động chế độ tự động. Cờ HTTP loopback trong mã nguồn chỉ dành cho test qua options, không có biến môi trường để bật cho vận hành.

Trên dịch vụ cấu hình webhook:

- URL: `https://TEN-MIEN-DA-CAU-HINH/api/webhooks/sepay`.
- Phương thức POST, định dạng `application/json`, sự kiện tiền vào.
- Xác thực API Key, gửi `Authorization: Apikey <khóa webhook>` đúng khóa trong `.env`. Adapter này chưa hỗ trợ HMAC/OAuth; không chọn “không xác thực”. HTTPS là bắt buộc khi vận hành.
- Mã thanh toán giữ nguyên `ALV` + 16 ký tự hex, như QR của từng đơn. Adapter đọc mã đầy đủ từ nội dung gốc `content`, không đoán theo số tiền, không lấy `description` hoặc trường `code` thay bằng chứng nội dung.
- HTTP 201 + `success:true` là đã tiếp nhận, kể cả giao dịch được ghi vào hàng cần đối soát. ID mock `0` không được chấp nhận để phát vé. Sandbox của nhà cung cấp chưa được kết nối/kiểm thử; không gửi thử vào database sử dụng.

## Luồng vận hành

Đúng tài khoản/ngân hàng, tiền vào, đúng duy nhất mã đơn, đủ đúng số tiền và ghế/đồ ăn/voucher còn giữ hợp lệ → server xác nhận khoản thu, bán ghế, phát vé/phiếu nhận đồ và cấp lượt AloVé trong cùng transaction. Khách không phải bấm “Tôi đã chuyển khoản”; trang cập nhật mỗi 4 giây và hiện vé tự động. Nút kiểm tra trạng thái chỉ đọc API, không làm đơn thành công.

Webhook đã xác thực được miễn kiểm tra Origin/CSRF dành cho trình duyệt; mọi API khách/quản trị khác giữ nguyên kiểm tra. Khóa không bao giờ trả về `/api/config`, frontend hay nhật ký. Không lưu payload thô; lưu dữ liệu giao dịch cần đối soát và hash để kiểm tra replay.

Gửi lặp cùng ID/nội dung hoặc cùng tham chiếu ngân hàng không phát thêm vé/lượt/quà. ID/tham chiếu trùng với dữ liệu khác bị từ chối. Sự kiện và xác nhận thanh toán cùng transaction: lỗi ghi sự kiện phải rollback cả vé/kho/lượt, dịch vụ có thể retry.

Tiền thiếu/thừa, tiền đến sau hết hạn, ghế đã thuộc đơn khác, ưu đãi không còn hợp lệ, chuyển thêm lần nữa vào đơn đã thu, hoặc không tìm được duy nhất mã đơn → **không tự phát vé**. Các ngoại lệ này cần người vận hành xử lý. Không cộng dồn các lần chuyển thiếu, không tự hoàn tiền và không ghi đè khoản thu trước. Tiền ra hoặc sai tài khoản/gateway được bỏ qua, vẫn có bản ghi để tra cứu.

Quản trị → **Giao dịch ngân hàng tự động**: xem đã xác nhận/chưa khớp/cần đối soát/bỏ qua/lặp, số tiền, tham chiếu, nội dung, ghi chú và mở đơn liên quan. Giao dịch chưa khớp mã hoặc bổ sung chỉ nằm trong sổ webhook, chưa cộng vào khoản thu của đơn; cần đối chiếu sổ này cùng thống kê khoản thu, không xem thống kê đơn là toàn bộ số dư ngân hàng.

Tài khoản nội bộ “Hệ thống thanh toán tự động” chỉ được tạo trong transaction nhận khoản thu hợp lệ đầu tiên; bị khóa đăng nhập, không có mật khẩu công khai, không cho bật/sửa bằng giao diện quản trị. Nó ghi rõ nguồn phát vé/cấp lượt tự động thay vì gán cho một quản trị viên con người.

## Kiểm tra và quay về thủ công

`node --test tests/bank-webhook.test.cjs` kiểm tra xác thực, giao dịch lặp/đồng thời, khoản thu sai/đến muộn, mã mơ hồ, khóa ghế và rollback. `node tests/browser.cjs` có một server fixture tự động riêng ở cổng 4188; không liên hệ SePay hay chuyển tiền thật.

Nếu cần tạm tắt: đặt `PAYMENT_PROVIDER=manual_bank_transfer`, khởi động lại server và tạm dừng webhook ở dịch vụ để tránh retry. Không xóa lịch sử `bank_events`. Sao lưu/khôi phục dùng công cụ chung; bảo vệ `.env` và file khóa riêng. Chưa có job đối chiếu lại API ngân hàng nếu nhà cung cấp bỏ sót webhook, chưa kiểm tra giao dịch thật, gián đoạn mạng ngoài hoặc HTTPS công khai.

Nguồn chính thức: [payload/tích hợp](https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook), [xác thực](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc), [ngân hàng hỗ trợ](https://developer.sepay.vn/vi/sepay-webhooks/tai-khoan-ngan-hang), [bảng giá](https://sepay.vn/bang-gia.html).
