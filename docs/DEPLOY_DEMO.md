# Deploy bản demo lên Render

Deploy hai dịch vụ từ fork GitHub của bạn: Web Service cho API và Static Site cho giao diện. Người xem chỉ cần URL Static Site.

## 1. Web Service (API)

Tạo **New → Web Service**, chọn fork `giahungha2005-maker/TechMobile`, nhánh `main`.

- Build command: `npm ci && npm run prepare:demo-db`
- Start command: `npm run server`
- Environment:
  - `HOST`: `0.0.0.0`
  - `DB_FILE`: `db.demo.json`
  - `CORS_ORIGIN`: `*` (phù hợp demo; có thể giới hạn theo URL giao diện sau)
  - `DEMO_ADMIN_PASSWORD`: mật khẩu Admin riêng, ít nhất 12 ký tự

Render sẽ tạo URL API, ví dụ `https://techmobile-api.onrender.com`. Dữ liệu demo được tạo từ catalog trong `db.json`, nhưng tài khoản, đơn hàng, đánh giá, IMEI và ID máy được thay bằng dữ liệu tổng hợp. `db.json` local không bị sửa. Không đưa file `db.demo.json` được tạo ra vào Git. Mỗi lần tạo seed, script yêu cầu mật khẩu Admin từ biến `DEMO_ADMIN_PASSWORD`.

Tài khoản demo:

- Admin: `admin` / mật khẩu đã đặt riêng trong Render (`DEMO_ADMIN_PASSWORD`)
- Khách hàng: `hung1` / `12345678`

Gói không có persistent disk có thể mất dữ liệu ghi mới khi redeploy hoặc filesystem bị thay mới; việc đó chấp nhận được cho demo tạm thời.

## 2. Static Site (giao diện)

Tạo **New → Static Site**, chọn cùng fork và nhánh `main`.

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Environment variable `VITE_API_URL`: URL Web Service ở bước 1
- Rewrite rule: source `/*`, destination `/index.html`, action `Rewrite` (HTTP 200)

Sau khi deploy, mở URL Static Site để thử sản phẩm và đăng nhập bằng tài khoản demo. Không dùng tài khoản hoặc dữ liệu thật cho bản public.
