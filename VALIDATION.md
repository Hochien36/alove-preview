# Kết quả bàn giao Alove — 05/12/2026

## Đã triển khai thực lên Render Free + Neon Free

URL **https://alove-preview.onrender.com** đã mở được trên trình duyệt; Render báo Live, compute Free $0/tháng, Singapore. Neon project `alove-preview` hiển thị Free, Singapore, PostgreSQL 18. Repository GitHub riêng tư `Hochien36/alove-preview`, nhánh `codex/render-neon-free`. Không nhập thẻ, không nâng gói hoặc tạo disk/database trả phí. Webhook tự động vẫn chưa cấu hình.

Đã nhập backup SQLite nhất quán sang Neon cùng transaction, bảo toàn 2 tài khoản, 5 đơn, 3 vé và các dữ liệu liên quan. `/api/health` qua HTTPS trả `database:postgres`, `paymentProvider:manual_bank_transfer`, `autoConfirmationConfigured:false`. Đã kiểm tra website/catalog và 4 ảnh bắp/nước truy cập được.

**7 nhóm kiểm tra trên hạ tầng online thật đã đạt:** đăng ký/đăng nhập và Secure cookie; chặn khách vào quản trị/đơn người khác; nộp và duyệt hồ sơ U22 fixture; tính vé U22 + combo và hai client tranh một ghế; khách báo chuyển khoản chưa có vé, admin xác nhận lặp chỉ có một vé/phiếu; yêu cầu hoàn rồi từ chối, phân công và hai lần check-in đồng thời chỉ một thành công, bàn giao đồ một lần; mở Blind Box cùng key không trừ/thưởng lặp và các danh sách quản trị đọc được. Dữ liệu fixture có mật khẩu ngẫu nhiên, chỉ dùng lịch thử nghiệm, không chuyển tiền hoặc hoàn tiền thật. Đã dọn fixture và bù lại tồn kho thử nghiệm, xác nhận số người dùng/đơn/vé trở về **2/5/3**. Báo cáo cục bộ: `test-results/cloud-live-report.json`.

Đã tạo backup JSONL cloud sau deploy trong `backups/`, không đưa lên git; đã dừng PostgreSQL cục bộ dùng kiểm thử, website online không phụ thuộc máy này. Kiểm thử 73 backend/34 browser trên PostgreSQL cục bộ ở mục dưới vẫn được giữ. Chưa thử tải lớn, camera/điện thoại vật lý, mất điện hoặc khôi phục lên một Neon branch thật khác; chưa có lịch sao lưu tự động. Render Free có sleep/cold start, Neon có quota, không cam kết vận hành liên tục hoặc miễn phí mãi.

## Chuẩn bị Render Free + Neon Free

Đã bổ sung adapter PostgreSQL dùng chung nghiệp vụ, baseline migration tương đương SQLite 001–006, import/export có checksum và từ chối đích có dữ liệu, cấu hình Render Free, HTTPS origin/Secure cookie và startup từ chối dùng SQLite trên ổ tạm cloud. Không có mật khẩu quản trị mặc định hoặc khóa database trong mã nguồn. Thanh toán tự động vẫn tắt.

Đã chạy PostgreSQL 17.12 cục bộ bằng binary chính thức, chỉ bind loopback và dùng database/schema test riêng. **73/73 kiểm thử backend đạt khi bật bộ PostgreSQL**, gồm hai tiến trình tranh ghế/check-in, đọc mọi mục quản trị/JSON/binary, chuyển dữ liệu SQLite → PostgreSQL, checksum sai/đích không trống, cloud startup và phiên/dữ liệu tồn tại qua restart. **34 kiểm tra trình duyệt cũng đã đạt trên PostgreSQL**, gồm toàn luồng mua vé/U22/bắp nước/quà/quản trị và webhook fixture. Build đạt, npm audit ghi 0 vulnerabilities tại thời điểm chạy. Chưa kiểm thử tải lớn hoặc độ trễ Neon thực.

Đã sao lưu SQLite đang dùng và xuất snapshot riêng (2 tài khoản, 5 đơn, 3 vé tại thời điểm snapshot), không sửa/xóa database nguồn. Tệp backup/JSONL và tool/runtime đều nằm trong thư mục git ignore. Không chuyển phiên đăng nhập sang cloud. Tài khoản GitHub/Render/Neon chưa đăng nhập trong phiên trình duyệt triển khai khi ghi mục này; **chưa có URL Render live hay kết nối Neon đã xác minh**. Cần hoàn tất đăng nhập, tạo tài nguyên Free, nhập dữ liệu và kiểm tra URL thực trước khi báo triển khai thành công. Xem DEPLOY-FREE.md.

## Chuẩn bị tích hợp thanh toán tự động — cập nhật mới nhất

Theo lựa chọn “Chưa có — chuẩn bị tích hợp trước”, đã triển khai adapter webhook SePay có xác thực API Key và yêu cầu HTTPS khi bật. Không tạo tài khoản dịch vụ, không đổi tài khoản Techcombank/QR, không bật billing hoặc thanh toán tự động trên dữ liệu sử dụng. Cấu hình mặc định vẫn thủ công và webhook chưa cấu hình trả 503.

**67/67 kiểm thử backend đạt; 34 kiểm tra trình duyệt đạt, không JavaScript page error; build đạt với 31 tài nguyên.** Chín bài webhook mới kiểm tra tự xác nhận/phát vé/phiếu đồ ăn/lượt thưởng không có thao tác khách báo hay quản trị duyệt; hai kết nối nhận lặp đồng thời; cùng tham chiếu/id xung đột; khóa sai/bỏ trống/chưa cấu hình/HTTP; tiền ra/sai ngân hàng/tài khoản; mã thiếu/mơ hồ/dính tiền tố giả; tiền thiếu/thừa/chuyển thêm; tiền muộn không lấy ghế đã bán; lỗi ghi sự kiện rollback cả thanh toán/vé/quà/lượt rồi retry thành công. Log “fixture storage failure” trong bài kiểm thử là lỗi được chủ động tạo để kiểm tra rollback.

