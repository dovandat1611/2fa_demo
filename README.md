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

## Deploy lên Render (free)

Ứng dụng này lưu dữ liệu vào `database.json` (file trên đĩa) và mã OTP/PIN trong một `Map` ở bộ nhớ RAM (`otpStore`/`resetStore` trong `server.js`) — cả hai đều cần chạy trên **1 process Node liên tục**, không phù hợp với các nền tảng serverless (Vercel, Netlify Functions...) vì mỗi request có thể rơi vào instance khác nhau, làm luồng gửi OTP → xác nhận OTP bị lỗi ngẫu nhiên. [Render](https://render.com) (free tier) chạy 1 process liên tục nên tương thích tốt.

**Lưu ý về free tier của Render:** ổ đĩa là tạm thời (ephemeral) và service sẽ ngủ sau ~15 phút không có traffic. Mỗi lần server ngủ/dậy hoặc redeploy, `database.json` sẽ **reset về rỗng** — toàn bộ tài khoản đã đăng ký sẽ mất (không ảnh hưởng logic lúc server đang chạy, chỉ mất khi restart). Phù hợp demo/nộp bài, chưa phù hợp lưu dữ liệu người dùng lâu dài.

### Cách 1: Deploy thủ công qua dashboard

1. Đăng nhập [render.com](https://render.com) bằng tài khoản GitHub.
2. **New +** → **Web Service** → chọn repo `2fa_demo`.
3. Cấu hình:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: Free
4. Vào tab **Environment**, thêm các biến (giống trong `.env`):
   - `EMAIL_USER`, `EMAIL_PASS` (Gmail App Password, xem mục "Cấu hình Gmail App Password" ở trên)
   - `SESSION_SECRET` (chuỗi bí mật ngẫu nhiên)
   - Không cần khai báo `PORT` — Render tự cấp và server.js đã đọc `process.env.PORT`.
5. **Create Web Service**, đợi build xong là có URL public dạng `https://<ten-service>.onrender.com`.

### Cách 2: Blueprint (`render.yaml`)

Repo đã có sẵn `render.yaml`. Trên Render: **New +** → **Blueprint** → chọn repo, Render tự đọc file này và tạo service với build/start command đúng sẵn; bạn chỉ cần điền giá trị cho 3 biến môi trường (`SESSION_SECRET`, `EMAIL_USER`, `EMAIL_PASS`) khi được hỏi.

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
const otp = generateOtp();                          // sinh số ngẫu nhiên 6 chữ số
otpStore.set(user.email, { otp, expiresAt, attempts: 0, lastSentAt }); // luu tam trong RAM
await sendOtpEmail(user.email, otp);                 // gui email qua Gmail SMTP (Nodemailer)
```

- OTP **không lưu vào `database.json`** mà lưu trong một `Map` trong bộ nhớ RAM của process Node (`otpStore`) — vì chỉ tồn tại tạm 5 phút, không cần bền vững; nếu server restart thì OTP cũ tự mất (buộc phải xin lại mã, đúng ý muốn).
- `sendOtpEmail` (trong `utils/mailer.js`) dùng Nodemailer kết nối SMTP tới Gmail bằng `EMAIL_USER`/`EMAIL_PASS` (App Password) trong `.env`, gửi mail thay bạn.
- Response trả về cho frontend chỉ có `{message, email}` — **không bao giờ trả OTP về client**, vì nếu trả về thì ai mở DevTools/Network tab cũng đọc được mã, phá vỡ mục đích gửi qua email riêng.

### 4. Xác thực OTP (accept) như thế nào

Route `/api/verify-otp` tra `otpStore` theo email và kiểm tra tuần tự, dừng ở điều kiện đầu tiên sai:

1. **Có record không?** — chưa từng login/request OTP thì không có gì để so sánh.
2. **Còn hạn không?** — so `Date.now()` với `expiresAt` (= lúc gửi + 5 phút). Hết hạn thì xoá record, bắt xin mã mới.
3. **Có bị brute-force không?** — đếm `attempts`, quá 5 lần sai thì xoá record, chặn luôn (chống dò 6 chữ số bằng thử liên tục).
4. **Mã có khớp không?** — so sánh string trực tiếp. Sai thì tăng `attempts` và trả lỗi.

Qua cả 4 bước: xoá OTP khỏi bộ nhớ (dùng 1 lần, không tái sử dụng), rồi:

```js
req.session.userEmail = email;
```

`express-session` tạo session ID ngẫu nhiên, lưu `{userEmail}` phía server (RAM), gửi cho trình duyệt cookie `httpOnly` chứa session ID đó (không chứa mật khẩu hay dữ liệu nhạy cảm). Từ đó, mọi request sau (`GET /api/me`) trình duyệt tự đính kèm cookie, server tra session ID để biết bạn là ai mà không cần đăng nhập lại.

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

Luồng độc lập với OTP đăng nhập, dùng chung cơ chế (Map tạm trong RAM + email) nhưng lưu riêng trong `resetStore` để không đụng `otpStore`:

```
forgot-password.html (nhập email)
  -> POST /api/forgot-password { email }
     - kiem tra email co ton tai khong (404 neu khong)
     - sinh ma PIN 6 so, luu vao resetStore voi han 5 phut
     - gui email qua sendResetPinEmail (utils/mailer.js)
  -> chuyen sang reset-password.html

reset-password.html (nhap PIN + mat khau moi)
  -> POST /api/reset-password { email, pin, newPassword }
     - kiem tra PIN dung/con han/chua qua so lan sai (giong het logic verify-otp)
     - dung thi: bcrypt.hash(newPassword) -> ghi de passwordHash trong database.json
     - xoa resetStore[email], bat dang nhap lai bang mat khau moi
  -> POST /api/resend-reset-pin { email }  (nut "Gui lai ma PIN", cooldown 30s giong resend-otp)
```

Vì PIN đặt lại mật khẩu và OTP đăng nhập dùng chung định dạng 6 chữ số + cùng thời hạn/giới hạn số lần sai, hai route `/api/forgot-password` và `/api/resend-reset-pin`/`/api/reset-password` gần như là bản sao của `/api/login`/`/api/resend-otp`/`/api/verify-otp`, chỉ khác ở bước cuối (đổi mật khẩu thay vì tạo session).

### Tóm tắt

```
Đăng ký:  password (plain) -> bcrypt.hash(salt ngau nhien) -> luu hash vao database.json

Đăng nhập:
  buoc 1: password (plain) -> bcrypt.compare(password, hash da luu) -> dung thi moi di tiep
  buoc 2: sinh OTP 6 so -> luu tam RAM (otpStore) -> gui qua Gmail SMTP (Nodemailer)
  buoc 3: user nhap OTP -> server so sanh voi otpStore (check han + so lan sai)
  buoc 4: dung -> tao session, set cookie httpOnly -> tra ve role
  buoc 5: neu role = admin -> vao thang admin.html, nguoc lai -> dashboard.html

Doi vai tro (admin):
  admin.html -> doi dropdown role -> POST /api/admin/users/role
  -> chan tu doi role cua chinh minh -> ghi de database.json ngay lap tuc

Quen mat khau:
  forgot-password.html -> POST /api/forgot-password -> sinh PIN, luu resetStore, gui email
  reset-password.html  -> POST /api/reset-password -> kiem tra PIN -> bcrypt.hash mat khau moi -> ghi de database.json
```

## Lưu ý

- `database.json` chỉ phù hợp cho demo/học tập, không dùng cho production (không an toàn khi nhiều người dùng ghi đồng thời)
- Mã OTP và mã PIN đặt lại mật khẩu được lưu tạm trong bộ nhớ server (mất khi restart server) — người dùng đang giữa luồng OTP/PIN khi server restart sẽ phải yêu cầu mã mới
