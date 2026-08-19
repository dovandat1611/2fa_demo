# 2FA Login Project

Đăng nhập 2 lớp: mật khẩu (bcrypt) + mã OTP gửi qua email (Nodemailer/Gmail). Có quản lý vai trò cho admin và chức năng quên mật khẩu qua email.

## Cài đặt

```bash
npm install
```

## Cấu hình Gmail App Password

1. Bật xác minh 2 bước cho tài khoản Gmail tại https://myaccount.google.com/security
2. Tạo App Password tại https://myaccount.google.com/apppasswords (chọn app "Mail")
3. Copy `.env.example` thành `.env` và điền:
   - `EMAIL_USER`: địa chỉ Gmail
   - `EMAIL_PASS`: chuỗi App Password 16 ký tự (không phải mật khẩu Gmail thường)
   - `SESSION_SECRET`: một chuỗi bí mật ngẫu nhiên bất kỳ

```bash
cp .env.example .env
```

## Chạy dự án

```bash
npm start
```

Mở trình duyệt tại http://localhost:3000

## Deploy lên Vercel (free)

Vercel chạy Express app dưới dạng **serverless function** — mỗi request có thể được xử lý bởi một instance khác nhau, không có RAM/đĩa dùng chung giữa các request. App đã điều chỉnh 2 điểm để tương thích:

- **Session đăng nhập + mã OTP/PIN đang chờ xác nhận**: lưu trực tiếp trong cookie đã ký (`cookie-session`), không cần server nhớ gì cả — OTP/PIN chỉ lưu dạng **hash** trong cookie (không phải giá trị thật) để tránh lộ mã qua DevTools.
- **Gửi email**: vẫn dùng Nodemailer + Gmail App Password như cũ — Vercel không chặn cổng SMTP như Render.

**Danh sách user**: `utils/db.js` hỗ trợ 2 chế độ lưu trữ:

- **Có khai báo `SUPABASE_URL` + `SUPABASE_SERVICE_KEY`** → đọc/ghi qua [Supabase](https://supabase.com) (Postgres free tier) — **bền vững thật**, có dashboard web để bạn tự xem/sửa bảng `users` trực tiếp nếu cần, không chỉ qua app. Đây là cấu hình khuyến nghị khi deploy Vercel.
- **Không khai báo 2 biến đó** → tự ghi sang `os.tmpdir()` (`/tmp` trên Vercel) khi phát hiện biến `VERCEL` — không bị crash, nhưng **không bền vững** (mất khi cold start mới). Chỉ nên dùng nếu không muốn tạo thêm tài khoản Supabase, chấp nhận data demo tạm thời.

### Bước 1: Tạo Supabase (free, lưu user bền vững — khuyến nghị)

1. Vào [supabase.com](https://supabase.com) → **Sign Up** (có thể dùng GitHub) → **New Project** (chọn tên bất kỳ, đặt 1 database password bất kỳ — chỉ dùng nội bộ Supabase, không phải mật khẩu app của bạn), chọn region gần bạn, free tier không cần thẻ tín dụng.
2. Đợi project khởi tạo xong (khoảng 1-2 phút) → vào tab **SQL Editor** (menu trái) → **New query** → dán đoạn SQL sau và bấm **Run**:

   ```sql
   create table users (
     id bigint generated always as identity primary key,
     name text not null,
     email text not null unique,
     password_hash text not null,
     role text not null default 'user',
     created_at timestamptz not null default now()
   );
   ```

3. Vào **Project Settings** (icon bánh răng) → **API** → copy 2 giá trị:
   - **Project URL** → đây là `SUPABASE_URL`
   - **service_role key** (mục "Project API keys", **không phải** `anon`/`public` key) → đây là `SUPABASE_SERVICE_KEY`. Key này có toàn quyền, giữ bí mật, chỉ set trong biến môi trường server, không lộ ra frontend.

### Bước 2: Import project vào Vercel

1. **Tạo Gmail App Password** (nếu chưa có, xem mục "Cấu hình Gmail App Password" ở trên) — cần sẵn 2 giá trị: địa chỉ Gmail và chuỗi App Password 16 ký tự.
2. Vào [vercel.com](https://vercel.com) → **Sign Up / Log In** bằng tài khoản GitHub.
3. **Add New** (góc trên phải) → **Project**.
4. Ở danh sách "Import Git Repository", tìm và chọn repo `2fa_demo` (nếu chưa thấy, bấm **Adjust GitHub App Permissions** để cấp quyền cho Vercel đọc repo đó).
5. Ở màn "Configure Project": **không cần sửa gì** ở Build/Output settings (Vercel tự đọc `vercel.json` đã có sẵn trong repo). Mở rộng mục **Environment Variables** và thêm 5 biến sau (Name / Value):
   - `EMAIL_USER` → địa chỉ Gmail của bạn
   - `EMAIL_PASS` → chuỗi App Password 16 ký tự (không phải mật khẩu Gmail thường)
   - `SESSION_SECRET` → gõ 1 chuỗi bất kỳ, ngẫu nhiên, đủ dài (ví dụ 32 ký tự tuỳ ý)
   - `SUPABASE_URL` → từ Bước 1.3
   - `SUPABASE_SERVICE_KEY` → từ Bước 1.3
6. Bấm **Deploy**, đợi build xong (khoảng 30-60 giây) → Vercel trả về URL dạng `https://<ten-project>.vercel.app`.
7. **Kiểm tra thử ngay**: mở URL đó → vào `/register.html` → đăng ký 1 tài khoản test → kiểm tra email có nhận được OTP không → đăng nhập lại bằng tài khoản đó để xác nhận toàn bộ luồng OTP hoạt động. Vào Supabase → **Table Editor** → bảng `users` để xác nhận tài khoản vừa đăng ký đã nằm trong đó.
8. Nếu bước 7 báo lỗi, vào **Vercel Dashboard → chọn project → tab Logs**, thử đăng ký lại 1 lần để lỗi xuất hiện trong log, copy nguyên văn dòng lỗi gửi lại cho tôi để chẩn đoán tiếp.

**Về sau mỗi khi tôi push code mới lên GitHub, Vercel tự động deploy lại — không cần lặp lại các bước trên, chỉ cần đợi build xong.**

Muốn chạy `npm run create-admin` để tạo/nâng quyền admin trên data thật (không phải local) thì thêm `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` (giống trên) vào `.env` ở máy local, để script trỏ đúng vào project Supabase đang dùng trên Vercel.

## Giao diện

Toàn bộ giao diện là CSS thuần tự viết (`public/css/style.css`), không phụ thuộc thư viện/framework ngoài nào — không cần build step, không cần CDN. File CSS định nghĩa design system riêng (biến màu, spacing, bo góc trong `:root`) dùng chung cho card, form, button, alert, table, modal trên mọi trang.

## Luồng nghiệp vụ chi tiết

### 1. Đăng ký tài khoản — bcrypt hash mật khẩu như thế nào

`register.html` gửi `POST /api/register` với `{name, email, password}` (plain text, chỉ an toàn khi qua HTTPS). Server kiểm tra hợp lệ, kiểm tra email đã tồn tại chưa, rồi hash mật khẩu (`server.js`, route `/api/register`):

```js
const passwordHash = await bcrypt.hash(password, SALT_ROUNDS); // SALT_ROUNDS = 10
```

Bcrypt hoạt động như sau:

1. **Sinh salt ngẫu nhiên** riêng cho mỗi lần hash. Nhờ vậy 2 người dùng cùng mật khẩu `"123456"` sẽ ra 2 hash khác nhau hoàn toàn → chống rainbow table.
2. **Trộn salt vào mật khẩu** rồi chạy thuật toán Blowfish lặp `2^10 = 1024` vòng (do `SALT_ROUNDS = 10`). Càng nhiều vòng lặp càng chậm → cố tình làm brute-force tốn thời gian.
3. Kết quả là một chuỗi duy nhất, ví dụ:

   ```
   $2b$10$mAdJZAu/zuGiQUQ1pPI9OuqfwnpZV7KcMbn50k9FeOty9yZ25..Sq
   ```

   `$2b$` = phiên bản thuật toán, `10` = số rounds, 22 ký tự tiếp theo là **salt** (nhúng sẵn trong chuỗi, không cần lưu riêng), phần còn lại là **hash**.
4. Đây là hash **một chiều** — không có phép toán nào đảo ngược ra mật khẩu gốc. Server chỉ lưu chuỗi hash này vào `database.json`, không bao giờ lưu mật khẩu thật.

### 2. Đăng nhập — mật khẩu được kiểm tra như thế nào

Route `/api/login` không hash lại rồi so sánh 2 chuỗi hash (vì salt ngẫu nhiên mỗi lần khiến 2 lần hash cùng 1 mật khẩu ra kết quả khác nhau). Thay vào đó dùng:

```js
const passwordOk = await bcrypt.compare(password, user.passwordHash);
```

`bcrypt.compare` đọc salt + số rounds có sẵn trong `user.passwordHash` đã lưu, dùng đúng salt đó hash lại mật khẩu vừa nhập, rồi so sánh với hash đã lưu. Sai email hoặc sai mật khẩu đều trả về cùng thông báo lỗi chung `"Email hoac mat khau khong dung"` — để kẻ tấn công không biết được email nào đã tồn tại trong hệ thống.

### 3. Gửi OTP qua email

Nếu mật khẩu đúng, server **chưa cho đăng nhập ngay**:

```js
const otp = generateOtp();                            // sinh số ngẫu nhiên 6 chữ số
req.session.otpChallenge = {                           // luu vao cookie session (da ky, khong phai RAM server)
  email, otpHash: hashCode(otp), expiresAt, attempts: 0, lastSentAt,
};
await sendOtpEmail(user.email, otp);                   // gui email qua Gmail SMTP (Nodemailer)
```

- Thử thách OTP (`otpChallenge`) lưu trong **cookie session đã ký** (`cookie-session`) chứ không phải RAM/`Map` của server — vì trên Vercel mỗi request có thể chạy ở instance khác nhau, không có RAM chung. Cookie tự đóng vai trò "nơi lưu tạm" đi theo đúng trình duyệt đã yêu cầu OTP.
- **Không lưu mã OTP dạng thô vào cookie** — cookie chỉ được *ký* (chống giả mạo) chứ không *mã hóa*, ai mở DevTools → Application → Cookies cũng đọc được nội dung nếu để thô. Server chỉ lưu `otpHash = sha256(otp + SESSION_SECRET)`; lúc xác thực sẽ hash lại mã người dùng nhập và so với `otpHash`, không bao giờ so sánh/lưu OTP thật.
- `sendOtpEmail` (trong `utils/mailer.js`) dùng Nodemailer kết nối SMTP tới Gmail bằng `EMAIL_USER`/`EMAIL_PASS` (App Password) trong `.env`, gửi mail thay bạn.
- Response trả về cho frontend chỉ có `{message, email}` — **không bao giờ trả OTP về client**, vì nếu trả về thì ai mở DevTools/Network tab cũng đọc được mã, phá vỡ mục đích gửi qua email riêng.

### 4. Xác thực OTP (accept) như thế nào

Route `/api/verify-otp` đọc `req.session.otpChallenge` và kiểm tra tuần tự, dừng ở điều kiện đầu tiên sai:

1. **Có challenge không, đúng email không?** — chưa từng login/request OTP (hoặc mở từ trình duyệt khác) thì không có gì để so sánh.
2. **Còn hạn không?** — so `Date.now()` với `expiresAt` (= lúc gửi + 5 phút). Hết hạn thì xoá challenge, bắt xin mã mới.
3. **Có bị brute-force không?** — đếm `attempts`, quá 5 lần sai thì xoá challenge, chặn luôn (chống dò 6 chữ số bằng thử liên tục).
4. **Mã có khớp không?** — hash mã vừa nhập rồi so với `otpHash` đã lưu. Sai thì tăng `attempts` và trả lỗi.

Qua cả 4 bước: xoá `otpChallenge` khỏi session (dùng 1 lần, không tái sử dụng), rồi:

```js
req.session.userEmail = email;
```

`cookie-session` không tạo session ID tra cứu phía server — toàn bộ `{userEmail}` được ký (HMAC bằng `SESSION_SECRET`) và lưu trực tiếp trong cookie `httpOnly` gửi về trình duyệt (không chứa mật khẩu hay dữ liệu nhạy cảm, chỉ email). Từ đó, mọi request sau (`GET /api/me`) trình duyệt tự đính kèm cookie, server đọc thẳng từ cookie để biết bạn là ai mà không cần tra cứu gì thêm — cách này không cần server nhớ trạng thái, phù hợp chạy trên serverless (Vercel).

Response của `/api/verify-otp` còn trả kèm `role` của tài khoản, để frontend biết nên điều hướng đi đâu (xem mục 5).

### 5. Admin đăng nhập vào thẳng trang quản trị

`public/js/verify-otp.js` đọc `data.role` trả về từ bước xác thực OTP:

```js
window.location.href = data.role === 'admin' ? 'admin.html' : 'dashboard.html';
```

Tài khoản `role === 'admin'` sau khi xác thực OTP thành công sẽ vào thẳng `admin.html` (bỏ qua `dashboard.html`); tài khoản `user` thường vẫn vào `dashboard.html` như cũ. Admin vẫn có nút "Về trang chủ" trên `admin.html` để quay lại `dashboard.html` nếu cần.

### 6. Quản lý vai trò người dùng (đổi role)

`admin.html` hiển thị bảng người dùng (`GET /api/admin/users`, yêu cầu qua middleware `requireAdmin`), mỗi dòng có 1 dropdown chọn vai trò. Khi đổi, `public/js/admin.js` gọi:

```
POST /api/admin/users/role   body: { email, role }
```

Server (`server.js`) kiểm tra tuần tự:

1. `role` phải là `'user'` hoặc `'admin'`.
2. **Không cho tự đổi vai trò của chính mình** — tránh admin tự khóa quyền admin của bản thân do bấm nhầm. Dropdown của dòng chính mình cũng bị vô hiệu hóa (disabled) sẵn ở giao diện.
3. Tài khoản đích phải tồn tại.

Nếu hợp lệ, ghi đè `role` trong `database.json` qua `writeUsers`. Đây là thay đổi tức thời — không cần đăng xuất/đăng nhập lại, vì `requireAdmin`/`requireAuth` luôn đọc lại `role` mới nhất từ file mỗi request (không cache trong session).

### 7. Quên mật khẩu — đặt lại qua mã PIN gửi email

Luồng độc lập với OTP đăng nhập, dùng chung cơ chế (session cookie đã ký, mã lưu dạng hash) nhưng lưu ở key riêng `req.session.resetChallenge` để không đụng `otpChallenge`:

```
forgot-password.html (nhập email)
  -> POST /api/forgot-password { email }
     - kiem tra email co ton tai khong (404 neu khong)
     - sinh ma PIN 6 so, luu req.session.resetChallenge = { pinHash, expiresAt, attempts, lastSentAt }
     - gui email qua sendResetPinEmail (utils/mailer.js)
  -> chuyen sang reset-password.html

reset-password.html (nhap PIN + mat khau moi)
  -> POST /api/reset-password { email, pin, newPassword }
     - kiem tra PIN dung/con han/chua qua so lan sai (giong het logic verify-otp)
     - dung thi: bcrypt.hash(newPassword) -> ghi de passwordHash trong database.json
     - xoa req.session.resetChallenge, bat dang nhap lai bang mat khau moi
  -> POST /api/resend-reset-pin { email }  (nut "Gui lai ma PIN", cooldown 30s giong resend-otp)
```

Vì PIN đặt lại mật khẩu và OTP đăng nhập dùng chung định dạng 6 chữ số + cùng thời hạn/giới hạn số lần sai, hai route `/api/forgot-password` và `/api/resend-reset-pin`/`/api/reset-password` gần như là bản sao của `/api/login`/`/api/resend-otp`/`/api/verify-otp`, chỉ khác ở bước cuối (đổi mật khẩu thay vì tạo session).

### Tóm tắt

```
Đăng ký:  password (plain) -> bcrypt.hash(salt ngau nhien) -> luu hash vao database.json

Đăng nhập:
  buoc 1: password (plain) -> bcrypt.compare(password, hash da luu) -> dung thi moi di tiep
  buoc 2: sinh OTP 6 so -> hash roi luu vao cookie session (otpChallenge) -> gui qua Gmail SMTP (Nodemailer)
  buoc 3: user nhap OTP -> server hash lai, so sanh voi otpChallenge trong cookie (check han + so lan sai)
  buoc 4: dung -> luu userEmail vao cookie session -> tra ve role
  buoc 5: neu role = admin -> vao thang admin.html, nguoc lai -> dashboard.html

Doi vai tro (admin):
  admin.html -> doi dropdown role -> POST /api/admin/users/role
  -> chan tu doi role cua chinh minh -> ghi de user store ngay lap tuc

Quen mat khau:
  forgot-password.html -> POST /api/forgot-password -> sinh PIN, hash roi luu vao cookie session (resetChallenge), gui email
  reset-password.html  -> POST /api/reset-password -> kiem tra PIN -> bcrypt.hash mat khau moi -> ghi de user store
```

## Lưu ý

- Nếu không cấu hình `SUPABASE_URL`/`SUPABASE_SERVICE_KEY`, app dùng `database.json` (local) hoặc `/tmp` (Vercel) — chỉ phù hợp demo/học tập, không bền vững và không an toàn khi nhiều người dùng ghi đồng thời. Cấu hình Supabase (xem mục "Deploy lên Vercel") để có DB thật, bền vững.
- Mã OTP/PIN lưu trong cookie session (đã hash, đã ký) — mất khi người dùng xoá cookie hoặc hết `maxAge` (24h), không phụ thuộc việc server có restart hay không (khác với bản cũ dùng `Map` trong RAM).