Browser có server/database fixture riêng ở cổng 4188, chế độ tự động hiện nút đọc trạng thái, không có nút khách báo chuyển khoản; bấm kiểm tra không phát vé. Gửi webhook có khóa fixture làm vé tự xuất hiện qua polling, không cần admin đăng nhập/duyệt. Đây là mô phỏng payload ở localhost, **chưa phải giao dịch thật từ SePay/Techcombank**, chưa thử HTTPS công khai hay sandbox của nhà cung cấp. Ảnh: `automatic-payment-waiting.png`, `automatic-payment-confirmed.png`. Trang quản trị được kiểm tra thêm mục giao dịch webhook, nâng tổng lên 22 mục ngoài Đơn hàng.

Đã sao lưu database trước migration 006, chạy migration, khởi động server cổng 4173; integrity `ok`, không lỗi khóa ngoại. Database sử dụng có 0 sự kiện webhook và 0 tài khoản hệ thống tự động — không đưa dữ liệu test vào đó. `/api/health` xác nhận `autoConfirmationConfigured:false`. Hướng dẫn cấu hình, giới hạn gói Free có thể tính phí vượt và kiểm tra hỗ trợ Techcombank nằm trong AUTOMATIC-PAYMENTS.md.

## Toàn bộ các mục quản trị — cập nhật mới nhất

**58/58 kiểm thử backend đạt; 33 kiểm tra browser đạt, không JavaScript page error; build đạt với 31 tài nguyên.** Đã kiểm tra trực tiếp đủ 21 mục ngoài Đơn hàng: danh mục, tài khoản, thanh toán, vé, hoàn, quà/lượt/voucher, nhật ký, phân công, dữ liệu demo, bộ sưu tập, biên bản, bắp nước/nhận đồ và U22. Mỗi mục dùng trạng thái có ngữ nghĩa riêng, đếm toàn bộ kết quả tìm kiếm trong database, lọc đúng trạng thái, phân trang và giữ các thao tác cũ. Cấu hình đã thử chuyển từ chưa lưu sang lưu thành công.

Ba kiểm thử backend mới kiểm tra tổng qua nhiều trang và bộ lọc từng mục, tìm theo tên liên quan/escape ký tự SQL LIKE, không lộ mật khẩu/token/ảnh hồ sơ, phân biệt hết kho với ngừng hoạt động, hạn voucher và khóa vé/đồ ăn/lượt khi xử lý hoàn. Browser đã lặp qua từng mục, so tổng và bộ lọc với API, giữ luồng tạo/sửa/ngừng, cấp lượt, bàn giao, đối soát và duyệt U22. Đã xem ảnh mobile `admin-payments-mobile.png`, `admin-gifts-mobile.png`: trạng thái và thao tác không tràn thẻ. Không thử tải lớn.

Đã khởi động lại server cổng 4173 và kiểm tra dữ liệu sử dụng đọc được qua module danh sách mới, SQLite integrity `ok`; API quản trị không có phiên trả 401. Không thêm migration, không nhập/xóa đơn hoặc xử lý hồ sơ thật để kiểm thử. Không bật dịch vụ ngoài hoặc phát sinh phí.

## Nhận biết và lọc đơn hàng trong quản trị

Thay bảng cột kỹ thuật bằng thẻ đơn: trạng thái có nhãn chữ/màu ngay đầu, tổng tiền, sự kiện, mã đơn, thời gian và hành động dễ thấy. Có đủ chín trạng thái đơn, không coi khách báo chuyển khoản hoặc yêu cầu hoàn là hoàn tất. Nút lọc nhanh có số lượng từ `ordersByStatus` toàn database; tìm kiếm/lọc/phân trang tiếp tục chạy qua API. Khi tải danh sách sẽ lấy thống kê mới để giải phóng giữ ghế quá hạn trước khi hiện trạng thái. Không sửa trạng thái thanh toán hoặc đơn thật để kiểm thử.

Build đạt, 31 kiểm tra browser đạt, không JavaScript page error. Đã so số lượng thành công/hết hạn với database thử nghiệm, lọc từng nhóm, tìm kiếm không kết quả, làm mới và xem mobile 390px không tràn thẻ. Ảnh đã xem: `test-results/admin-orders-mobile.png`; server đang dùng phục vụ bản giao diện mới.

## Ảnh bắp/nước và phạm vi vé phim

Thay emoji bằng 4 ảnh thật lưu cục bộ (bắp, cola, nước suối và combo), dùng trong chọn món và chi tiết đơn, ghi nguồn Pexels ở thư mục tài nguyên. Concert/show không hiển thị món/dòng tiền đồ ăn, API danh sách trả rỗng và từ chối mua kèm dù client tự gửi SKU. Giữ nguyên lịch sử dữ liệu cũ. Kiểm tra backend bổ sung: concert mua vé bình thường, yêu cầu mua kèm bị chặn trước khi giữ ghế; bộ extras/U22 9/9 đạt. Browser kiểm tra cả 5 ảnh sản phẩm tải thành công, mobile không tràn ngang.

## Bắp/nước và hồ sơ U22 — cập nhật mới nhất

**54/54 kiểm thử backend/database/QR đạt; 29/29 kiểm tra trình duyệt đạt, không có JavaScript page error. Build kiểm tra cú pháp và đủ 25 tài nguyên tĩnh.** Các kết quả cũ bên dưới phản ánh từng lần cập nhật trước.

Đã thử giữ tồn kho cuối cùng từ hai client (chỉ một đơn thành công), hết hạn/hủy/đối soát muộn trả kho đúng một lần, giá gửi giả/khác địa điểm bị chặn, ưu đãi chỉ giảm vé, và hóa đơn giữ giá cũ sau quản trị sửa sản phẩm. Luồng browser: gửi hồ sơ U22 → quản trị xem ảnh riêng và duyệt → tài khoản nhận trạng thái mới → vé Standard 45.000đ + combo 70.000đ → QR chuyển khoản giải mã đúng 115.000đ → báo chuyển khoản → quản trị đối soát fixture → nhận vé và QR đồ ăn → nhân viên bàn giao một lần → khách thấy đã nhận. Tải tất cả chứa cả vé và phiếu nhận đồ. Đã kiểm tra mobile 390px, không tràn ngang.

