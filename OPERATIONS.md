# Alove — hướng dẫn vận hành cục bộ

Alove giữ giao diện HTML/CSS/JavaScript cũ, bổ sung API Node.js, SQLite lưu bền vững, phiên cookie, đặt ghế, chuyển khoản đối soát thủ công, vé QR, soát vé, quản trị và Blind Box. Không cần npm, Docker, tài khoản cloud, khóa API hay dịch vụ trả phí để chạy bản này.

## Cài đặt và chạy

Yêu cầu Node.js 24 trở lên có `node:sqlite` (đã kiểm tra bằng 24.22.3). Trong PowerShell:

```powershell
cd C:\Users\ADMIN\Documents\ChatGPT\Duan\alove
Copy-Item .env.example .env
node --env-file-if-exists=.env scripts/manage.cjs migrate
node --env-file-if-exists=.env scripts/manage.cjs seed
node --env-file-if-exists=.env scripts/manage.cjs admin
node serve.cjs
```

Nếu `.env` đã có, giữ nguyên file và bỏ lệnh sao chép. `admin` hỏi email, mật khẩu mới tối thiểu 12 ký tự và nhập lại; ẩn mật khẩu khi gõ trong terminal tương tác. Không có tài khoản/mật khẩu quản trị mặc định. Có thể chạy `admin email-cua-anh@example.com` để tạo hoặc đặt lại quản trị từ máy chủ cục bộ. Nếu email đã đăng ký, lệnh này nâng quyền và thay mật khẩu, đồng thời kết thúc các phiên cũ.

Mở http://127.0.0.1:4173. Đăng nhập quản trị thì menu **QUẢN TRỊ** và **SOÁT VÉ** xuất hiện. Khách đăng ký trên giao diện; quản trị đổi vai trò tài khoản thành nhân viên rồi phân công suất được soát.

Database: `data/alove.sqlite`, ngoài thư mục public. Dừng/mở lại server vẫn giữ dữ liệu. Migration chạy tự động khi mở database; seed chỉ chạy theo lệnh, không ghi đè lần sau. Các biến môi trường xem `.env.example`; `serve.cjs` tự đọc `.env`.

## Dữ liệu khởi tạo

- Giữ danh mục 11 phim, 10 concert và 12 khung giá từ nguồn cũ; ngày nguồn không tự trở thành lịch chính thức.
- 7 phim đang chiếu có **lịch giả lập** trong 3 ngày tới: 10:00, 14:00, 19:30 mỗi ngày, phòng riêng 120 ghế. 4 phim sắp chiếu hiển thị **Chưa mở bán**, chỉ xem giới thiệu/trailer. API không công khai lịch/ghế hoặc tạo đơn mới cho phim có trạng thái bắt đầu bằng “Sắp chiếu”, kể cả lịch mẫu đã tạo từ trước; lịch và đơn cũ không bị xóa. Không chuyển tiền thật hoặc dùng vé thử nghiệm để vào sự kiện bên ngoài.
- Bổ sung/làm mới các ngày còn thiếu bằng `node --env-file-if-exists=.env scripts/manage.cjs sample-movies` hoặc `.\alove.cmd sample-movies`. Chạy lại không nhân đôi lịch, không sửa lịch/đơn cũ; chỉ bổ sung 3 ngày tính từ ngày chạy (giờ Việt Nam).
- Tất cả 10 concert/show cũng có 3 ngày × 3 suất 10:00/14:00/19:30, sân khấu giả lập riêng và 120 ghế/suất. Giá GA/Standard 500.000đ, VIP 2.000.000đ, VVIP 5.000.000đ. Lịch này độc lập với ngày/trạng thái cũ trong tài liệu (kể cả hết vé/đã kết thúc); không phải mở bán lại sự kiện thực tế. Bổ sung các ngày còn thiếu bằng `.\alove.cmd sample-concerts`.
- Chỉ sự kiện có suất tương lai đang hoạt động mới cho đặt. Sự kiện khác vẫn xem thông tin/trailer. Trước khi bán cho sự kiện thực tế, người vận hành phải nhập địa điểm, phòng, sơ đồ, lịch và giá đã xác nhận.
- AloVé tự thưởng lượt từ đơn đã xác nhận và lần soát vé đầu tiên. Có 6 sticker tải PNG, voucher 10%/20% và quà đủ bộ; quà demo cũ được lưu lịch sử nhưng ngừng quay mới. Combo/vé miễn phí chưa bật vì chưa có tồn kho/ngân sách xác nhận. Không bán lượt mở. Xem [quy tắc AloVé và xử lý hoàn](LOYALTY.md).
- Standard/VIP/VVIP theo hạng ghế; U22 dùng cùng kho ghế Standard ở suất phim có giá U22 và tài khoản đã được quản trị xác minh. Đăng ký không tự đủ điều kiện U22.
- `ALOVE10`: giảm 10%, tối đa 50.000đ, từ 100.000đ, tính ở server; giữ mã từ bản demo cũ.
- Giao diện công khai dùng minh họa Alove tự thiết kế và liên kết nguồn thông tin sự kiện. Poster, banner và trailer bên thứ ba chưa xác minh quyền sử dụng không được phân phối hoặc nhúng. Ảnh bắp nước giữ theo giấy phép và nguồn ghi trong `dist/assets/food/CREDITS.md`.

## Đặt vé và đối soát chuyển khoản

