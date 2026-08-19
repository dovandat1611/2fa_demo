const messageEl = document.getElementById('message');
const table = document.getElementById('users-table');
const tbody = document.getElementById('users-body');
const backBtn = document.getElementById('back-btn');
const logoutBtn = document.getElementById('logout-btn');
const passwordModal = document.getElementById('password-modal');
const passwordModalEmail = document.getElementById('password-modal-email');
const passwordModalHash = document.getElementById('password-modal-hash');

let meEmail = '';

const EYE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" /><circle cx="12" cy="12" r="3" /></svg>`;

function openPasswordModal(email, passwordHash) {
  passwordModalEmail.textContent = email;
  passwordModalHash.textContent = passwordHash || '(không có dữ liệu)';
  passwordModal.showModal();
}

passwordModal.addEventListener('click', (e) => {
  if (e.target === passwordModal) passwordModal.close();
});

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `alert mt-2 mb-2 ${type === 'error' ? 'alert-error' : 'alert-success'}`;
}

async function updateRole(email, role, selectEl, previousRole) {
  selectEl.disabled = true;
  try {
    const res = await fetch('/api/admin/users/role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();

    if (!res.ok) {
      selectEl.value = previousRole;
      showMessage(data.error || 'Không thể cập nhật vai trò', 'error');
      return;
    }

    showMessage(`Đã đổi vai trò của ${email} thành ${role === 'admin' ? 'Admin' : 'User'}`, 'success');
  } catch (err) {
    selectEl.value = previousRole;
    showMessage('Không thể kết nối đến máy chủ', 'error');
  } finally {
    selectEl.disabled = false;
  }
}

function renderUsers(users) {
  tbody.innerHTML = '';
  for (const u of users) {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = u.name;

    const tdEmail = document.createElement('td');
    tdEmail.textContent = u.email;

    const tdRole = document.createElement('td');
    const isSelf = u.email.toLowerCase() === meEmail.toLowerCase();
    const select = document.createElement('select');
    select.className = 'select';
    select.disabled = isSelf;
    select.title = isSelf ? 'Không thể tự đổi vai trò của chính mình' : '';
    for (const role of ['user', 'admin']) {
      const opt = document.createElement('option');
      opt.value = role;
      opt.textContent = role === 'admin' ? 'Admin' : 'User';
      if (u.role === role) opt.selected = true;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      const previousRole = u.role;
      u.role = select.value;
      updateRole(u.email, select.value, select, previousRole);
    });
    tdRole.appendChild(select);

    const tdPassword = document.createElement('td');
    const eyeBtn = document.createElement('button');
    eyeBtn.type = 'button';
    eyeBtn.className = 'icon-btn';
    eyeBtn.title = 'Xem bcrypt hash';
    eyeBtn.innerHTML = EYE_ICON_SVG;
    eyeBtn.addEventListener('click', () => openPasswordModal(u.email, u.passwordHash));
    tdPassword.appendChild(eyeBtn);

    const tdCreated = document.createElement('td');
    tdCreated.textContent = new Date(u.createdAt).toLocaleString('vi-VN');

    tr.append(tdName, tdEmail, tdRole, tdPassword, tdCreated);
    tbody.appendChild(tr);
  }
  table.classList.toggle('hidden', users.length === 0);
}

async function init() {
  const meRes = await fetch('/api/me');
  if (!meRes.ok) {
    window.location.href = 'login.html';
    return;
  }
  const me = await meRes.json();
  if (me.role !== 'admin') {
    window.location.href = 'dashboard.html';
    return;
  }
  meEmail = me.email;

  const usersRes = await fetch('/api/admin/users');
  if (!usersRes.ok) {
    const data = await usersRes.json().catch(() => ({}));
    showMessage(data.error || 'Không tải được danh sách người dùng', 'error');
    return;
  }
  const data = await usersRes.json();
  renderUsers(data.users);
}

backBtn.addEventListener('click', () => {
  window.location.href = 'dashboard.html';
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = 'login.html';
});

init();
