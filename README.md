# Alove — website phim/concert có backend

Bản thử online đã triển khai: **https://alove-preview.onrender.com** — Render Free + Neon Free (PostgreSQL 18), Singapore. Đăng nhập bằng tài khoản đã có ở snapshot chuyển dữ liệu. Dữ liệu phát sinh trên web online lưu ở Neon; bản SQLite localhost là bản riêng, không tự đồng bộ. Render Free có thể ngủ/cold start; đây là bản thử nghiệm, chưa phải hạ tầng bảo đảm uptime để kinh doanh thật.

Đã chuyển từ demo lưu trên trình duyệt sang API Node.js + SQLite, giữ giao diện cũ. Có tài khoản/phân quyền, giữ ghế, chuyển khoản đối soát thủ công, vé QR, soát vé, quản trị, hoàn thủ công và Blind Box bằng lượt được cấp miễn phí.

Bản SQLite cục bộ không cần npm hoặc dịch vụ trả phí để chạy. Cần Node.js 24 trở lên. Bản thử online dùng PostgreSQL cần `npm ci` để cài thư viện miễn phí `pg`; xem DEPLOY-FREE.md để dùng Render Free + Neon Free, giữ dữ liệu ngoài ổ tạm của Render.

Đã bổ sung chọn bắp/nước khi đặt vé, hóa đơn và mã nhận đồ một lần; xác minh U22 bằng hồ sơ riêng tư, quản trị duyệt và tự hết hiệu lực khi đủ 22 tuổi. Xem quy trình và giới hạn trong OPERATIONS.md. Database cũ chạy thêm ` .\alove.cmd seed-food` để thêm danh mục thử nghiệm mà không ghi đè giá/tồn kho đã sửa.

Nếu PowerShell báo không nhận lệnh `node`, trên máy hiện tại dùng launcher tìm Node có sẵn:

```powershell
.\alove.cmd admin hochien230905@gmail.com
# Chạy website: .\alove.cmd start
```

Launcher chạy tại thư mục dự án, đọc `.env` và không cần sửa PATH/cài thêm phần mềm. Nó thử runtime Node có sẵn của Codex, rồi Node trong PATH; nếu cả hai không có sẽ báo lỗi rõ ràng.

## Bắt đầu

Chạy trong thư mục dự án:

```powershell
node --env-file-if-exists=.env scripts/manage.cjs migrate
node --env-file-if-exists=.env scripts/manage.cjs seed
node --env-file-if-exists=.env scripts/manage.cjs admin
node serve.cjs
```

Mở http://127.0.0.1:4173. Admin hỏi email và mật khẩu do người vận hành tự đặt; không có mật khẩu mặc định. Cấu hình tùy chọn từ .env.example, không ghi đè .env đã có.

- [Hướng dẫn đầy đủ: cấu hình, quản trị, nhiều thiết bị, sao lưu/khôi phục](OPERATIONS.md)
- [Kết quả kiểm tra thực tế và các giới hạn bàn giao](VALIDATION.md)
- [AloVé: nhận lượt, sticker, voucher và xử lý hoàn](LOYALTY.md)
- [Thanh toán tự động: adapter webhook, điều kiện kết nối và chi phí cần kiểm tra](AUTOMATIC-PAYMENTS.md)
- [Triển khai thử trên Render Free + Neon Free, nhập dữ liệu và sao lưu](DEPLOY-FREE.md)
- [Tài liệu demo gốc và nguồn tài nguyên](legacy/README-demo.md)

Seed chỉ cung cấp lịch/quà thử nghiệm được ghi rõ. Không chuyển tiền thật cho lịch thử nghiệm. Thanh toán/hoàn là người vận hành kiểm tra và chuyển khoản thủ công; nút khách báo chuyển khoản không tự phát vé. Database lưu ở data/alove.sqlite. Nhiều thiết bị phải cùng kết nối một server; mỗi máy chạy localhost riêng sẽ có dữ liệu riêng.

Bản đầy đủ cần Node đang chạy; chỉ đưa dist lên hosting tĩnh sẽ không có backend. Bản online Free đã được triển khai như ghi ở đầu tài liệu; bản localhost cũ vẫn dùng database riêng.

Khôi phục mật khẩu: nút **Quên mật khẩu?** ở đăng nhập, yêu cầu được quản trị xác minh và cấp liên kết dùng một lần trong 30 phút. Chưa gửi email tự động. Xem quy trình và khôi phục quản trị khẩn cấp trong OPERATIONS.md.

## Các luồng sử dụng chính