1. Khách đăng ký/đăng nhập, chọn sự kiện và suất đang mở.
2. Chọn tối đa 6 ghế mỗi đơn, nhập mã ưu đãi nếu có rồi bấm **Giữ ghế & tạo đơn**. Với concert, giới hạn 6 vé tính theo tài khoản cho mỗi suất, cộng các vé đang giữ và đã bán. Lựa chọn trên màn hình trước đó chưa giữ ghế. Server kiểm tra tồn và tính tiền trong transaction.
3. Đơn giữ ghế mặc định 300 giây. Màn hình hiện ngân hàng, chủ tài khoản, số tài khoản, số tiền, mã đơn, nội dung chuyển khoản riêng và nút sao chép.
4. Ảnh gốc giữ nguyên ở `dist/assets/bank-qr-original.png`, SHA-256 `4FEE8EAD6D2175C8FACEFA6588EA5DAFDEF86E43C6F99F76BEC1BDE013912064`. Bản cắt chỉ còn QR ở `dist/assets/bank-qr-cropped.png`; đã giải mã bằng jsQR và đối chiếu nội dung trùng bản gốc, không đoán payload hoặc vẽ lại ảnh gốc.
5. Màn thanh toán dùng QR riêng cho đơn, tạo cục bộ từ đúng BIN/tài khoản đã giải mã (Techcombank `970407`, tài khoản `19075170299011`), tiền sau giảm giá và nội dung chuyển khoản riêng. Mã QR mới sẽ khác ma trận của mã gốc vì đã thêm tiền/nội dung; tài khoản nhận giữ đúng theo cấu hình. Khách quét hoặc tải PNG 640×640, kiểm tra tên chủ tài khoản trong ứng dụng ngân hàng rồi xác nhận chuyển. Không gọi API tạo ảnh hay dịch vụ trả phí. QR ngân hàng lưu bên ngoài web không tự hết hiệu lực; đơn hết hạn trên web sẽ ẩn QR và khoản chuyển đến trễ vẫn cần đối soát.
6. **Tôi đã chuyển khoản** chỉ yêu cầu kiểm tra: không kéo dài giữ ghế, không xác nhận thanh toán, không phát vé. Sau khi khách báo chuyển, trang ẩn QR thanh toán và theo dõi đối soát mỗi 4 giây khi hộp đơn đang mở. Khoản đã chuyển trước khi ghế hết hạn vẫn có thể báo để đối chiếu. Vé tự hiện sau khi có xác nhận hợp lệ.
7. Hiện chưa có API/webhook ngân hàng; chủ dự án đã chọn hoàn thiện QR trước. Quản trị vẫn vào **Đơn hàng → Xem / đối soát**, kiểm tra giao dịch trong ngân hàng, nhập tiền thực nhận, tham chiếu và ghi chú, rồi xác nhận. Một tham chiếu ngân hàng chỉ gắn một đơn. Không tự đánh dấu trả tiền chỉ vì khách bấm nút hoặc quét QR.
8. Đúng tiền + còn hạn + mọi ghế vẫn thuộc đơn: server bán ghế và phát vé trong cùng transaction. Bấm lặp không tạo thêm vé.
9. Trễ hạn, sai tiền hoặc đơn đã hủy/từ chối: khoản thu vào **cần đối soát**, không lấy lại ghế, không phát vé. Sau khi quản trị ghi nhận khoản thực nhận, khách có thể yêu cầu hoàn; người vận hành chuyển tiền hoàn thủ công.

Ngân hàng theo yêu cầu: **Techcombank — HO HUU CHIEN — 19075170299011**, BIN **970407**, đã đọc từ mã gốc. Đổi trong `.env` trước khi có cấu hình database, hoặc **Quản trị → Cấu hình**; cần BIN 6 chữ số và số tài khoản chính xác. Cấu hình database ưu tiên hơn `.env`. Đơn mới giữ snapshot ngân hàng để thay cấu hình sau đó không đổi QR của đơn đang chờ. Khi đổi tài khoản, thay cả BIN, ảnh dự phòng tương ứng và đối chiếu lại bằng ngân hàng. Nếu thiếu cấu hình hợp lệ, web chỉ dùng ảnh dự phòng và ghi rõ chưa có tiền/nội dung thay vì tạo QR với ngân hàng suy đoán. Hệ thống không thực hiện xác minh quyền sở hữu tài khoản hoặc đọc số dư.

## Đối soát thử trên Alove Preview

1. Khách chọn suất có nhãn **Lịch thử nghiệm** và tạo đơn còn giữ ghế. Khi thử luồng này, bỏ voucher và bắp nước, gửi mã đơn cho quản trị. Khách không chuyển khoản hoặc bấm nút báo chuyển khoản.
2. Quản trị mở **Đơn hàng → Xem / đối soát → Đối soát thử và phát vé QR** trong hạn giữ ghế. Áp dụng cho cả phim và concert. Đơn đã báo chuyển khoản chuyển sang luồng đối chiếu riêng.
3. Khách xem hoặc tải vé trong **Vé của tôi**. Đơn hiển thị **Đã đối soát thử** với 0đ thực nhận, không phát sinh lượt AloVé hoặc hoàn tiền. QR dùng để kiểm tra soát vé một lần trên Alove.

## Trạng thái đơn và hoàn tiền

| Trạng thái | Ý nghĩa |
|---|---|
| `held` | Đã tạo đơn, giữ ghế có hạn |
| `awaiting_review` | Khách báo chuyển khoản, chờ đối soát |
| `expired` | Hết hạn, chưa báo chuyển khoản |
| `cancelled` | Khách hủy đơn chưa báo chuyển tiền |
| `rejected` | Quản trị từ chối yêu cầu, giải phóng ghế |
| `paid` | Đã đối soát đúng tiền, bán ghế và phát vé |
| `needs_reconciliation` | Báo/thu trễ, sai tiền hoặc không đủ điều kiện phát vé |
| `refund_requested` | Đã yêu cầu hoàn, chưa hoàn; tạm chặn soát vé |
| `refunded` | Đã ghi nhận chuyển tiền hoàn, hủy vé |

Thu hồi ghế hết hạn mỗi 5 giây và trước thao tác liên quan, không phụ thuộc tab khách. Báo chuyển tiền sau hạn vào đối soát, không giữ lại ghế đã giải phóng.

Chính sách mặc định cho đơn mới: yêu cầu trước suất ít nhất 24 giờ, hoàn 100% nếu chưa dùng vé. Quản trị cấu hình giờ/tỷ lệ; mỗi đơn giữ chính sách tại lúc đặt. Khoản thu cần đối soát cho yêu cầu hoàn toàn bộ số tiền đã ghi nhận. Vé đã soát không hoàn qua luồng này.