U22: kiểm tra ngày sinh/tuổi tại suất, ảnh sai và thiếu đồng ý bị từ chối; hồ sơ pending không được ưu đãi; chỉ chủ tài khoản/quản trị đọc ảnh, nhân viên bị 403; duyệt/từ chối xóa trường ảnh, gửi lại và thu hồi được. Có kiểm tra replay/idempotency và từ chối nhận đồ lần hai; hoàn trước nhận trả kho, sau nhận chặn hoàn toàn đơn. Không kiểm tra giấy tờ thật hay nhận diện tự động; không quét camera vật lý.

Đã sao lưu trước migration 005, cập nhật database đang sử dụng và thêm 15 SKU thử nghiệm. Giữ nguyên **2 người dùng, 4 đơn, 3 vé**; không thêm tài khoản/đơn/hồ sơ thử vào database sử dụng. SQLite integrity `ok`, không lỗi khóa ngoại. Server chạy lại ở cổng 4173. Mọi test dùng database riêng; không chuyển tiền thật.

Vẫn thủ công: kiểm tra giấy tờ U22, đối chiếu chuyển khoản, chuẩn bị/bàn giao đồ và hoàn tiền. Chưa có hoàn từng phần hoặc tồn nguyên liệu combo. Giá/tồn seed là thử nghiệm. Chưa mua/cấu hình dịch vụ ngoài; tự động ngân hàng và dịch vụ xác minh sau này cần cấu hình riêng, có thể phát sinh phí.

## Giao diện chi tiết đơn và vé điện tử

Đã thiết kế lại hộp mở từ **Xem đơn / vé / chuyển khoản**: poster/tên sự kiện, ngày/giờ không có giây, địa điểm/phòng, nhãn ghế, trạng thái xác nhận, hóa đơn tách tiền vé/ưu đãi/tổng và thẻ QR riêng cho từng ghế. Bổ sung tải/in tất cả vé, giữ tải/in từng vé, sao chép mã đơn, liên kết lượt AloVé và chính sách hoàn gọn trong mục mở rộng. Đơn chờ vẫn có chuyển khoản theo QR như trước. Nút X nằm ngoài vùng cuộn.

Kiểm tra qua trường hợp Án Mạng Karaoke, F14/F15/F16, 360.000đ giảm 36.000đ còn 324.000đ; dữ liệu fixture riêng, không sửa đơn thật của người dùng. Desktop hiển thị bố cục hai cột; mobile ưu tiên tổng tiền trước danh sách QR, không tràn ngang và cuộn đến cuối vẫn đóng được hộp. File tải tất cả có đủ 3 vé/3 QR, không có email khách; in tất cả tạo đủ 3 vé trong vùng in. Đã xem ảnh `test-results/order-paid-desktop.png`, `order-paid-mobile.png`, `order-paid-mobile-scrolled.png`.

Bộ trình duyệt hiện **23 kiểm tra đạt**, bao gồm đặt vé/chuyển khoản, tự cập nhật trạng thái, voucher/sticker, quản trị, trang di động và các thao tác mới. Không có JavaScript page error. Thay đổi này tập trung vào giao diện; các kiểm tra API/database/QR 44/44 của lần cập nhật trước vẫn được ghi nhận bên dưới.

## QR chuyển khoản theo đơn và trạng thái thanh toán

Theo yêu cầu mới và lựa chọn “Chưa có API/webhook — hoàn thiện QR trước”, đã cắt ảnh chỉ còn vùng QR và tạo QR chuyển khoản cục bộ có số tiền/nội dung từng đơn. File gốc giữ nguyên; crop lấy đúng pixel vùng `(347,821,476,476)`, thêm khoảng trắng 64px, kết quả 604×604. jsQR 1.4.0 giải mã bản gốc và bản cắt cho cùng payload/CRC, đúng BIN `970407` và tài khoản `19075170299011`. Mã động được xây bằng TLV/CRC từ thông tin đã xác minh, không gọi dịch vụ mạng hoặc suy đoán mã ngân hàng.

QR hiển thị/tải PNG vuông không có phần giao diện điện thoại hay logo ngoài vùng mã. Tổng tiền lấy từ server sau giảm giá, nội dung riêng cho đơn; thông tin ngân hàng chụp vào snapshot đơn mới. Trang kiểm tra trạng thái mỗi 4 giây, tự hiện vé khi có xác nhận hợp lệ, ẩn QR khi hết hạn giữ ghế. Chưa bật tự xác nhận tiền thật và không coi thao tác khách bấm nút là bằng chứng chuyển tiền; vẫn chờ API/webhook ngân hàng hoặc đối soát quản trị.

Kết quả mới nhất: **44/44 kiểm thử API/database/QR đạt**, **21 kiểm tra browser đạt**. Có vector CRC chuẩn `123456789 → 29B1`, vector công bố của VietQR.io, payload gốc đã giải mã, ba giá trị tiền qua bộ sinh QR và bộ đọc độc lập, trường sai/thiếu, giá client giả mạo và snapshot ngân hàng. Browser tải QR PNG 640×640, giải mã ảnh thật để xác nhận tài khoản/tiền 117.000đ/nội dung, chứng minh tự cập nhật sau xác nhận và bỏ QR khi hết hạn. Chưa quét thử bằng ứng dụng ngân hàng trên thiết bị vật lý và không thực hiện chuyển tiền thật.

## AloVé — lượt thưởng, sticker và voucher

