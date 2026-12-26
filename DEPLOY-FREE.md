# Alove trên Render Free + Neon Free

## Bản đã triển khai ngày 05/12/2026

- Website: **https://alove-preview.onrender.com**.
- Render: [alove-preview](https://dashboard.render.com/web/srv-dc9thodg1s2s739tkr80), Node 24, **Free $0/tháng**, Singapore, deploy ứng dụng commit `f1a0436`, auto-deploy Off.
- Neon: [alove-preview](https://console.neon.tech/app/projects/sparkling-recipe-51084458), **Free**, Singapore, branch `production`, PostgreSQL **18** (mặc định onboarding của tài khoản; schema và luồng thực đã chạy được).
- Mã nguồn: [Hochien36/alove-preview](https://github.com/Hochien36/alove-preview/tree/codex/render-neon-free), repository **riêng tư**.
- Đã nhập snapshot: 2 người dùng, 5 đơn, 3 vé; giữ source SQLite và có bản backup cloud sau khi kiểm tra. Tài khoản/mật khẩu hash cũ được giữ, phiên đăng nhập phải tạo lại trên URL mới. Không tạo mật khẩu quản trị công khai.
- Đã chạy 7 nhóm kiểm tra qua HTTPS/Neon thật với tài khoản fixture có mật khẩu ngẫu nhiên: đăng ký/phân quyền, U22, tranh ghế, bắp nước, đối soát thủ công lặp, hoàn yêu cầu/từ chối, soát vé đồng thời, nhận đồ một lần, Blind Box lặp và bảng quản trị. Không chuyển tiền thật. Đã dọn fixture và hoàn lại tồn kho thử, số người dùng/đơn/vé quay về 2/5/3.

Các hướng dẫn bên dưới mô tả cách tạo lại/khôi phục. Không chạy lại import vào database hiện có. Đừng đưa URL database hoặc khóa vào chat/git. Thanh toán tự động chưa bật; tất cả lịch hiện là thử nghiệm. Bản localhost cũ không tự đồng bộ với link online.

Đây là cấu hình **chạy thử online**, không bảo đảm uptime/phản hồi tức thời để bán vé thật. Render Free ngủ sau 15 phút không có truy cập, có cold start và giới hạn tài nguyên. Neon Free có quota compute/lưu trữ; không mặc định free tier tồn tại mãi. Không mua tên miền, không tạo Render Postgres/disk có phí, không bật billing hoặc nhập thẻ. Nếu dashboard không cho tiếp tục ở gói Free, dừng để chủ tài khoản quyết định.

## Đã chuẩn bị

- `render.yaml`: một Node Web Service, `plan: free`, không có database/disk/cron trả phí, tắt tự deploy sau mỗi commit.
- `DATABASE_URL` chọn PostgreSQL; thiếu URL thì cloud startup từ chối chạy, không dùng SQLite trên ổ tạm Render.
- Dùng chung nghiệp vụ với bản SQLite; PostgreSQL có migration, khóa transaction và ràng buộc dữ liệu.
- Neon URL được giữ trong Environment của Render và `.env.cloud.local` trên máy nếu cần nhập/sao lưu; không đưa vào frontend, git hay chat.
- Origin trên Render tự lấy từ `RENDER_EXTERNAL_URL`, cookie Secure. Payment vẫn `manual_bank_transfer`, chưa bật webhook tự động.

## 1. Neon

Đăng nhập `console.neon.tech`, tạo project gói **Free**, tên gợi ý `alove-preview`, PostgreSQL 17, vùng AWS Singapore nếu Free có lựa chọn đó. Database/branch đích phải trống. Không chọn Launch/Scale hoặc trial yêu cầu thanh toán. Nếu vùng khả dụng khác, chọn Render ở vùng gần nhất có Free và kiểm tra lại độ trễ.

Lấy connection string từ nút Connect. Sao chép `.env.cloud.local.example` thành `.env.cloud.local`, thay placeholder bằng URL thật (chỉ URL, không có `psql '...'`). Không gửi URL vào chat. HTTPS/TLS của kết nối PostgreSQL từ xa luôn xác minh chứng chỉ; không dùng `rejectUnauthorized:false`.

## 2. Chuyển dữ liệu

Ngừng nhận đơn mới trên bản nguồn trong thời điểm chuyển chính thức; tạo backup SQLite nhất quán, rồi xuất từ **file backup**, không sửa/xóa database nguồn. Ví dụ chạy tại thư mục dự án:

```powershell
.\alove.cmd backup backups/before-cloud.sqlite
.\alove.cmd cloud-data export-sqlite backups/before-cloud.sqlite backups/before-cloud.jsonl
.\alove.cmd cloud-data import backups/before-cloud.jsonl
```

Tên file phải mới: công cụ không ghi đè. Import áp dụng schema PostgreSQL, kiểm tra checksum/cấu trúc/số bản ghi và foreign keys, nhập cùng transaction. Đích có dữ liệu sẽ bị từ chối, không upsert/xóa để ép nhập. Nếu nhập nhầm đích hoặc cần thử lại, tạo branch/database trống mới. Password hash, đơn, vé/token, dữ liệu quà, audit và hồ sơ U22 được giữ; phiên đăng nhập và giới hạn thử đăng nhập không chuyển sang cloud. Đăng nhập lại bằng tài khoản hiện có.

File JSONL chứa thông tin riêng tư và hash mật khẩu, cần bảo vệ như database. Backup và `.env.cloud.local` được git ignore. Nếu chỉ muốn demo từ đầu, có thể để `SEED_DEMO=true` trên Render, nhưng **không làm vậy trước khi nhập database cũ**; đích đã seed không còn là đích trống. Không có admin/mật khẩu mặc định.

Chỉ khi chưa nhập tài khoản quản trị nào, tạo quản trị an toàn từ máy cục bộ:

```powershell
.\alove.cmd cloud-admin EMAIL-QUAN-TRI
```

Lệnh dùng `.env.cloud.local`, hỏi mật khẩu ẩn như bản local và từ chối nếu chưa có DATABASE_URL. Không đặt mật khẩu trong GitHub/Render blueprint.

## 3. GitHub và Render

Đưa **mã nguồn** lên repository GitHub riêng tư; loại `.env`, `.env.cloud.local`, `data`, `backups`, `test-results`, thư mục tool/runtime và `node_modules`. Tài khoản GitHub/Render/Neon do chủ dự án đăng nhập; nếu xuất hiện OAuth cấp quyền, chỉ cấp repository cần deploy nếu dashboard hỗ trợ.

Render → New → Blueprint, chọn repository/branch chứa `render.yaml`. Hoặc tạo Web Service thủ công với đúng cấu hình tương đương:

| Mục | Giá trị |
|---|---|
| Runtime | Node |
| Instance | **Free** |
| Node | 24 |
| Build | `npm ci --ignore-scripts --no-audit --no-fund && npm run build` |
| Start | `node scripts/cloud-start.cjs` |
| Health check | `/api/health` |
| DATABASE_URL | URL Neon thật — điền bằng secret Environment |
| COOKIE_SECURE | `true` |
| PAYMENT_PROVIDER | `manual_bank_transfer` |
| SEED_DEMO | `false` nếu đã nhập dữ liệu |

Render tự cấp `PORT` và URL HTTPS `*.onrender.com`; app bind `0.0.0.0`. Không đặt PUBLIC_ORIGIN thành localhost. Nếu có PUBLIC_ORIGIN tùy chỉnh thì phải đúng origin HTTPS đang dùng. Không dùng Render Postgres Free cho dữ liệu lâu dài vì gói này có thời hạn riêng; ở cấu hình này database là Neon.

Alove Preview tự bổ sung lịch thử nghiệm vào đầu ngày theo giờ Việt Nam, với ba khung giờ và 14 ngày đầy đủ phía trước. Lịch thử nghiệm dùng cho phim thuộc mục đang chiếu, concert còn hoạt động trong thời gian công bố và concert hư cấu do Alove tạo. Luồng chỉ thêm suất, giữ các suất đã có và lịch sự kiện đã kết thúc hoặc chỉ để tham khảo.

## 4. Xác nhận sau deploy

Kiểm tra `/api/health`: database `postgres`, payment provider thủ công, autoConfirmationConfigured `false`. Kiểm tra danh mục, đăng nhập admin, số lượng đơn/vé so với snapshot nhập, tạo tài khoản fixture và luồng đặt/đối soát/nhận vé/soát vé trên dữ liệu thử nghiệm. Kiểm tra điện thoại, HTTPS/Secure cookie/Origin, restart/redeploy vẫn giữ dữ liệu. Không chuyển tiền thật cho lịch thử nghiệm, không dùng giấy tờ thật để test.

Từ khi chuyển chính thức, mọi thiết bị dùng **cùng URL online**. Bản localhost SQLite cũ là bản riêng, không tự đồng bộ dữ liệu phát sinh với Neon. Không chia đôi việc nhận đơn giữa hai database.

## Sao lưu và khôi phục

```powershell
.\alove.cmd cloud-data backup backups/cloud-snapshot.jsonl
```

Khôi phục bằng `cloud-data import` vào database/branch PostgreSQL **trống** sau khi đổi DATABASE_URL cục bộ đến đích mới, kiểm tra số lượng và nghiệp vụ, rồi mới đổi DATABASE_URL Render. Không xóa đích cũ để ép khôi phục. Có snapshot công cụ không đồng nghĩa đã có lịch sao lưu: bản này chưa tự tạo cron cloud hoặc trả phí backup. Có thể dùng công cụ PostgreSQL chuẩn khi đã tự cài và xác nhận quyền/chi phí lưu trữ.

## Giới hạn kỹ thuật của bản Free preview

Adapter dùng thư viện MIT `pg` trong worker, một connection hoạt động mỗi instance; các query đi qua giao diện đồng bộ để tái sử dụng toàn bộ nghiệp vụ hiện có. Transaction giữ nguyên connection và dùng advisory lock theo transaction để bảo toàn mô hình single writer. Thiết kế này **tuần tự hóa xử lý, không phù hợp tải cao**; độ trễ mạng cộng dồn qua các query và có thể làm các yêu cầu khác chờ. Chưa load test trên Neon/Render thực. Trước bán vé quy mô lớn cần DAL bất đồng bộ, khóa chi tiết, pool/tuning và kiểm thử tải phù hợp.

Pool bỏ connection idle và có thể tạo lại; không tự retry lệnh ghi không rõ kết quả commit. Khách/webhook phải dùng idempotency như trước. Không thêm ping để né cơ chế sleep/quota. PostgreSQL giữ dữ liệu khi app Render ngủ, nhưng hết quota dịch vụ vẫn có thể tạm dừng. Bảo vệ tài khoản dịch vụ và theo dõi usage; không tự nâng gói.

`server/postgres-migrations/001_baseline.sql` tương đương SQLite 001–006. Migration đã áp dụng có checksum, không sửa lại file cũ; thay schema phải bổ sung migration PostgreSQL mới song song SQLite. Script generate baseline chỉ dành cho phát triển baseline trước khi áp dụng, không phải cơ chế tự đồng bộ schema production.

Nguồn: [Render Free](https://render.com/docs/free), [Render Blueprint](https://render.com/docs/blueprint-spec), [Neon Free](https://neon.com/pricing), [Neon connection](https://neon.com/docs/connect/connect-from-any-app).