Khách gửi lý do và tài khoản nhận hoàn trong chi tiết đơn. Quản trị xem yêu cầu, chuyển tiền, sau đó nhập số tiền/tham chiếu/ghi chú; server lưu thời gian và người xác nhận. Chỉ bước này đánh dấu đã hoàn. Từ chối hoàn sẽ lưu ghi chú và khôi phục trạng thái trước đó. Yêu cầu đã xử lý được giữ kiểm toán; bản này chưa có nhiều đợt hoàn hoặc hoàn một phần từng vé trong một đơn.

## Vé và soát vé

- Vé nằm trong tài khoản, tải HTML có thông tin + QR để mở/in hoặc bấm in trực tiếp; không cần email để nhận.
- QR chứa `ALOVE:<token ngẫu nhiên 256 bit>`, không có email/mật khẩu/ngân hàng. Mã vé UUID cũng nhập tay được. Giữ token riêng như vé vào cửa.
- Nhân viên chỉ soát suất được phân công, quản trị soát mọi suất. Phải chọn đúng suất.
- Server kiểm tra vé/đơn/suất và cập nhật nguyên tử: quét đồng thời chỉ chấp nhận lần đầu. Phân biệt đã dùng, hủy, sai suất, không tồn tại.
- Camera dùng `getUserMedia` + `BarcodeDetector` nếu trình duyệt hỗ trợ QR; cần HTTPS/localhost, quyền và camera thực. Nếu không hỗ trợ, dùng máy quét dạng bàn phím hoặc nhập mã. Chưa kiểm tra camera vật lý trong phiên này.

## Quản trị và Blind Box

Có quản lý sự kiện, địa điểm, phòng, ghế/hạng, lịch/giá, người dùng/vai trò/U22, đơn/thanh toán/vé, yêu cầu hoàn, quà/tồn/trọng số, lượt cấp, bàn giao quà, phân công, bản lưu demo và nhật ký. Tìm kiếm/lọc trạng thái/phân trang 20 dòng. Thống kê lấy từ database, ghi rõ có thể gồm đơn thử nghiệm.

Tạo theo thứ tự **địa điểm → phòng → sơ đồ ghế → sự kiện → suất/giá**. Giá suất có khóa trùng hạng ghế, ví dụ `{"standard":65000,"vip":90000,"vvip":120000,"u22":45000}`. U22 là ưu đãi cùng kho Standard. Form tham chiếu tải tối đa 1.000 bản ghi mỗi danh mục ở bản này.

Không có API xóa cứng. Dùng **Hoạt động: Không** để ngừng bán. Lịch có đơn, ghế có đơn và phòng/địa điểm có đơn được bảo vệ cấu trúc; đơn còn giữ snapshot tên, địa điểm, lịch và chính sách. Không tự hạ quyền/vô hiệu hóa quản trị đang đăng nhập hoặc bỏ quản trị cuối cùng. Thay quyền/vô hiệu hóa sẽ kết thúc phiên người đó.

Blind Box dùng `crypto.randomInt` phía server. Tỷ lệ hiện hành = trọng số / tổng trọng số quà đang hoạt động, còn hàng; hết một quà thì tỷ lệ được tính lại và công khai. Hết toàn bộ quà không trừ lượt. Trừ lượt, trừ tồn và cấp quà trong cùng transaction. Mã yêu cầu chống mở lặp. Quà vật lý yêu cầu nhận và quản trị bàn giao, sticker tải PNG trong kho, voucher dùng khi tạo đơn tiếp theo. Lượt được thưởng theo đơn/soát vé và có thu hồi/tạm khóa khi hoàn; quy tắc đầy đủ trong [LOYALTY.md](LOYALTY.md).

## Nhiều thiết bị dùng chung

**Mỗi máy chạy localhost riêng có database riêng, không tạo dữ liệu dùng chung.** Để dùng điện thoại/máy khác:

1. Chọn một máy làm server; các thiết bị cùng mạng nội bộ.
2. Lấy IP LAN bằng `ipconfig`, ví dụ `192.168.1.20`.
3. `.env`: `HOST=0.0.0.0`, `PORT=4173`, `PUBLIC_ORIGIN=http://192.168.1.20:4173`, `COOKIE_SECURE=false`; khởi động lại.
4. Mọi thiết bị, kể cả máy server, mở đúng `http://192.168.1.20:4173` để khớp Origin/CSRF. Nếu bị Windows Firewall chặn, người vận hành cho phép cổng 4173 trong mạng riêng. Bản này không tự mở firewall/router.
5. Các thiết bị gọi cùng server và SQLite. Giữ database trên ổ cục bộ của server, không chia sẻ file SQLite qua thư mục mạng.

HTTP LAN dùng kiểm tra trong mạng tin cậy; mật khẩu chưa mã hóa trên đường truyền. Vận hành có dữ liệu nhạy cảm cần reverse proxy HTTPS cùng origin, `PUBLIC_ORIGIN=https://...` và `COOKIE_SECURE=true`. HTTP qua IP LAN thường không dùng camera. Chưa cài proxy/chứng chỉ, mở cổng internet hay đưa web online. SQLite có một writer mỗi thời điểm, phù hợp bản một máy chủ cục bộ; chưa kiểm thử tải lớn.

## Giữ dữ liệu demo cũ

Không xóa localStorage/sessionStorage cũ. Code và README demo được giữ ở `legacy/`, không nạp vào web mới. Trong trang tài khoản:

- Xuất đơn demo ra JSON, không xuất password/hashes tài khoản.
- Lưu trữ đơn demo có email trùng tài khoản đăng nhập. Backend kiểm tra cấu trúc/số lượng/email, làm sạch trường, lưu riêng `legacy_imports`. Không tạo thanh toán/tồn/vé thật từ dữ liệu trình duyệt có thể bị sửa.

Tài khoản demo không tự thành tài khoản server, khách cần đăng ký lại; hash demo không chứng minh danh tính. Dữ liệu nghiệp vụ mới chỉ lấy từ API. localStorage chỉ được đọc khi bấm xuất/lưu trữ demo.

## Sao lưu và khôi phục

Backup nhất quán bằng SQLite backup API, có thể chạy lúc server đang hoạt động:

```powershell
node --env-file-if-exists=.env scripts/manage.cjs backup
# Chỉ định file mới; không ghi đè backup đã có:
node --env-file-if-exists=.env scripts/manage.cjs backup backups/alove-manual.sqlite
```