Đã triển khai migration `004_loyalty.sql`, ledger tự cấp theo đơn đã xác nhận (1 + mỗi 200.000đ, tối đa 5), thưởng soát vé đầu tiên một lần/tài khoản, sáu sticker vector cục bộ tải được PNG, voucher cá nhân dùng một lần và phần thưởng đủ bộ. Trang AloVé có cách nhận lượt, hiệu ứng mở/reveal, tỷ lệ thật, kho quà/voucher, tiến độ và lịch sử cấp. Admin quản lý loại/điều kiện/tồn/trọng số, chính sách cấp, lượt tay thật/thử nghiệm và đối soát quyền lợi khi hoàn.

Combo bỏng nước và vé phim miễn phí mặc định chưa bật: không có nguồn quà/ngân sách kinh doanh xác nhận. Tỷ lệ chỉ tính trên 6 sticker và 2 loại voucher đang chạy, không quảng cáo tỷ lệ của quà chưa bật. Không bán lượt hoặc sử dụng dịch vụ trả phí. Lượt từ lịch mẫu tạo quà/voucher thử nghiệm; voucher thử nghiệm không dùng với lịch thật.

Kiểm tra mới nhất: **39/39 API/database/policy tests đạt**, **19 kiểm tra browser đạt**, build đạt với 18 tài nguyên tĩnh. Kiểm tra gồm cấp lượt/xác nhận lặp, bonus đầu tiên, tính sau giảm giá và cap, hai kết nối tranh một lượt còn lại, open/collection idempotency, hạn/đơn tối thiểu/sở hữu/loại sự kiện, giữ–giải phóng–dùng voucher, tạm khóa/thu hồi khi hoàn và yêu cầu ghi chú khi quyền lợi đã tiêu thụ. Có kiểm tra đơn 0đ bằng voucher nếu admin chủ động bật quà sau này: phát vé nguyên tử, không giả receipt ngân hàng và không thưởng lượt mua vé cho đơn đó.

Browser đã chạy: xác nhận đơn → có lượt; soát vé → bonus; mở voucher → chọn từ kho → mã tự điền vào đặt ghế → server giảm đúng tiền → quản trị xác nhận → mã chỉ dùng một lần; mở sticker → tải PNG được kiểm tra chữ ký file; form admin lưu chính sách. Mọi đơn/receipt thử nằm trong database tạm. Trang công khai trên server thật được kiểm tra thêm ở desktop 1440px/mobile 390px, có 8 quà đang chạy, tổng tỷ lệ 100%, không tràn ngang hoặc JavaScript page error.

Trước khi migrate bản chạy đã sao lưu `backups/before-loyalty-1796445580398.sqlite`. Số tài khoản/đơn/vé giữ nguyên (1/0/0), integrity check `ok`, không lỗi foreign key. Đồng bộ lượt cũ chạy an toàn, lần này không có đơn cũ để cấp. File PNG/SVG và báo cáo screenshot nằm trong `test-results/`; `blind-box-member.png` là dữ liệu fixture được điều khiển để kiểm thử, tỷ lệ trên ảnh đó không phải tỷ lệ danh mục đang vận hành. Hướng dẫn và điều kiện chi tiết: [LOYALTY.md](LOYALTY.md).

## Điều chỉnh phim sắp chiếu và hộp chi tiết

Yêu cầu mới thay thế việc mở bán thử phim sắp chiếu: 4 phim này hiện **Chưa mở bán**, vẫn xem giới thiệu/trailer. API danh mục trả `bookable:false`, danh sách suất công khai rỗng, đọc sơ đồ ghế/tạo đơn mới trả 409 ngay cả khi biết mã lịch cũ. Không xóa lịch/đơn đã có. Seed lịch phim từ nay chỉ tạo cho 7 phim đang chiếu; concert/show giữ mở lịch như trước.

Hộp chi tiết rộng tối đa 1.280px, giới thiệu và lưới suất đặt cạnh nhau trên desktop, poster được giới hạn kích thước. Nội dung cuộn riêng, tiêu đề và nút X luôn nằm ngoài vùng cuộn; mobile tự chuyển bố cục và không tràn ngang.

Kiểm tra mới nhất: **27/27 API/storage/policy tests đạt**, build đạt, **15 kiểm tra browser đạt**. Browser xác nhận 4 nút chưa mở bán bị vô hiệu hóa, phần chi tiết không có suất mua; desktop 1440px hiện đủ giới thiệu và 9 suất không cần cuộn, mobile 390px cuộn đến cuối vẫn giữ nút X ở nguyên vị trí và đóng được. Đã xem ảnh `test-results/detail-wide.png` và `test-results/detail-mobile-scrolled.png`; không có JavaScript page error.

## Bổ sung lịch concert và show

Đã thêm 90 suất giả lập cho toàn bộ 10 concert/show, 3 ngày × 10:00/14:00/19:30, sân khấu riêng 120 ghế cho từng sự kiện. Danh sách hiện suất kế tiếp và trạng thái mở đặt vé; ngày/trạng thái tài liệu gốc giữ nguyên ở dữ liệu và phần chi tiết. Không ghi đè lịch/đơn cũ. Bộ test API/storage/phim/concert: **26/26 pass**, build đạt. Test mới đặt được GA/Standard, VIP và VVIP qua backend cho từng concert, kiểm tra giá server, đủ lịch, giữ dữ liệu nguồn và chống chạy seed lặp.

## Bổ sung lịch cho tất cả phim

Theo yêu cầu tiếp theo, đã thêm 99 suất giả lập cho 11 phim (kể cả 4 phim sắp chiếu), 3 ngày tới × 10:00/14:00/19:30, phòng riêng cho từng phim. Không sửa lịch, đơn, ghế đã giữ hoặc dữ liệu nguồn trước đó. Chạy lệnh bổ sung lần hai tạo 0 suất mới.

Kiểm tra mới: `node --test tests/movie-schedules.test.cjs tests/api.test.cjs tests/storage.test.cjs` — **25/25 pass**. Test mới tạo được đơn qua backend cho từng phim, kiểm tra giờ Việt Nam, đủ 9 suất/phim, không trùng phòng/thời gian, và bổ sung ngày mới không ghi đè lịch/đơn cũ. Build đạt. Trình duyệt trên server đang chạy xác nhận 7 phim đang chiếu và 4 phim sắp chiếu đều có nút mua vé; chi tiết phim sắp chiếu có 9 suất, không có JavaScript page error.

