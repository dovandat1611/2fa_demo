require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cookieSession = require('cookie-session');
const bcrypt = require('bcrypt');

const { readUsers, writeUsers, findUserByEmail, addUser } = require('./utils/db');
const { generateOtp, sendOtpEmail, sendResetPinEmail } = require('./utils/mailer');

const app = express();
const PORT = process.env.PORT || 3000;
const SALT_ROUNDS = 10;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'change-me';

function hashCode(code) {
  return crypto.createHash('sha256').update(`${code}${SESSION_SECRET}`).digest('hex');
}

app.use(express.json());
app.use(
  cookieSession({
    name: 'session',
    keys: [SESSION_SECRET],
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
  })
);
app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  if (!req.session.userEmail) return res.status(401).json({ error: 'Chua dang nhap' });
  next();
}

async function requireAdmin(req, res, next) {
  if (!req.session.userEmail) return res.status(401).json({ error: 'Chua dang nhap' });
  const user = await findUserByEmail(req.session.userEmail);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Ban khong co quyen truy cap' });
  }
  next();
}

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Vui long nhap day du ho ten, email va mat khau' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Mat khau phai co it nhat 6 ky tu' });
  }
  if (await findUserByEmail(email)) {
    return res.status(409).json({ error: 'Email nay da duoc dang ky' });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await addUser({ name, email, passwordHash, role: 'user', createdAt: new Date().toISOString() });

  res.json({ message: 'Dang ky thanh cong. Vui long dang nhap.' });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Vui long nhap email va mat khau' });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return res.status(401).json({ error: 'Email hoac mat khau khong dung' });
  }

  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) {
    return res.status(401).json({ error: 'Email hoac mat khau khong dung' });
  }

  const otp = generateOtp();
  const challenge = {
    email: user.email.toLowerCase(),
    otpHash: hashCode(otp),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  };

  try {
    await sendOtpEmail(user.email, otp);
  } catch (err) {
    console.error('Loi gui OTP email:', err);
    return res.status(500).json({ error: 'Khong gui duoc email OTP. Vui long thu lai sau.' });
  }

  req.session.otpChallenge = challenge;
  req.session.pendingEmail = user.email;
  res.json({ message: 'Da gui ma OTP den email cua ban', email: user.email });
});

app.post('/api/resend-otp', async (req, res) => {
  const email = (req.body && req.body.email) || req.session.pendingEmail;
  if (!email) return res.status(400).json({ error: 'Thieu email' });

  const key = email.toLowerCase();
  const existing = req.session.otpChallenge;
  if (existing && existing.email === key && Date.now() - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ error: `Vui long doi ${waitSec} giay truoc khi gui lai` });
  }

  const user = await findUserByEmail(email);
  if (!user) return res.status(404).json({ error: 'Khong tim thay tai khoan' });

  const otp = generateOtp();
  const challenge = {
    email: key,
    otpHash: hashCode(otp),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  };

  try {
    await sendOtpEmail(user.email, otp);
  } catch (err) {
    console.error('Loi gui lai OTP email:', err);
    return res.status(500).json({ error: 'Khong gui duoc email OTP. Vui long thu lai sau.' });
  }

  req.session.otpChallenge = challenge;
  res.json({ message: 'Da gui lai ma OTP' });
});

app.post('/api/verify-otp', async (req, res) => {
  const { email, otp } = req.body || {};
  if (!email || !otp) return res.status(400).json({ error: 'Thieu email hoac ma OTP' });

  const key = email.toLowerCase();
  const record = req.session.otpChallenge;

  if (!record || record.email !== key) {
    return res.status(400).json({ error: 'Chua yeu cau OTP hoac OTP da het han' });
  }
  if (Date.now() > record.expiresAt) {
    req.session.otpChallenge = null;
    return res.status(400).json({ error: 'Ma OTP da het han, vui long yeu cau ma moi' });
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    req.session.otpChallenge = null;
    return res.status(429).json({ error: 'Nhap sai qua nhieu lan, vui long yeu cau ma moi' });
  }
  if (record.otpHash !== hashCode(String(otp).trim())) {
    record.attempts += 1;
    req.session.otpChallenge = record;
    return res.status(400).json({ error: 'Ma OTP khong dung', attemptsLeft: OTP_MAX_ATTEMPTS - record.attempts });
  }

  req.session.otpChallenge = null;
  req.session.pendingEmail = null;
  req.session.userEmail = email;

  const user = await findUserByEmail(email);
  res.json({ message: 'Dang nhap thanh cong', role: (user && user.role) || 'user' });
});

app.get('/api/me', requireAuth, async (req, res) => {
  const user = await findUserByEmail(req.session.userEmail);
  if (!user) return res.status(404).json({ error: 'Khong tim thay tai khoan' });
  res.json({ name: user.name, email: user.email, role: user.role || 'user' });
});