Giữ `.env`, mã nguồn, `dist/assets/` nếu có QR mới và backup ở nơi riêng. Database/backup chứa dữ liệu cá nhân và token vé. Không chỉ chép file SQLite đang mở rồi bỏ WAL.

Khôi phục: dừng server bằng Ctrl+C, sau đó:

```powershell
$env:ALOVE_SERVER_STOPPED='yes'
node --env-file-if-exists=.env scripts/manage.cjs restore backups/alove-manual.sqlite
Remove-Item Env:ALOVE_SERVER_STOPPED
node serve.cjs
```

Công cụ kiểm tra integrity của backup, giữ database cũ/WAL/SHM bằng hậu tố `.before-restore-<thời gian>`. Cờ xác nhận do người vận hành đặt, không tự dừng tiến trình khác. Không restore lúc server còn mở. Trên máy khác kiểm tra lại đường dẫn database, QR, Origin và cookie.

## Bắp/nước và xác minh U22

**Toàn bộ danh mục quản trị:** các mục còn lại dùng thẻ thông tin, trạng thái bằng chữ và màu, tên liên quan (email/tên sự kiện/địa điểm), mã tra cứu trong phần mở rộng và hành động tại thẻ. Nút Cập nhật dữ liệu lấy lại từ API. Bộ lọc trạng thái được tính theo từng nghiệp vụ: hoạt động/ngừng, còn/hết kho, lịch sắp diễn/đã qua, tiền chưa/đã đối soát, vé chưa/đã dùng/hủy/tạm khóa, hoàn chờ/đã chuyển/từ chối, quà chờ/đã bàn giao, lượt còn/hết/thu hồi/tạm khóa, voucher còn/đang giữ/đã dùng/hết hạn, U22 chờ/duyệt/bổ sung/hết hạn/thu hồi. Phân công, nhập demo, bộ sưu tập và biên bản có nhãn đúng loại bản ghi; nhãn nhật ký không khẳng định thành công của đơn.

Các bộ lọc ngoài Đơn hàng đếm **toàn bộ kết quả khớp từ khóa trước lọc trạng thái**, không chỉ 20 bản ghi trong trang. Bảng Đơn hàng giữ cách đếm toàn database như ghi chú tại màn hình. Mỗi mục vẫn có tìm kiếm/phân trang; có thể tìm theo tên liên quan. Nút Cấp lượt nằm trong Lượt mở túi; Phân công nằm trong Phân công soát vé; Tạo nhiều ghế nằm trong Ghế & hạng vé. Thanh toán/hoàn/vé/nhận đồ có nút mở đơn gốc. Hồ sơ U22 có nút Xem hồ sơ / duyệt.

Lưu ý ngữ nghĩa: ghế “đang hoạt động” không có nghĩa còn trống ở mọi suất; quà “còn hàng” không có nghĩa khách đã nhận; lịch tương lai không tự bảo đảm được mở bán; bản lưu trữ demo không phải vé thật. Các quyền lợi/vé/phiếu đồ ăn tạm khóa vì đơn hoàn hiển thị riêng, không tự đổi trạng thái kinh doanh. Cấu hình hiển thị Đã tải / Có thay đổi chưa lưu / Đang lưu / Đã lưu thành công / Lưu chưa thành công cho từng nhóm ngân hàng, chính sách hoàn, Blind Box.

**Nhận biết đơn trong quản trị:** chọn Đơn hàng. Mỗi đơn có nhãn trạng thái đầu thẻ, số tiền, tên sự kiện, mã đơn và nút xem/đối soát. Xanh lá “Thành công · Đã thanh toán” = thanh toán đã xác nhận; vàng “Chờ kiểm tra chuyển khoản” = khách mới báo chuyển khoản, chưa thành công; xanh dương = chưa thanh toán/đang giữ ghế; xám = hết hạn/hủy/đã hoàn; đỏ = cần đối soát hoặc bị từ chối. Nhãn luôn có chữ, không chỉ dựa vào màu. Yêu cầu hoàn chưa phải đã hoàn. Bấm các nút trạng thái để lọc, hoặc tìm mã/tên sự kiện và bấm Tìm / lọc; Cập nhật trạng thái tải lại từ server. Số trên nút là tổng toàn database (gồm thử nghiệm), không chỉ trang hoặc từ khóa hiện tại. Số đơn thành công không đồng nghĩa doanh thu thực tế nếu đơn là lịch thử nghiệm.

Trong quản trị, chọn **Xác minh U22 → Xem hồ sơ / duyệt** (nút ở cột đầu tiên). Xem ảnh và tích **Đã đối chiếu họ tên và ngày sinh…** trước khi bấm **Duyệt U22**. Ghi chú duyệt là tùy chọn; nếu bỏ trống hệ thống ghi “Đã đối chiếu họ tên và ngày sinh trên ảnh.” Khi từ chối hoặc thu hồi phải ghi rõ lý do. Không duyệt thay người vận hành chỉ để kiểm thử.

Bắp/nước chỉ mở khi mua **vé phim**. Concert/show không hiển thị lựa chọn hoặc dòng tiền bắp nước và backend từ chối yêu cầu mua kèm. SKU concert đã có ở bản cũ không bị xóa để giữ lịch sử, nhưng không thể đặt mới. Seed mới chỉ thêm sản phẩm cho địa điểm phim. Ảnh minh họa thật lưu trong `dist/assets/food`, nguồn và điều kiện sử dụng ở `CREDITS.md` cùng thư mục; không tải ảnh từ bên thứ ba khi khách chọn món.

Khách chọn bắp/nước bên dưới sơ đồ ghế. Giá, số lượng và tổng chuyển khoản được server tính; ưu đãi vé và mốc nhận lượt AloVé chỉ tính tiền vé. Đồ ăn được giữ tồn kho cùng lúc giữ ghế, trả kho khi hủy/hết hạn/từ chối; xác nhận thanh toán tạo một mã nhận đồ riêng cho cả đơn. Xem/tải/in tất cả vé có kèm phiếu nhận đồ. Nhân viên được phân công suất hoặc quản trị tra mã và chỉ xác nhận khi đã bàn giao đủ; server chặn nhận lặp. Đơn đã nhận đồ chưa hỗ trợ hoàn toàn bộ; chưa có hoàn từng phần. Hoàn trước khi nhận đồ trả kho và hủy mã.

