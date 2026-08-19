const form = document.getElementById('forgot-form');
const messageEl = document.getElementById('message');
const submitBtn = document.getElementById('submit-btn');

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-3 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('email').value.trim();

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi...';

  try {
    const res = await fetch('/api/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Không thể gửi mã PIN', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Gửi mã PIN';
      return;
    }

    sessionStorage.setItem('pendingResetEmail', data.email);
    window.location.href = 'reset-password.html';
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Gửi mã PIN';
  }
});
