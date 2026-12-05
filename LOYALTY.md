# AloVé — mua vé, nhận bất ngờ

## Đang hoạt động

- Mỗi đơn vé có tiền phải trả lớn hơn 0, được quản trị xác nhận đúng tiền và phát vé thành công: `min(5, 1 + floor(tiền vé sau giảm giá / 200000))` lượt.
- Ví dụ 130.000đ → 1 lượt; 500.000đ → 3 lượt; 2.000.000đ → tối đa 5 lượt. Không tính khoản thu trễ/sai tiền đang đối soát.
- Lần soát vé thành công đầu tiên của mỗi tài khoản: thêm 1 lượt, không phải mỗi vé/đơn/suất. Khách nhận thưởng, không phải nhân viên quét.
- Không cấp lượt khi đăng ký; không bán lượt bằng tiền; không cần dịch vụ ngoài. Quản trị vẫn cấp lượt có lý do cho chương trình đặc biệt/sinh nhật sau khi tự xác minh.
- Admin cấu hình ngưỡng/lượt trong **Quản trị → Cấu hình → Blind Box**. Thay đổi chỉ áp dụng lần cấp sau; ledger cũ giữ nguyên.
- Mỗi lần xác nhận đơn, soát vé, mở túi, nhận quà đủ bộ đều có ràng buộc chống lặp ở database và transaction. Random dùng `crypto.randomInt` ở server. Frontend chỉ hiển thị hiệu ứng.

## Phần thưởng ban đầu

| Nhóm | Nội dung | Tồn ban đầu | Trọng số |
|---|---|---:|---:|
| 6 sticker | Alo Chill, Bắp, Nhạc, Tim, Sao, Vé; tải PNG 640×640 | 10.000 mỗi mẫu | Tổng 55 |
| Voucher 10% | Tối đa 20.000đ, đơn từ 150.000đ, hạn 30 ngày | 200 | 25 |
| Voucher 20% | Tối đa 40.000đ, đơn từ 200.000đ, hạn 30 ngày | 50 | 7 |
| Combo bỏng nước | Chưa bật; cần combo/điều kiện/tồn kho thật | 0 | 12, chưa tham gia |
| Voucher vé phim | Chưa bật; cần ngân sách/tồn kho được xác nhận | 0 | 1, chưa tham gia |

Tỷ lệ thực tế = trọng số / tổng trọng số các quà **đang bật và còn hàng**. Với riêng danh mục ban đầu, tổng trọng số đang chạy là 87: sticker khoảng 63,22%, voucher 10% khoảng 28,74%, voucher 20% khoảng 8,05%. Chưa chạy phân bố 55/25/12/7/1 vì combo và vé miễn phí chưa được người vận hành bảo đảm. Trang AloVé luôn hiển thị tỷ lệ hiện hành theo từng quà, kể cả khách chưa đăng nhập; không công bố quà chưa bật như có thể trúng.

Kho hết quà thì không trừ lượt. Quà đã phát lưu snapshot tên, loại, điều kiện, ảnh, cờ thử nghiệm và hạn tại lúc mở; sửa danh mục không đổi ngược quyền lợi đã nhận. Loại/mã sticker của quà đã phát không được đổi tại chỗ. Mẫu quà demo cũ được ngừng tham gia quay mới nhưng vẫn giữ lịch sử, không xóa.

## Bộ sưu tập

6 mẫu sticker khác nhau hợp lệ → nhận một voucher giảm cố định 20.000đ cho đơn từ 200.000đ, hạn 30 ngày. Một phần thưởng cho mỗi tài khoản và phiên bản bộ sưu tập `alove-six-v1`. Sticker trùng không tăng tiến độ. Nút nhận quà đủ bộ chỉ hiện khi đủ; gọi API lặp trả cùng voucher, không tạo thêm.

Nếu bộ được tạo từ lượt thử nghiệm hoặc có ít nhất một sticker thử nghiệm, voucher đủ bộ cũng là thử nghiệm. Server lưu các sticker nguồn để xử lý khi đơn nguồn được hoàn. Ảnh sticker SVG trong dự án là tài nguyên vector cục bộ; trình duyệt xuất PNG để tải, không gọi dịch vụ tạo ảnh.

## Voucher và lần đặt tiếp theo

Khách bấm **Dùng cho đơn tiếp theo** từ kho voucher; mã được điền vào bước chọn ghế. Cũng có thể sao chép và dán mã. Chỉ dùng một mã mỗi đơn, không cộng dồn với `ALOVE10`; giá U22 vẫn cần điều kiện xác minh riêng.

