# Hướng dẫn deploy MK eAI miễn phí (Neon + Render)

Tài liệu này hướng dẫn đưa ứng dụng **MK eAI** lên mạng hoàn toàn miễn phí (không cần thẻ thanh toán) để bất kỳ ai có trình duyệt đều dùng được:

- **Cơ sở dữ liệu PostgreSQL:** [Neon](https://neon.tech) (gói Free, 0,5 GB, không tự xóa sau 30 ngày).
- **Máy chủ ứng dụng (React + FastAPI + XGBoost/K-Means + Nginx):** [Render](https://render.com) (gói Free Web Service Docker, kết nối trực tiếp GitHub, tự cấp HTTPS).

---

## Bước 1: Tạo PostgreSQL miễn phí trên Neon và nạp dữ liệu mẫu

1. Truy cập **https://neon.tech** → đăng nhập bằng GitHub → **Create Project**:
   - **Project name:** `mk-eai`
   - **Postgres version:** **17**
   - **Region:** **AWS Asia Pacific (Singapore)**
2. Bấm **Connect** → copy **Connection string**.
3. Mở PowerShell tại thư mục dự án và nạp tệp `database/MK-eAI-demo-database.sql` (giữ dấu nháy đơn `'...'` quanh chuỗi kết nối):
   ```powershell
   psql 'DAN_CHUOI_KET_NOI_NEON_VAO_DAY' -f database\MK-eAI-demo-database.sql
   ```

---

## Bước 2: Đẩy cấu hình Docker lên GitHub

Mở PowerShell tại thư mục dự án và chạy:

```powershell
git add Dockerfile .dockerignore deploy scripts/run_production.py docs/HUONG_DAN_DEPLOY.md
git commit -m "Add Docker deployment config for Render and Neon"
git push origin main
```

---

## Bước 3: Deploy miễn phí trên Render (không cần thẻ)

1. Truy cập **https://render.com** → đăng nhập bằng tài khoản **GitHub** của bạn.
2. Ở góc trên bên phải bấm **+ New** → chọn **Web Service**.
3. Chọn kho GitHub **`TRANMINHKY708/BaoCaoDoAnTotNghiep`** → bấm **Connect**.
4. Điền cấu hình:
   - **Name:** `mk-eai` (link web của bạn sẽ là `https://mk-eai.onrender.com` hoặc tên tương ứng bạn đặt)
   - **Region:** **Singapore**
   - **Branch:** `main`
   - **Language / Runtime:** **Docker** (Render tự nhận `Dockerfile` ở thư mục gốc)
   - **Instance Type:** chọn **Free** (\$0/month)
5. Kéo xuống phần **Environment Variables** → bấm **Add Environment Variable**:
   - **Biến 1 (bắt buộc):**
     - Key: `DATABASE_URL`
     - Value: dán chuỗi kết nối Neon từ Bước 1 (hệ thống tự đổi `postgresql://` sang `postgresql+psycopg://`).
   - **Biến 2 (tùy chọn — bật Trợ lý AI):**
     - Key: `GEMINI_API_KEY`
     - Value: khóa tạo tại https://aistudio.google.com.
   > Không cần khai báo `ACCOUNTS_ALLOWED_HOSTS` hay `SECURITY_CORS_ORIGINS`: tệp `scripts/run_production.py` tự động nhận tên miền `*.onrender.com` từ biến `RENDER_EXTERNAL_HOSTNAME` của Render.
6. *(Khuyên làm)* Mở mục **Advanced** → đặt **Health Check Path** là `/healthz`.
7. Bấm **Deploy Web Service** và đợi khoảng 3–5 phút để Render build Docker lần đầu. Khi trạng thái chuyển sang **Live** (màu xanh) là xong!

---

## Bước 4: Kiểm tra và bảo mật trước khi chia sẻ link

1. Mở link `https://<ten-service>.onrender.com` hiển thị ở góc trên bên trái trang Render.
2. Đăng nhập thử bằng tài khoản mẫu:
   - `minhky` / `Admin@2026` (Admin)
   - `operator1` / `Operator@2026` (Operator)
   - `viewer1` / `Viewer@2026` (Viewer)
3. **Đổi mật khẩu Admin ngay:** Vào mục đổi mật khẩu để đổi mật khẩu của `minhky`. Khi gửi link cho mọi người dùng thử, chỉ nên cung cấp tài khoản `viewer1` hoặc `operator1`.

---

## Lưu ý về gói Free của Render
- Nếu **15 phút** không có ai truy cập, Render Free sẽ tạm ngủ; lần mở lại đầu tiên sẽ chờ khoảng **30–60 giây** để khởi động lại.
- Gói Free có **512 MB RAM**: các tính năng xem dashboard, dự đoán đơn lẻ/theo danh sách, What-if, phân khúc, xuất PDF/Excel chạy ổn; nếu nhập CSV quá lớn (hàng nghìn dòng cùng lúc) có thể bị thiếu RAM.
- Mỗi lần bạn `git push` lên GitHub, Render sẽ **tự động build và cập nhật web** luôn.
