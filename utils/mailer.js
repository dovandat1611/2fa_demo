const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendOtpEmail(toEmail, otp) {
  await transporter.sendMail({
    from: `"2FA Login" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Ma xac thuc dang nhap (OTP)',
    text: `Ma OTP cua ban la: ${otp}. Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.`,
    html: `<p>Ma OTP cua ban la: <b style="font-size:20px">${otp}</b></p><p>Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.</p>`,
  });
}

async function sendResetPinEmail(toEmail, pin) {
  await transporter.sendMail({
    from: `"2FA Login" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Ma dat lai mat khau (PIN)',
    text: `Ma PIN dat lai mat khau cua ban la: ${pin}. Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.`,
    html: `<p>Ma PIN dat lai mat khau cua ban la: <b style="font-size:20px">${pin}</b></p><p>Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.</p>`,
  });
}

module.exports = { generateOtp, sendOtpEmail, sendResetPinEmail };