Server kiểm tra chủ sở hữu, hạn, loại sự kiện, đơn tối thiểu và nguồn quyền lợi trước khi tính giảm. Khi giữ ghế, voucher cũng được giữ cho đúng một đơn. Hủy, hết hạn, đối soát thất bại sẽ giải phóng voucher chưa tiêu thụ; nguồn bị khóa/hết hạn vẫn khiến mã chưa thể dùng. Xác nhận thanh toán kiểm tra lại voucher, rồi dùng mã và phát vé trong cùng transaction. Không thể dùng một mã cho hai đơn.

Voucher đã sử dụng không tự trả lại khi hoàn đơn sử dụng nó; không tự thay đổi giá hoặc truy thu những đơn khác. Nếu sau này quản trị chủ động bật quà vé phim miễn phí, đơn được voucher bù toàn bộ sẽ phát vé trong transaction như một đơn 0đ; không tạo receipt ngân hàng giả, không cấp lượt mua vé cho đơn 0đ. Quà này mặc định vẫn đang tắt.

## Thử nghiệm và dữ liệu thật

Đơn thuộc lịch giả lập tự sinh **lượt thử nghiệm**; mọi quà/voucher mở từ lượt đó được ghi rõ thử nghiệm. Voucher thử nghiệm chỉ áp dụng lịch giả lập. Quản trị cấp tay mặc định cũng là thử nghiệm; chỉ bỏ chọn cờ khi chủ động cấp cho chương trình thật. Thẻ tài khoản hiển thị riêng lượt thật và thử nghiệm.

Lịch hiện tại vẫn là dữ liệu giả lập. Để kiểm tra luồng, quản trị xác nhận receipt thử nghiệm trong hệ thống; không chuyển tiền thật cho các lịch này. Website không đọc giao dịch ngân hàng hoặc giả vờ có tiền thực nhận.

## Hủy/hoàn và chống lạm dụng

- Yêu cầu hoàn đơn nguồn: tạm khóa lượt/quà/voucher liên quan, kể cả voucher đủ bộ phụ thuộc sticker nguồn. Nếu từ chối hoàn, quyền lợi chưa bị thu hồi trở lại khả dụng nếu còn hạn.
- Hoàn xong: thu hồi lượt chưa dùng và vô hiệu hóa quà/voucher chưa dùng của đơn nguồn. Không trừ lượt từ những đơn khác. File sticker đã tải trên thiết bị không thể thu hồi, nhưng mẫu đó không còn tính cho bộ sưu tập nếu quyền lợi nguồn bị thu hồi.
- Nếu voucher đã giảm tiền ở đơn khác hoặc quà vật lý đã bàn giao: form quản trị hiện cảnh báo, bắt buộc ghi chú đối soát quyền lợi đã dùng. Không tự khấu trừ vào số tiền hoàn và không sửa đơn đã thanh toán khác. Quyết định và tác động được lưu trong `loyalty_refund_reviews` và audit.
- Khi đơn áp mã đang chờ thanh toán mà quyền lợi nguồn bị khóa/thu hồi, khoản chuyển đến cần đối soát; không phát vé bằng mã đã không còn đủ điều kiện.
- Không tự hoàn tồn quà khi thu hồi hoặc hết hạn; người vận hành kiểm tra quà có thể tái cấp và điều chỉnh tồn có nhật ký.

## Quản trị và bảo trì

Quản lý quà, tồn, trọng số, loại và điều kiện ở danh mục **Quà & tồn kho**. Sticker cần đường dẫn `/assets/…` và mã thuộc 6 mẫu; voucher cần điều kiện JSON được backend kiểm tra, ví dụ:

```json
{"percent":10,"maxDiscount":20000,"minSpend":150000,"eventKind":"any","validDays":30}
```

`eventKind`: `any`, `movie`, `concert`. Voucher đủ bộ dùng `flatDiscount`. Không bật quà vật lý/vé miễn phí chỉ để làm đẹp tỷ lệ khi chưa có khả năng cung cấp. Có các danh mục tra cứu voucher, lượt cấp, bộ đã thưởng, lịch sử mở/bàn giao và đối soát khi hoàn.

Migration `004_loyalty.sql` thêm dữ liệu và cấu trúc, giữ tài khoản/đơn/vé hiện có. Nếu có đơn đã xác nhận trước khi triển khai mà chưa được cấp lượt, chạy:

```powershell
.\alove.cmd loyalty-sync
```

Lệnh chỉ cấp những mốc mua vé/soát vé còn thiếu cho đơn paid có receipt confirmed; chạy lặp không cộng thêm. Không đoán nguồn lượt của lịch sử mở túi cũ không có liên kết nguồn.

Các bảng chính: `box_credits` (nguồn/ledger), `box_opens` (lượt nguồn và trọng số lúc mở), `user_gifts` (snapshot/hạn/thu hồi), `vouchers`, `voucher_uses`, `collection_awards`, `loyalty_refund_reviews`.