| Vai trò | Luồng | Kết quả và nhánh xử lý |
|---|---|---|
| Khách | Tìm phim hoặc concert, lọc địa điểm và thời gian, xem chi tiết | Phim sắp chiếu chỉ xem thông tin. Concert tham khảo dẫn tới nguồn công bố. Sự kiện mở bán cho chọn suất. |
| Khách | Chọn suất, ghế hoặc khu đứng, tạo đơn | Máy chủ tính giá và giữ chỗ có hạn. Suất phim có thể có bắp nước và ưu đãi U22. Khi hết hạn, chỗ được trả về kho. |
| Khách và quản trị | Đối soát giao dịch theo mã đơn | Khoản đủ tiền và đúng hạn phát vé QR. Khoản trễ hoặc sai tiền cần đối soát riêng. Trên lịch thử nghiệm, quản trị có thể phát vé QR thử với 0đ thực nhận. |
| Nhân viên được phân công hoặc quản trị | Soát QR trên đúng suất | Vé hợp lệ được đánh dấu đã dùng. Vé sai suất, đã dùng hoặc đã hủy bị từ chối. |
| Khách và quản trị | Yêu cầu, xem xét và ghi nhận hoàn tiền | Điều kiện dựa trên khoản thực nhận và trạng thái sử dụng. Vé chưa dùng tạm khóa trong lúc chờ. Khi hoàn được ghi nhận, vé bị hủy. |

## Kiểm thử lịch tuần, concert và ưu đãi

Chạy ` .\alove.cmd dev ` rồi mở **http://127.0.0.1:4174**. Chế độ này tự tạo database riêng `data/alove-development.sqlite`, seed phim thật theo nguồn Galaxy và lịch trải nghiệm hai tuần, không đọc `.env.cloud.local` hay đổi dữ liệu online. Đăng ký tài khoản thử → lọc phim → chọn ngày/suất → chọn vé → tạo đơn → **Giả lập thanh toán thành công** → vào Ưu đãi & AloVé để mở túi và dùng voucher. Không chuyển tiền thật. Cổng 4174 chỉ nghe loopback.

Để bổ sung phim mẫu và lịch bảy ngày cho database đang vận hành: ` .\alove.cmd seed-experience `. Lệnh hiện bổ sung danh mục phim thật cho Hà Nội/Ninh Bình và lịch trải nghiệm; ngừng hiển thị ba phim hư cấu cũ nhưng giữ nguyên đơn/vé đã có.

Bản online không có trình giả lập thanh toán dành cho khách. Quản trị có thể dùng **Đối soát thử và phát vé QR** cho đơn giữ chỗ trên lịch thử nghiệm, chưa báo chuyển khoản, không dùng voucher và không mua kèm bắp nước. Vé thử ghi nhận 0đ thực nhận, không tính doanh thu hoặc lượt AloVé. Bản development có trình giả lập riêng để kiểm tra luồng thanh toán và quyền lợi trên dữ liệu cục bộ.

## Thử AloVé và thông báo khách hàng

Admin vào **Thử AloVé → Nhận 5 lượt thử → Mở túi thử**. Lượt, kết quả, thử nhận quà và tính voucher được lưu riêng, không trừ tồn quà thật hoặc tạo voucher/quà có thể dùng. Mục **Kiểm tra chức năng** mở hồ sơ, trang soát vé, website khách và hướng dẫn kiểm thử thanh toán ở môi trường development. Tài khoản admin không tự có lượt mở thật.

Vào **Thông báo khách hàng → Soạn thông báo → Lưu bản nháp → Xem lại / Gửi**, chọn xác nhận đối tượng rồi bấm **Gửi cho tất cả khách hàng**. Khách thấy biểu tượng chuông góc phải, số chưa đọc và hộp thông báo; tự kiểm tra khoảng 30 giây khi web đang hiển thị, hoặc cập nhật khi mở chuông/đăng nhập lại. Chỉ là thông báo trong web, không phải push hệ điều hành hay email. Không có nội dung nào được tự gửi khi triển khai.

Danh mục Hà Nội & Ninh Bình: mỗi nơi **8 phim thật** đã đối chiếu Galaxy Cinema ngày 06/12/2026, có liên kết nguồn từng phim. Giao diện dùng minh họa chữ tự thiết kế khi chưa xác minh quyền sử dụng poster và trailer. Chạy ` .\alove.cmd seed-real-cities ` để bổ sung; chạy lại không ghi đè thông tin/giá/tồn đã sửa. Lịch và giá do Alove tạo vẫn gắn cờ thử nghiệm, không đại diện lịch/giá chính thức của Galaxy/Lotte/CGV.