Quản trị → Bắp & nước để quản lý sản phẩm/giá/tồn kho, xem lịch sử nhận đồ ở danh sách tương ứng. Combo là SKU đóng gói riêng, không tự trừ nguyên liệu của SKU khác. Sửa giá không đổi hóa đơn đã tạo. Với database có sẵn, chạy `.\alove.cmd seed-food`: thêm 5 sản phẩm mỗi địa điểm mẫu, không ghi đè. Giá mẫu: bắp caramel 45.000đ, cola 25.000đ, nước 20.000đ, combo 70.000đ và 100.000đ; mỗi SKU ban đầu 40 phần. Đây là tồn kho thử nghiệm, không đại diện hàng có thật; cần cấu hình danh mục/giá/tồn thực trước khi kinh doanh.

Khách vào **Tài khoản → Xác minh U22**, nhập họ tên/ngày sinh, ảnh chứng minh và đồng ý xử lý. Chỉ để lộ tên/ngày sinh; che số giấy tờ, địa chỉ, mã vạch và thông tin không cần thiết. Frontend giảm kích thước ảnh và bỏ metadata; server kiểm tra PNG/JPEG, kích thước, giới hạn gửi và quyền truy cập. Hồ sơ chờ chưa được giảm giá. Quản trị vào **Xác minh U22**, mở ảnh riêng tư, đối chiếu rồi duyệt hoặc từ chối kèm ghi chú; có thể thu hồi. Việc này là kiểm tra thủ công, chưa có OCR/xác thực danh tính tự động.

U22 chỉ áp dụng ghế Standard phim theo chính sách hiện tại và phải còn dưới 22 tuổi tại ngày diễn ra suất. Hệ thống tính ngày sinh theo giờ Việt Nam; ngày sinh 29/2 dùng 28/2 trong năm không nhuận. Tài khoản được duyệt có hạn đến sinh nhật 22, không cần đăng nhập lại để thấy trạng thái mới. Cờ U22 được duyệt trước bản cập nhật được giữ để tránh âm thầm thu hồi dữ liệu cũ; chúng chưa có ngày hết hạn, nên quản trị cần rà soát/chuyển sang hồ sơ mới.

Ảnh hồ sơ chỉ chủ tài khoản/quản trị truy cập được, không có URL công khai; nhân viên không được đọc. Sau duyệt/từ chối, trường ảnh được xóa khỏi hồ sơ hoạt động. Đây không phải cam kết xóa pháp chứng: trang SQLite cũ/WAL/bản sao lưu có thể giữ dữ liệu lịch sử. Bảo vệ quyền truy cập máy, database và backup; đặt chính sách lưu giữ phù hợp. Không dùng giấy tờ thật trong bộ test. Không có dịch vụ xác minh trả phí hoặc tài khoản bên ngoài được bật.

## Kiểm tra và build

```powershell
node scripts/build.cjs
node --test tests/api.test.cjs tests/storage.test.cjs tests/movie-schedules.test.cjs tests/concert-schedules.test.cjs tests/loyalty.test.cjs tests/bank-qr.test.cjs tests/extras-u22.test.cjs
node tests/browser.cjs
```

Frontend không cần bundler. Build kiểm tra cú pháp, liên kết file tĩnh, danh mục phải tải qua API; ghi SHA-256 vào `data/build-manifest.json`. Hai lệnh đầu chỉ cần Node, không tải package. Browser test cần Playwright/trình duyệt có sẵn: máy hiện tại có Playwright/Edge của runtime Codex. Máy khác đặt `ALOVE_PLAYWRIGHT_PATH` đến package Playwright miễn phí đã cài và `ALOVE_BROWSER_CHANNEL` nếu cần. Chúng không phải dependency vận hành website.

API/storage test dùng database tạm. Browser test dùng cổng 4187/database tạm; tài khoản fixture chỉ ở đó, không tạo admin mặc định trong dữ liệu sử dụng và không chuyển tiền thật. Ảnh/báo cáo ở `test-results/`, không đưa vào git. Xem kết quả và giới hạn trong `VALIDATION.md`.

## Cấu trúc và tích hợp sau này

Đã bổ sung adapter SePay tại `server/bank-webhook.cjs` và migration 006; chưa có tài khoản/khóa/kết nối ngân hàng nên bản sử dụng vẫn là `manual_bank_transfer`. Xem **AUTOMATIC-PAYMENTS.md** trước khi cấu hình: URL HTTPS, xác thực API Key, kiểm tra đúng ngân hàng/tài khoản/mã/tiền, xử lý giao dịch lặp/đến muộn và giới hạn chi phí. Không chỉ đặt một biến môi trường rồi coi là đã kết nối ngân hàng. Quản trị có mục Giao dịch ngân hàng tự động, hiện trống nếu chưa nhận webhook. Tự động hoàn tiền và job truy vấn API bù webhook chưa được tích hợp.

- `server/main.cjs`: HTTP/API, session/CSRF/rate limit, phân quyền/file tĩnh.
- `server/domain.cjs`: transaction đặt ghế, đối soát, vé, hoàn và quà.
- `server/payment-provider.cjs`: adapter chuyển khoản thủ công. Cổng/webhook sau này cần adapter xác minh riêng và tái sử dụng kiểm tra transaction/ghế/tham chiếu duy nhất; không tin frontend.
- `server/admin.cjs`: danh mục, cấu hình, nhật ký/thống kê.
- `server/security.cjs`: scrypt salt ngẫu nhiên N=32768/r=8/p=1, timing-safe; token phiên chỉ lưu hash trong database.
- `server/db.cjs`, `server/migrations/`: SQLite/WAL, foreign keys, transaction/migration, seed không ghi đè. Inventory unique `(show_id,seat_id)`; order/open/grant idempotency; receipt ngân hàng unique; vé unique theo đơn/ghế.
- `dist/app.js`: renderer danh mục/banner cũ; `dist/live.js`: gọi API; `dist/admin.js`: quản trị; `dist/live.css`: bổ sung thiết kế cũ. WebMCP tìm sự kiện được giữ khi trình duyệt hỗ trợ.
- `scripts/manage.cjs`: migrate/seed/admin/backup/restore. `tests/`: API, storage, nhiều tiến trình, browser. `legacy/`: bản demo cũ.

