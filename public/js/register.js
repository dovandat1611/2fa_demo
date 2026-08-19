const form = document.getElementById('register-form');
const messageEl = document.getElementById('message');

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-3 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      showMessage(data.error || 'Đăng ký thất bại', 'error');
      return;
    }

    showMessage(data.message, 'success');
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 1200);
  } catch (err) {
    showMessage('Không thể kết nối đến máy chủ', 'error');
  }
});
