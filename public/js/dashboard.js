const userInfoEl = document.getElementById('user-info');
const logoutBtn = document.getElementById('logout-btn');
const adminBtn = document.getElementById('admin-btn');

async function loadUser() {
  try {
    const res = await fetch('/api/me');
    if (!res.ok) {
      window.location.href = 'login.html';
      return;
    }
    const data = await res.json();

    const nameEl = document.createElement('b');
    nameEl.textContent = data.name;
    userInfoEl.innerHTML = '';
    userInfoEl.append(nameEl, document.createElement('br'), document.createTextNode(data.email));

    if (data.role === 'admin') {
      adminBtn.classList.remove('hidden');
    }
  } catch (err) {
    window.location.href = 'login.html';
  }
}

adminBtn.addEventListener('click', () => {
  window.location.href = 'admin.html';
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = 'login.html';
});

loadUser();