Quên mật khẩu có yêu cầu qua web và quản trị cấp liên kết riêng sau khi xác minh. Email xác nhận hoàn tiền chỉ bật cho đơn thật khi đặt `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` và `REFUND_EMAIL_FROM` với tên miền người gửi đã xác minh. Khi quản trị ghi nhận đã hoàn tiền, máy chủ lưu việc gửi email cùng giao dịch rồi xử lý riêng sau khi lưu. Đơn thử nghiệm không gửi email.

Đã có bản preview Render + Neon; xem DEPLOY-FREE.md. `.openai/hosting.json` là cấu hình hosting tĩnh của bản demo: chỉ đưa `dist` lên hosting tĩnh không chạy được backend/database. Bản đầy đủ cần tiến trình Node và ổ lưu bền vững. Tên miền, máy chủ online, backup, email/SMS, cổng thanh toán có thể phát sinh phí/thay giới hạn; chỉ xem xét khi chủ dự án yêu cầu, không coi free tier là miễn phí mãi.

## Nguồn

Lưu nguồn poster/trailer cũ để đối chiếu trong dữ liệu danh mục và `legacy/README-demo.md`. Bản web công khai không nhúng hoặc phân phối các tài sản sự kiện chưa xác minh quyền. QR vé dùng `qrcode-generator` 1.4.4/MIT có sẵn, không vẽ lại QR ngân hàng bằng thư viện đó.