## Môi trường và dữ liệu

- Windows, Node.js 24.22.3; SQLite đi kèm Node, không cài dependency runtime, không dùng dịch vụ thu phí.
- Chạy ứng dụng cục bộ bằng `node serve.cjs` tại `http://127.0.0.1:4173`.
- Database sử dụng `data/alove.sqlite` đã migrate/seed. Không tạo tài khoản admin với mật khẩu mặc định. Người vận hành chạy `node scripts/manage.cjs admin` để tự đặt email/mật khẩu.
- Các đơn, tài khoản, receipt và vé kiểm thử chỉ trong database tạm riêng. Không chuyển tiền thật, không ghi doanh thu thử nghiệm vào database sử dụng.
- SHA-256 ảnh QR trong dự án khớp nguyên bản ảnh đính kèm: `4FEE8EAD6D2175C8FACEFA6588EA5DAFDEF86E43C6F99F76BEC1BDE013912064`.

## API, an toàn dữ liệu và cạnh tranh

Lệnh: `node --test tests/api.test.cjs tests/storage.test.cjs`.

Kết quả tại lần chạy đã ghi nhận: **24 tests, 24 pass, 0 fail** (bao gồm test cha của nhóm API). Các trường hợp:

- Đăng ký, hash scrypt, cookie HttpOnly/SameSite, session, đăng xuất, giới hạn đăng nhập.
- Danh mục/giá tham khảo/cấu hình chuyển khoản lấy từ server.
- Chặn người chưa đăng nhập, khách gọi API admin/staff, Origin/CSRF sai.
- Hai khách, hai kết nối database tranh một ghế: một thành công, một 409.
- Hai tiến trình Node độc lập cùng tranh ghế trên một file SQLite: chỉ một đơn và một inventory row được tạo.
- Bỏ qua giá gửi từ frontend; kiểm tra U22 bằng xác minh server và cùng kho ghế Standard.
- Chặn đọc/sửa đơn của người khác.
- Tạo đơn lặp trả cùng đơn; cùng idempotency key với payload khác bị từ chối.
- Báo chuyển khoản chưa phát vé; hai xác nhận thanh toán lặp chỉ tạo một vé cho mỗi ghế; cùng receipt không dùng cho hai đơn.
- Hết hạn giữ ghế, khách khác mua ghế rồi tiền cũ đến: đơn cũ cần đối soát, không phát vé, không lấy ghế đã bán.
- Sai tiền cần đối soát; từ chối/hủy giải phóng ghế đúng luồng.
- Nhân viên cần phân công; sai suất/không tồn tại/hủy/đã dùng được từ chối; quét đồng thời chỉ một lần vào cửa.
- Yêu cầu hoàn chưa đánh dấu đã hoàn; ghi nhận hoàn lặp chỉ một kết quả; hủy vé và giải phóng ghế.
- Không sửa lịch/ghế đã có đơn làm hỏng lịch sử, không tự hạ quyền quản trị.
- Cấp lượt/open/redeem lặp không nhân lượt/quà; chặn quà người khác; hết quà không trừ lượt.
- Nhập demo chỉ lưu trữ, không tạo thêm vé; kiểm tra email sở hữu.
- Tạo/tìm/lọc/phân trang dữ liệu quản trị và nhật ký.
- Database mở lại giữ dữ liệu, integrity/foreign key check sạch; migrate/seed lặp không ghi đè; backup/restore giữ dữ liệu và giữ lại database trước restore.

## Trình duyệt và luồng đầu cuối

Lệnh: `node tests/browser.cjs`, Playwright + Microsoft Edge headless, desktop 1440×1000 và mobile 390×844. **12 kiểm tra browser được ghi nhận thành công, không có JavaScript page error.**

- Giữ danh mục, tìm kiếm, tab phim/concert.
- Đăng ký tài khoản qua form.
- Chọn 2 ghế → mã ALOVE10 → đơn server tính 117.000đ → ảnh QR nguyên bản → báo chuyển khoản chưa có vé.
- Quản trị đăng nhập, đối soát receipt fixture, phát 2 vé.
- Khách tải HTML vé có QR, không chứa email.
- Nhân viên nhập QR token, vào cửa thành công, lần lặp bị từ chối.
- Quản trị cấp lượt miễn phí → khách mở túi → yêu cầu nhận → quản trị bàn giao.
- Quản trị tạo/tìm/sửa/ngừng hoạt động địa điểm, sửa nội dung sự kiện.
- Cập nhật hồ sơ qua API.
- Trang chủ mobile không tràn ngang.
- Đã xem ảnh chụp desktop/mobile để kiểm tra bố cục; nguồn ảnh ngoài/lazy loading có thể chưa tải đủ ở thời điểm screenshot.

Ảnh và JSON báo cáo: `test-results/desktop.png`, `mobile.png`, `transfer.png`, `browser-report.json`. Chúng là kết quả cục bộ, được git ignore; chạy lại sẽ tạo mới.

## Build và kiểm tra mã

`node scripts/build.cjs` kiểm tra cú pháp tất cả file JS/CJS đang dùng và bộ test, kiểm tra tham chiếu file tĩnh và tạo `data/build-manifest.json`. Frontend hiện không cần bước biên dịch/bundler hoặc cài npm.

## Các thao tác vẫn thủ công

Tạo quản trị ban đầu; nhập/xác nhận dữ liệu lịch, địa điểm, sơ đồ và giá kinh doanh; xác minh U22; đối chiếu ngân hàng; chuyển khoản hoàn; cấp lượt hợp lệ; chuẩn bị và bàn giao quà; phân công nhân viên; sao lưu theo lịch do người vận hành thực hiện.

## Chưa tích hợp hoặc chưa kiểm tra

