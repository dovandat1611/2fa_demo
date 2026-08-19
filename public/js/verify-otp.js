const form = document.getElementById('otp-form');
const messageEl = document.getElementById('message');
const submitBtn = document.getElementById('submit-btn');
const resendBtn = document.getElementById('resend-btn');
const subtitleEl = document.getElementById('subtitle');

const email = sessionStorage.getItem('pendingEmail');

if (!email) {
  window.location.href = 'login.html';
} else {
  subtitleEl.textContent = `Mã gồm 6 chữ số đã được gửi đến ${email}`;
}

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-3 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const otp = document.getElementById('otp').value.trim();

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang xác nhận...';

  try {
    const res = await fetch('/api/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Xác thực thất bại', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Xác nhận';
      return;
    }

    sessionStorage.removeItem('pendingEmail');
    window.location.href = data.role === 'admin' ? 'admin.html' : 'dashboard.html';
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Xác nhận';
  }
});

resendBtn.addEventListener('click', async () => {
  resendBtn.disabled = true;
  try {
    const res = await fetch('/api/resend-otp', {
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