app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const users = (await readUsers()).map((u) => ({
    name: u.name,
    email: u.email,
    role: u.role || 'user',
    createdAt: u.createdAt,
    passwordHash: u.passwordHash,
  }));
  res.json({ users });
});

app.post('/api/admin/users/role', requireAdmin, async (req, res) => {
  const { email, role } = req.body || {};
  if (!email || !role) {
    return res.status(400).json({ error: 'Thieu email hoac vai tro' });
  }
  if (!['user', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Vai tro khong hop le' });
  }
  if (email.toLowerCase() === req.session.userEmail.toLowerCase()) {
    return res.status(400).json({ error: 'Khong the tu doi vai tro cua chinh minh' });
  }

  const target = await findUserByEmail(email);
  if (!target) {
    return res.status(404).json({ error: 'Khong tim thay tai khoan' });
  }

  const users = (await readUsers()).map((u) =>
    u.email.toLowerCase() === email.toLowerCase() ? { ...u, role } : u
  );
  await writeUsers(users);

  res.json({ message: 'Da cap nhat vai tro', email: target.email, role });
});

app.post('/api/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Thieu email' });

  const key = email.toLowerCase();
  const existing = req.session.resetChallenge;
  if (existing && existing.email === key && Date.now() - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ error: `Vui long doi ${waitSec} giay truoc khi gui lai` });
  }

  const user = await findUserByEmail(email);
  if (!user) return res.status(404).json({ error: 'Khong tim thay tai khoan voi email nay' });

  const pin = generateOtp();
  const challenge = {
    email: key,
    pinHash: hashCode(pin),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  };

  try {
    await sendResetPinEmail(user.email, pin);
  } catch (err) {
    console.error('Loi gui email dat lai mat khau:', err);
    return res.status(500).json({ error: 'Khong gui duoc email. Vui long thu lai sau.' });
  }

  req.session.resetChallenge = challenge;
  res.json({ message: 'Da gui ma PIN dat lai mat khau den email cua ban', email: user.email });
});

app.post('/api/resend-reset-pin', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Thieu email' });

  const key = email.toLowerCase();
  const existing = req.session.resetChallenge;
  if (existing && existing.email === key && Date.now() - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt)) / 1000);
    return res.status(429).json({ error: `Vui long doi ${waitSec} giay truoc khi gui lai` });
  }

  const user = await findUserByEmail(email);
  if (!user) return res.status(404).json({ error: 'Khong tim thay tai khoan' });

  const pin = generateOtp();
  const challenge = {
    email: key,
    pinHash: hashCode(pin),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  };

  try {
    await sendResetPinEmail(user.email, pin);
  } catch (err) {
    console.error('Loi gui lai email dat lai mat khau:', err);
    return res.status(500).json({ error: 'Khong gui duoc email. Vui long thu lai sau.' });
  }

  req.session.resetChallenge = challenge;
  res.json({ message: 'Da gui lai ma PIN' });
});

app.post('/api/reset-password', async (req, res) => {
  const { email, pin, newPassword } = req.body || {};
  if (!email || !pin || !newPassword) {
    return res.status(400).json({ error: 'Thieu email, ma PIN hoac mat khau moi' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Mat khau phai co it nhat 6 ky tu' });
  }

  const key = email.toLowerCase();
  const record = req.session.resetChallenge;

  if (!record || record.email !== key) {
    return res.status(400).json({ error: 'Chua yeu cau dat lai mat khau hoac ma da het han' });
  }
  if (Date.now() > record.expiresAt) {
    req.session.resetChallenge = null;
    return res.status(400).json({ error: 'Ma PIN da het han, vui long yeu cau ma moi' });
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    req.session.resetChallenge = null;
    return res.status(429).json({ error: 'Nhap sai qua nhieu lan, vui long yeu cau ma moi' });
  }
  if (record.pinHash !== hashCode(String(pin).trim())) {
    record.attempts += 1;
    req.session.resetChallenge = record;
    return res.status(400).json({ error: 'Ma PIN khong dung', attemptsLeft: OTP_MAX_ATTEMPTS - record.attempts });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    req.session.resetChallenge = null;
    return res.status(404).json({ error: 'Khong tim thay tai khoan' });
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const users = (await readUsers()).map((u) =>
    u.email.toLowerCase() === key ? { ...u, passwordHash } : u
  );
  await writeUsers(users);
  req.session.resetChallenge = null;

  res.json({ message: 'Dat lai mat khau thanh cong. Vui long dang nhap.' });
});

app.post('/api/logout', (req, res) => {
  req.session = null;
  res.json({ message: 'Da dang xuat' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server dang chay tai http://localhost:${PORT}`);
  });
}

module.exports = app;
