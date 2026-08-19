const form = document.getElementById('reset-form');
const messageEl = document.getElementById('message');
const submitBtn = document.getElementById('submit-btn');
const resendBtn = document.getElementById('resend-btn');
const subtitleEl = document.getElementById('subtitle');

const email = sessionStorage.getItem('pendingResetEmail');

if (!email) {
  window.location.href = 'forgot-password.html';
} else {
  subtitleEl.textContent = `Nhập mã PIN đã gửi đến ${email} và mật khẩu mới`;
}

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-3 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const pin = document.getElementById('pin').value.trim();
  const newPassword = document.getElementById('new-password').value;
  const confirmPassword = document.getElementById('confirm-password').value;

  if (newPassword !== confirmPassword) {
    showMessage('Mật khẩu xác nhận không khớp', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang xử lý...';

  try {
    const res = await fetch('/api/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, pin, newPassword }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Đặt lại mật khẩu thất bại', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Đặt lại mật khẩu';
      return;
    }

    sessionStorage.removeItem('pendingResetEmail');
    showMessage(data.message, 'success');
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 1200);
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đặt lại mật khẩu';
  }
});

resendBtn.addEventListener('click', async () => {
  resendBtn.disabled = true;
  try {
    const res = await fetch('/api/resend-reset-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Không thể gửi lại mã', 'error');
    } else {
      showMessage(data.message, 'success');
    }
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
  } finally {
    setTimeout(() => {
      resendBtn.disabled = false;
    }, 30000);
  }
});