Tài liệu chính thức: [Node.js SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html), [Node.js crypto/scrypt](https://nodejs.org/docs/latest-v24.x/api/crypto.html), [SQLite transactions](https://www.sqlite.org/lang_transaction.html), [VietQR.io: tạo QR offline và vector tham khảo](https://www.vietqr.io/danh-sach-api/link-tao-ma-nhanh/api-tao-ma-qr). Transaction trong hệ thống đồng bộ, không có mạng/await giữa BEGIN và COMMIT. Test QR dùng jsQR 1.4.0 (Apache-2.0) vendored trong `tests/vendor/`, kèm license; chỉ phục vụ kiểm thử, không chạy trong web. Browser test giải mã PNG cần `pngjs` miễn phí có sẵn trong runtime hiện tại, hoặc đặt `ALOVE_PNGJS_PATH` trên máy khác. Không gọi API VietQR bên ngoài khi vận hành.

## Khôi phục mật khẩu

Khách bấm **Đăng nhập → Quên mật khẩu?**, nhập email. Server kiểm tra email đã đăng ký trong database Alove, không phân biệt hoa/thường và bỏ khoảng trắng hai đầu. Email chưa có trả 404 với thông báo chưa đăng ký; tài khoản bị khóa trả 403 và không tạo yêu cầu. Đăng nhập cũng báo email chưa đăng ký, phân biệt mật khẩu chưa đúng hoặc tài khoản khóa; chỉ cấp phiên khi toàn bộ kiểm tra thành công. Đây là kiểm tra tài khoản Alove, không xác minh hộp thư Gmail tồn tại ở Google. Phản hồi phân biệt có thể tiết lộ email đã đăng ký; giữ giới hạn theo IP/email để hạn chế tra cứu hàng loạt. Yêu cầu tồn tại 24 giờ, gửi lặp không tạo nhiều yêu cầu đang mở.

Quản trị vào **Khôi phục mật khẩu**, tìm email, xác minh người yêu cầu qua email đã đăng ký hoặc kênh tin cậy có sẵn. Biết địa chỉ email không đủ để xác minh. Nhập lại mật khẩu quản trị, ghi chú và xác nhận đã kiểm tra chủ tài khoản, rồi cấp liên kết. Liên kết chỉ hiển thị một lần, gửi riêng cho đúng chủ tài khoản. Có thể thu hồi trước khi dùng. Không ghi liên kết vào nhật ký hoặc chat công khai.

Liên kết ngẫu nhiên 256 bit, database chỉ lưu SHA-256, hết hạn sau 30 phút, chỉ dùng được một lần. Token nằm trong fragment URL và được xóa khỏi thanh địa chỉ khi mở trang. Đặt mật khẩu mới 12–128 ký tự sẽ hủy mọi phiên đăng nhập cũ. Yêu cầu có trạng thái chờ xác minh/đã cấp/đã đặt lại/từ chối/hết hạn và có nhật ký xử lý.

Nếu quản trị duy nhất quên mật khẩu, chạy ` .\alove.cmd cloud-admin hochien230905@gmail.com ` trong thư mục dự án đã có `.env.cloud.local`; nhập mật khẩu mới ở lời nhắc ẩn. Với SQLite cục bộ dùng ` .\alove.cmd admin EMAIL `. Không nhập mật khẩu thành lệnh PowerShell, không gửi bí mật vào chat.

Luồng khôi phục vẫn cần quản trị xác minh và chuyển liên kết thủ công. Cấu hình email hoàn tiền không gửi liên kết khôi phục. Dịch vụ gửi email qua HTTPS có thể bổ sung sau khi chủ dự án yêu cầu và đánh giá giới hạn/chi phí. Không cấu hình SMTP hoặc tài khoản dịch vụ ngoài trong thay đổi này. Backup chuyển dữ liệu JSONL hiện không xuất phiên đăng nhập, giới hạn thử hoặc yêu cầu/token khôi phục; sau khôi phục backup khách cần yêu cầu mới. Backup SQLite nguyên file chứa các bảng này nên phải giữ riêng và bảo vệ file backup.

Migration SQLite 007 tương ứng PostgreSQL 002. Không sửa baseline PostgreSQL 001 đã áp dụng; generator chỉ dựng lại SQLite 001–006.

## Lịch tuần, bộ lọc và concert — 06/12/2026

Bộ lọc thời gian/địa điểm xét cùng một suất đang mở trong `scheduleSummary` từ API; không ghép ngày của suất ở thành phố này với địa điểm suất khác. Tìm kiếm không phân biệt dấu/hoa thường; đổi tab giữ tiêu chí đã chọn; Đặt lại xóa tiêu chí và đồng bộ hai ô địa điểm. Thời gian dùng mốc máy chủ và múi giờ UTC+7. Phim sắp chiếu vẫn khóa bán. Lịch chi tiết chọn từng ngày trong tuần thứ Hai–Chủ nhật, chuyển tuần được, ngày trống hiển thị rõ. Seed lịch phim hiện có mở bảy ngày tới; ba phim hư cấu có lịch 14 ngày. Không tự tạo vé thương mại hay xóa lịch cũ.

Concert dùng `events.data.concertZones` nếu có, ví dụ `[{"tier":"standard","name":"GA","mode":"standing"},{"tier":"vip","name":"VIP","mode":"seated"}]`, và `stageLabel` cho tên sân khấu. Số lượng/giá/tồn thực lấy từ seats + prices + inventory của suất. Dữ liệu thiếu mô hình mặc định là khu ngồi; các phòng mẫu `sample-*` được định nghĩa GA đứng, VIP/VVIP ngồi và gắn nhãn mô phỏng. Mỗi vé đứng vẫn có một ID tồn kho nội bộ để tận dụng transaction/unique chống vượt sức chứa, không phải số ghế thực. Không đổi ID/nhãn ghế đã bán; không có bắp/nước/U22 cho concert. Có thể cập nhật `data` qua API quản trị; sơ đồ địa điểm thật cần chủ sự kiện cung cấp.

Trang chi tiết giữ liên kết đến nguồn sự kiện. Bản web công khai dùng thẻ minh họa Alove thay cho poster hoặc video chưa xác minh quyền sử dụng.

## Thanh toán giả lập chỉ cho phát triển

` .\alove.cmd dev ` / `npm run dev` chạy cổng 4174 với SQLite riêng. Không nạp file môi trường cloud; từ chối chạy khi có DATABASE_URL, RENDER hoặc NODE_ENV=production. API giả lập vẫn yêu cầu đăng nhập, đúng chủ đơn, Origin/CSRF, rate limit, suất mẫu và transaction giữ ghế còn hạn. Dùng đúng core settlePayment và tham chiếu DEV-SIMULATED:<mã đơn>; bấm lại không cộng đơn/lượt/vé. Đơn giữ ghế, báo chuyển khoản, hết hạn không tạo lượt mua. Thống kê số đơn thành công tính paid + confirmed, quà được cấp theo khóa auto:purchase:<mã đơn>. Không thêm cổng công khai hoặc giảm các bước xác nhận trên web online.

Để cấu hình thủ công trên server thử của riêng mình: NODE_ENV=development/test, ALOVE_DEV_PAYMENTS=true, origin HTTP localhost và SQLite; mọi điều kiện phải đồng thời đúng. PostgreSQL, Render, origin công khai/HTTPS và production luôn tắt, dù bật flag. Không chuyển database phát triển sang production để tránh mang theo giao dịch giả.

## Quyền admin, khu thử AloVé và thông báo chung — 06/12/2026

Admin có quyền quản lý danh mục, cấu hình, cấp lượt hợp lệ, đối soát/hoàn thủ công, xem đơn, soát vé và truy cập các API khách của chính mình. Có quyền không có nghĩa được bỏ qua lượt mở, điều kiện voucher, tồn kho, thanh toán hoặc quyền sở hữu vé. Khu Thử AloVé cho admin dùng ledger riêng admin_box_preview_state/actions: cấp 5 lượt mỗi yêu cầu (tối đa 50 còn lại), randomInt theo trọng số quà đang bật/còn hàng, giảm tồn trong bộ thử theo lịch sử riêng, idempotency theo user/key; nhận quà thử một lần và thử tính voucher theo minSpend/cap. Không chạm gifts.stock, box_credits/opens, user_gifts, vouchers, orders hoặc doanh thu. Quà thử không dùng như quà/voucher thật. Chương trình thật tắt vẫn có thể kiểm tra trong khu thử. Mỗi admin chỉ xem/nhận kết quả thử của mình. Kiểm thử tích hợp mua vé/thu tiền giả tiếp tục ở database development, không bật simulator production.

Thông báo lưu ở announcements và announcement_reads. Nội dung plain text, frontend escape, không có HTML/script hay link do người gửi tự chèn thực thi. Backend chỉ admin được soạn/sửa nháp, gửi và lưu trữ; khách chỉ xem published và ghi đã đọc của chính phiên mình. Bản nháp không xuất hiện; gửi phải có confirmAudience=true, transaction và audit, bấm gửi lặp chỉ publish một lần. Không sửa nội dung sau khi gửi; lưu trữ để ẩn rồi soạn bản mới. Tất cả tài khoản có role customer (kể cả tạo sau) xem các thông báo đang published; nhân viên/admin không nhận chuông khách. Trạng thái đọc độc lập trên mỗi user, nhiều thiết bị dùng chung tài khoản đồng bộ qua database. Poll 30 giây chỉ khi trang hiển thị và đã đăng nhập khách; đăng nhập/mở chuông/tải lại cũng cập nhật. Khách offline nhận khi quay lại web; không triển khai email/SMS/Web Push.

Migration SQLite 008 và PostgreSQL 003 thêm bảng, không sửa/xóa bảng hay migration cũ. Backup JSONL v2 gồm announcements và announcement_reads; khôi phục v1 vẫn được và bắt đầu hộp thông báo trống. Khu thử AloVé, phiên và token khôi phục không xuất JSONL; SQLite nguyên file vẫn chứa toàn bộ nên phải bảo vệ backup. Không publish thông báo thử trên production khi kiểm tra triển khai vì sẽ hiện cho khách thật.

## Danh mục phim thật Hà Nội/Ninh Bình — 06/12/2026

`server/real-city-films.json` là snapshot đã đọc từng trang Galaxy chính thức: Trại Giam Hạnh Phúc, Con Mắt Thứ Ba, Bắt Cá Ba Tay, Ma Mút Con Vượt Kỷ Băng Hà, Kiến Lé Phiêu Lưu Ké, Túy Đao Độc Hành, Look Back: Liệu Ta Có Dám Nhìn Lại, Dune: Hành Tinh Cát - Phần Hai. Có sourceUrl/sourceCheckedAt/posterSourceUrl, metadata phim và mô tả diễn giải ngắn; giao diện dùng minh họa chữ Alove và giữ liên kết nguồn. Dune ghi rõ đợt chiếu lại. Kiến Lé chưa có URL trailer trong nguồn tại thời điểm lấy dữ liệu nên không gắn video suy đoán.

Lệnh `seed-real-cities` (và alias `seed-experience` hiện tại) dùng transaction, chỉ INSERT OR IGNORE các ID được quản lý, thêm 8 phim chung với hai địa điểm Alove riêng ở Hà Nội và Ninh Bình, mỗi phim một phòng 120 ghế, giá/hạng vé, đồ ăn thử và lịch 14 ngày. Lịch không trùng trong cùng phòng; bộ lọc thành phố giới hạn luôn lịch ở hộp chọn suất. Giá, lịch và địa điểm đều là dữ liệu trải nghiệm của Alove, không mạo nhận lịch rạp nguồn hoặc liên kết bán vé thương mại. Không gọi crawler/API bên ngoài khi chạy web.

Ba ID demo-sao-dem, demo-mat-ma, demo-he-xanh chỉ chuyển active=0 nếu xác định isDemo=true; không xóa events/shows/orders/tickets hay thu hồi vé đã bán. Không ghi đè phim/giá/ghế đã được admin sửa; lịch và data cũ giữ nguyên. Sao lưu trước khi chạy trên database online. Chạy lại chỉ thêm lịch chưa có trong khung 14 ngày, không tự gia hạn đơn/giữ ghế.

## Danh mục theo thời gian và concert hai thành phố
Chạy `node scripts/manage.cjs seed-seasonal` sau khi sao lưu. Snapshot ngày 06/12/2026 thêm Khởi Nguyên Giáng Sinh (11/12, chưa mở trước ngày phát hành), hai chương trình Hà Nội và hai chương trình Ninh Bình. Không xóa hoặc dời ngày nguồn, không sửa suất/đơn/vé cũ; concert cũ trong seed đã qua ngày sẽ đóng đặt mới. Chỉ áp dụng đóng tự động cho bản ghi còn khớp ngày và trạng thái của seed gốc, giữ dữ liệu đã được admin đổi.

KOSMIK báo hết vé, chỉ tham khảo. Minishow Thung Nham nằm trong vé tham quan, không bán riêng; nguồn đang có lịch chi tiết khác brochure nên chỉ dẫn khách xác nhận với đơn vị tổ chức. Hai chương trình có lịch thử dùng ngày/giờ công bố: Tùng Dương 19/12 lúc 19:30; Anh Hùng Cờ Lau thứ 5–CN trong tháng 12 lúc 20:45, riêng 19/12 và 31/12 lúc 19:30. Sơ đồ/sức chứa/giá Alove là mô phỏng, không phải vé thật. Seed không kéo concert tháng 12 sang tháng khác. Metadata và nguồn ở server/seasonal-events.json.

API trả catalogState để giao diện phân loại theo giờ Việt Nam. Phim có ngày khởi chiếu tương lai không thể đặt qua API dù tồn tại suất bị nhập sai. Nhãn sắp chiếu cũ đã quá ngày và chưa được kiểm tra nguồn vào trạng thái unverified, không hiện trong hai mục phim đang/sắp chiếu; admin cần xác minh lại. Concert ended không hiện trong khám phá mặc định, vẫn giữ database/lịch sử; link API cũ không cho đặt mới. bookingMode=reference không mở đặt trên Alove. Không dùng nút mua để mô tả việc chưa có inventory.

## Mặt bằng concert/show theo địa điểm
Sau `seed-seasonal`, sao lưu rồi chạy `node scripts/manage.cjs seed-venue-layouts`. File server/venue-layouts.json chứa nguồn và ngày kiểm tra, hình khối tương đối, hạng vé, loại đứng/ngồi, giá tham khảo và giới hạn xác minh. Không dùng sơ đồ AI hoặc ảnh tự vẽ làm bằng chứng. Người xem có thể mở sơ đồ từ chi tiết sự kiện mà không đăng nhập.

Mỹ Đình: diễn giải poster sân khấu chữ T và 11 hạng vé từ Sammfy; CTicket không tải công khai được ở phiên kiểm tra này. VEC/KOSMIK: đối chiếu ảnh seat map VinWonders, 10 hạng, Phố Đi Bộ và Trạm Dừng Chân; chỉ tham khảo vì đang hết vé. Anh Hùng Cờ Lau: nguồn xác nhận Thủy Đình và CL650/CL500/CL350; chưa có sơ đồ đánh số ghế 2026 được xác minh, nên ba dải tương đối có ghi rõ là mô phỏng. Không áp dụng sơ đồ có nhãn 2027 thành sơ đồ chính thức 2026. Thung Nham: tuyến bốn trạm theo mô tả đơn vị vận hành, không giả thành vé ngồi hoặc vé bán riêng.

Seed tạo phòng layout-v1 và 192 vị trí thử riêng: 156 cho Mỹ Đình, 36 cho Thủy Đình, không phải sức chứa thật. Chỉ đổi phòng/bảng giá của suất thử tương lai còn dùng phòng seasonal và hoàn toàn chưa có đơn/inventory. Suất có bất kỳ đơn nào được bỏ qua, giữ phòng/giá/ghế cũ; kết quả trả skippedShows. Không xóa hoặc đổi ID ghế, đơn, vé cũ. Snapshot đơn lưu tên hạng và kiểu đứng/ngồi. Chạy lặp không tạo thêm chỗ hay ghi đè cấu hình do admin thay đổi.

Mỗi hạng dùng khóa tier riêng, server tính giá và giữ tồn trong transaction như luồng trước. Sơ đồ khách chỉ dùng chọn khu; không quyết định giá hoặc tồn. Mã SIM là vị trí thử, không phải số ghế tại sự kiện thật. Không giả khoảng cách, kích thước, cổng vào hay lối thoát hiểm khi chưa có tài liệu.