- Chưa đọc ngân hàng tự động, cổng thanh toán/webhook, email/OTP/OAuth, gửi vé qua email hay tự khôi phục mật khẩu. Không có khóa/tài khoản dịch vụ; adapter chuyển khoản và tài liệu tích hợp đã để sẵn.
- QR theo số tiền/nội dung từng đơn đã được bổ sung ở lần cập nhật mới nhất phía trên; dùng thông tin đã giải mã từ ảnh gốc, tạo cục bộ và kiểm tra bằng bộ đọc độc lập. Chưa thử quét bằng ứng dụng ngân hàng trên thiết bị vật lý.
- Camera có mã hỗ trợ trên thiết bị/trình duyệt phù hợp, nhưng chưa quét bằng camera vật lý; đã kiểm tra nhập token/mã thủ công.
- Đã kiểm tra nhiều client/kết nối/tiến trình trên máy hiện tại, chưa kiểm tra qua hai thiết bị vật lý/mạng LAN hoặc HTTPS thực. Có hướng dẫn kết nối chung server; không tự mở firewall/router.
- Chưa thử tải lớn, audit bảo mật độc lập, nhiều máy chủ, phục hồi sau mất điện, nhiều đợt hoàn/hoàn từng vé hoặc bán lượt Blind Box bằng tiền thật.
- Chưa nhập lịch/địa điểm/quà được chủ sở hữu xác nhận để kinh doanh bên ngoài: dữ liệu seed ghi rõ thử nghiệm.
- Chưa đưa lên internet, không đăng ký tên miền/hosting, không billing/trial yêu cầu thẻ. Chi phí tiềm năng sau này: máy chủ/domain/lưu trữ/backup/email/SMS/cổng thanh toán. Không cam kết free tier tồn tại vĩnh viễn.

## Quên mật khẩu — 05/12/2026

- `node --test tests/*.test.cjs` với PostgreSQL cục bộ: **85/85**, không bỏ qua. SQLite và PostgreSQL đều kiểm tra yêu cầu trùng, phản hồi chống dò email, nhập lại mật khẩu quản trị, xác minh chủ tài khoản, token chỉ lưu hash, hết hạn/thu hồi/tài khoản khóa, hai lần reset đồng thời chỉ một thành công, xóa phiên cũ, đăng nhập mật khẩu mới, quyền/Origin/CSRF/rate limit.
- Browser trên PostgreSQL: **35 nhóm kiểm tra**, không có lỗi JavaScript. Luồng khôi phục thực hiện từ giao diện điện thoại → quản trị cấp link → xóa token khỏi URL → nhập lại không khớp → đặt mật khẩu → đăng nhập lại → từ chối dùng lại link.
- `node scripts/check.cjs` và `node scripts/build.cjs`: đạt, 32 tài nguyên. Báo cáo cục bộ trong test-results/recovery-*.
- Không gửi email và không thay mật khẩu tài khoản thật trong kiểm thử.

Kiểm tra online sau triển khai commit `2584a42`: Render báo Live; 3 nhóm kiểm tra HTTPS trên Neon đạt (yêu cầu chung không dò email; phân quyền/nhập lại mật khẩu quản trị/cấp token hash; reset đồng thời/phiên cũ/mật khẩu mới). Tạo và dọn đúng hai tài khoản fixture; số người dùng trước/sau đều 4, không đổi mật khẩu tài khoản thật. Giao diện quản trị online đã hiển thị mục Khôi phục mật khẩu. Báo cáo riêng: `test-results/password-recovery-live.json`.

## Kiểm tra email đăng ký — 05/12/2026

Theo yêu cầu mới, quên mật khẩu báo rõ email chưa đăng ký (404), tài khoản khóa (403); đăng nhập báo riêng email chưa đăng ký, mật khẩu chưa đúng, tài khoản khóa (401), không tạo phiên khi lỗi. Email được trim và chuyển chữ thường. Giữ giới hạn IP/email và xác minh chủ tài khoản trước khi cấp link. Việc phân biệt email này thay thế phản hồi chung của bản 2584a42; không xác minh hộp thư Google. Backend SQLite + PostgreSQL: 85/85 đạt.

Browser PostgreSQL: 35 nhóm đạt, không lỗi JavaScript; nhập email chưa đăng ký ở đăng nhập hiện lỗi rõ, email có tài khoản nhưng sai mật khẩu hiện thông báo mật khẩu, quên mật khẩu từ chối email chưa đăng ký ngay trong form và chấp nhận email viết hoa. Build/check đạt.

## Lọc, ưu đãi, trailer, concert, lịch tuần và phim mẫu — 06/12/2026

Nguyên nhân: catalog lọc chỉ theo ngày đại diện/chuỗi metadata, chưa đối chiếu mọi suất theo cùng địa điểm; lịch mẫu giới hạn ba ngày và giao diện liệt kê toàn bộ suất; movie/concert dùng chung lưới ghế; iframe chỉ đọc tham số v và Referrer-Policy=same-origin làm mất Referer gửi YouTube. Phần thưởng đã chỉ cấp sau settlePayment nhưng chưa có simulator dành cho kiểm thử.

- Backend: **91/91 đạt, không bỏ qua** trên SQLite và PostgreSQL cục bộ. Gồm lọc tương quan ngày/thành phố qua ranh giới năm; seed thêm không đổi đơn có sẵn; trạng thái/tồn khu concert; thanh toán thử đúng chủ đơn/suất mẫu; xác nhận đồng thời không trùng vé/lượt mua; nhận voucher và dùng đúng một lần; chặn simulator ở production/Render/DB cloud/origin công khai.
- Browser hồi quy PostgreSQL: **35 nhóm đạt**, không lỗi JavaScript. Test cập nhật để chọn ngày trước khi chọn suất.
- Browser luồng mới SQLite development: **7 nhóm đạt**; kết hợp và đặt lại bộ lọc; chuyển tuần/ngày trống; chọn vé/phim và mô phỏng thanh toán; nhận lượt → mở túi → áp voucher cho đơn kế tiếp; concert GA đứng + VIP ngồi, không có bắp/nước; mobile 390px không tràn ngang. Tổng 42 nhóm browser. Screenshot experience-*.png và báo cáo experience-browser-report.json.
- Trailer: kiểm thử có kiểm soát IFrame API onError=101 và nút YouTube, kiểm tra request iframe có Referer đúng origin. Đã phát trailer Trại Buôn Người qua YouTube thật, IFrame API báo state=1 và giao diện báo Đang phát trailer (test phát tắt tiếng để đáp ứng autoplay của trình duyệt). Giới hạn nhúng/vùng/tuổi hoặc mạng vẫn phụ thuộc YouTube.
- Build/check đạt, **35 assets**. Không thay đổi schema/migration đã áp dụng. Không có thanh toán tiền thật trong bài kiểm thử.

