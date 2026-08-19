const form = document.getElementById('login-form');
const messageEl = document.getElementById('message');
const submitBtn = document.getElementById('submit-btn');

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-3 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi OTP...';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Đăng nhập thất bại', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Tiếp tục';
      return;
    }

    sessionStorage.setItem('pendingEmail', data.email);
    window.location.href = 'verify-otp.html';
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Tiếp tục';
  }
});