Triển khai online commit `4f5cf47`: Render Live. Đã sao lưu trước seed; thêm 3 phim hư cấu, 105 suất cho phim có sẵn và 120 suất cho phim mới (225 suất). So sánh hash của từng bản ghi có sẵn trong users/events/venues/rooms/seats/shows/orders/payments/tickets đều giữ nguyên. Báo cáo `test-results/experience-cloud-seed.json`. Ba nhóm kiểm tra HTTPS online đạt: catalog/lịch mới; production chặn API giả lập, đơn held/cancelled không cấp lượt; concert giá/tồn đúng và không có đồ ăn. Chỉ tạo/hủy/dọn đơn fixture, không mô phỏng thanh toán trên production. Trình duyệt online xác nhận kết hợp bộ lọc còn đúng một phim mẫu, đặt lại hoạt động và lịch có đủ 7 ngày. Server phát triển riêng đang chạy ở http://127.0.0.1:4174.

## Bố cục quản trị hai cấp — 06/12/2026

Chỉ sửa frontend: một mục Quản trị cấp 1 ở sidebar trái; 24 chức năng và Cấu hình là cấp 2. Lưới desktop tỷ lệ 1:2; nội dung, thống kê, tìm kiếm/lọc ở bên phải. Có nhãn mục đang chọn, breadcrumb và aria-current. Trong trang quản trị ẩn menu phim/mua vé/ưu đãi và footer khách; logo vẫn về website. Mobile gộp một cột, menu thu gọn, tự đóng sau chọn chức năng. Không xóa tài khoản hoặc sửa database.

Build/check đạt (36 assets). Browser SQLite hồi quy **36 nhóm đạt**, không lỗi JavaScript; đo nội dung/sidebar đúng tỷ lệ 2, duyệt mọi mục quản trị, thử tìm/lọc/trạng thái, mở/đóng menu mobile và kiểm tra không tràn ngang. Screenshot admin-layout-desktop.png và admin-layout-mobile.png.

## Trang mặc định sau đăng nhập quản trị — 06/12/2026

Đăng nhập tài khoản có role admin từ API sẽ mở thẳng #admin / Đơn hàng, ưu tiên trước callback mua vé/hồ sơ. Khi còn phiên hợp lệ, tải lại trang gốc hoặc #discover cũng vào giao diện quản trị. Liên kết đặt lại mật khẩu vẫn ưu tiên mở form reset. Khách hàng và nhân viên giữ luồng trước. Không lưu role trong localStorage hoặc đổi phân quyền backend. Build/check đạt (36 assets); browser SQLite **37 nhóm đạt**, không lỗi JavaScript, có kiểm tra login admin, reload trang gốc/#discover, bố cục sidebar, khách hàng và nhân viên.

## Nút tài khoản góc phải của admin — 06/12/2026

Sửa liên kết account-button: role admin từ phiên API mở #admin, khách hàng tiếp tục mở hồ sơ #account, chưa đăng nhập mở form login. Thêm Đăng xuất vào menu quản trị, xóa phiên qua API và trở lại trang khách. Browser SQLite 38 nhóm đạt, không lỗi JavaScript: bấm nút ngay trong quản trị và từ trang phim đều vào đúng workspace; profile khách vẫn hoạt động; đăng xuất sidebar thành công. Build/check đạt. Không sửa database hoặc quyền backend.

## AloVé admin & thông báo toàn bộ khách — 06/12/2026

- Backend **104/104 đạt, không bỏ qua**, SQLite + PostgreSQL cục bộ: quyền admin/customer, nháp không phát, xác nhận đối tượng, publish lặp chỉ một audit/bản tin, đọc riêng từng user, khách tạo sau, lưu trữ giữ lịch sử; trial open/grant idempotent, không tác động tồn/lượt/quà/voucher/đơn thật, thử nhận một lần và điều kiện giảm giá. API kiểm tra CSRF/Origin. JSONL v2 bảo toàn thông báo/đã đọc, vẫn nhập được v1.
- Browser hồi quy 38 nhóm và luồng mới 7 nhóm đạt (**45 nhóm**), không lỗi JavaScript. Kiểm tra admin xem thử/nhận/quote, menu khả năng, bell chỉ khách, lưu nháp không gửi, hai khách nhận khi publish, trạng thái đọc riêng và sau reload, mobile 390px không tràn. Các thông báo kiểm thử chỉ phát trên server fixture cục bộ, không gửi đến khách thật.
- Build/check **39 assets** đạt. Ảnh admin-alove-preview*.png, admin-announcements.png, notifications-mobile.png và notification-bell-mobile.png; báo cáo notifications-browser-report.json.
- Đã xác minh tài khoản quản trị thật vẫn role admin và có 0 lượt thật; chưa tự cấp lượt, đổi quyền hay mở quà cho tài khoản đó. Sao lưu database online trước migration.

Online commit dccc8d2: Render Live, health 200, migration PostgreSQL 003 áp dụng. Fixture admin được cấp/mở/nhận quà thử riêng, không tạo đơn/voucher/quà/lượt thật; customer bị chặn các API admin. Bản nháp không có trong inbox khách, publish confirmAudience=false bị từ chối. Không publish bản tin nào lên production. Fixture đã dọn, người dùng trước/sau đều 10, tài khoản thực không đổi. Báo cáo notifications-live.json; database đã sao lưu trước migration.

## Phim thật cho Hà Nội & Ninh Bình — 06/12/2026

Đọc dữ liệu hiện tại từ trang Galaxy chính thức của 8 phim, không dùng kết quả cache cũ để nhầm phiên bản Look Back hay đợt chiếu lại Dune. Snapshot metadata/source URL/ngày kiểm tra được lưu trong real-city-films.json; mô tả diễn giải, 8 poster JPEG gốc cục bộ. Kiến Lé không có trailer trong nguồn nên giữ null.

Backend SQLite + PostgreSQL **106/106 đạt, không bỏ qua**. Seed 8 phim thật, 16 phòng, 1920 ghế, 10 sản phẩm thử, lịch hai tuần; chạy lặp không trùng, archive 3 phim hư cấu giữ nguyên đơn đã trả tiền và vé. Browser PostgreSQL luồng thành phố **5 nhóm đạt**, hồi quy **38 nhóm đạt**: mỗi thành phố đúng 8 phim, ảnh tải đủ, lọc 7 ngày, chọn đúng suất Ninh Bình, link nguồn, ghế/bắp nước/checkout, reset và mobile không tràn. Không lỗi JavaScript. Build/check **47 assets** đạt.

Lịch/giá là trải nghiệm riêng của Alove và is_sample=1, không giả vờ lịch vé chính thức của các chuỗi rạp nguồn. Báo cáo real-cities-tests.txt, real-city-browser-report.json; ảnh real-city-hanoi.png, real-city-ninhbinh.png, real-city-mobile.png.

Online a4bdca3: health 200, PostgreSQL. Seed thêm 8 phim, 624 suất, 1920 ghế, 10 món; lưu trữ 3 phim hư cấu. Đối chiếu toàn bộ bản ghi cũ của 13 bảng: không thay đổi, ngoại trừ active=0 của 3 phim hư cấu được quản lý. Đã sao lưu trước seed. Kiểm tra API và trình duyệt trên Render: Hà Nội 8 phim, Ninh Bình 8 phim, đủ 8 poster tải thành công, không lỗi JavaScript. Không tạo đơn, xác nhận tiền hoặc phát thông báo trên production. Báo cáo real-city-cloud-seed.json và real-city-live.json.

## Đồng bộ thời gian & concert Hà Nội, Ninh Bình — 06/12/2026
108/108 kiểm thử backend SQLite + PostgreSQL đạt, không bỏ qua. Kiểm tra ranh giới ngày khởi chiếu 00:00 giờ Việt Nam, phim chưa chiếu có suất nhập sai vẫn bị chặn, nguồn cũ quá ngày không còn phân loại sắp chiếu, concert hết vé/kết thúc/reference bị chặn, hết tháng 12 không kéo lịch, giữ nguyên đơn cũ và seed lặp không trùng. Browser mới: mỗi thành phố 8 phim đang mở lịch, 1 phim sắp chiếu khóa mua, 2 concert/show (1 tham khảo và 1 lịch thử); chọn lịch đúng thành phố, mobile 390px không tràn, không lỗi JavaScript. Ảnh seasonal-hanoi.png/seasonal-ninhbinh.png/seasonal-mobile.png.

Hồi quy browser PostgreSQL 38 nhóm đạt. Render dc782a9 Live; seed online thêm 5 bản ghi (1 phim sắp chiếu, 4 concert/show), 14 suất thử đúng lịch tháng 12, đóng đặt mới 10 concert cũ đã qua ngày. Đã sao lưu trước seed và đối chiếu bản ghi users/orders/order_items/payments/tickets/shows/inventory/announcements cũ không đổi. Kiểm tra trình duyệt trên bản online: mỗi thành phố 8 phim đang mở lịch, 1 phim sắp chiếu chưa mở bán, 2 concert/show, suất đúng thành phố; mobile không tràn, không lỗi JavaScript. Không tạo đơn, thanh toán hoặc thông báo production. Báo cáo seasonal-cloud-seed.json và seasonal-live.json.

## Sơ đồ địa điểm concert/show — 06/12/2026
111/111 backend SQLite + PostgreSQL đạt, không bỏ qua. Kiểm tra hình khối trong biên 100%, tier duy nhất, 11 hạng Mỹ Đình/10 hạng KOSMIK/3 hạng ngồi Thủy Đình/4 trạm Thung Nham; nâng cấp không đổi suất có đơn đã thanh toán, snapshot/vé/ghế cũ nguyên vẹn; chạy lặp không trùng; hai khu Mây đứng + Con Cò ngồi tính server 2,8 triệu, yêu cầu trùng không thêm đơn và ghế đã giữ không bị giữ lại. Không mở bán KOSMIK hay Thung Nham.

Browser mới 5 nhóm đạt: sơ đồ công khai bốn chương trình, bấm hình khối/chú giải xem vị trí, nguồn mở đúng, chọn nhiều khu đứng/ngồi không mất lựa chọn, tạo đơn thử 2,8 triệu từ server, mobile 390px không tràn và giữ vị trí kéo ngang sau đổi khu, không lỗi JavaScript. Báo cáo venue-layout-browser.json, venue-layout-tests.txt; ảnh venue-map-*.png.

Render 99ba71d Live; đã sao lưu trước seed. Online bổ sung 4 hồ sơ mặt bằng, 192 vị trí thử; nâng cấp 14 suất chưa có đơn sang phòng layout-v1. Đối chiếu users/orders/order_items/payments/tickets/inventory/seats/announcements cũ không đổi; suất đã có đơn không thay đổi. Browser online mở và tương tác đủ 4 sơ đồ (11/10/3/4 khu hoặc trạm), mobile không tràn, không lỗi JavaScript; API giá/tier mới đúng 11 và 3 hạng. Không tạo đơn hoặc xác nhận tiền trên production. Báo cáo venue-layout-cloud-seed.json và venue-layout-live.json. Hồi quy browser PostgreSQL 38 nhóm đạt.
