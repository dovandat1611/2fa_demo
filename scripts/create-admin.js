require('dotenv').config();
const bcrypt = require('bcrypt');
const { readUsers, writeUsers, findUserByEmail, addUser } = require('../utils/db');

const SALT_ROUNDS = 10;

async function main() {
  const [, , argEmail, argPassword, ...nameParts] = process.argv;

  const email = argEmail || process.env.ADMIN_EMAIL;
  const password = argPassword || process.env.ADMIN_PASSWORD;
  const name = nameParts.join(' ') || process.env.ADMIN_NAME || 'Admin';

  if (!email || !password) {
    console.log('Thieu email/mat khau admin.');
    console.log('Cach 1: khai bao ADMIN_EMAIL, ADMIN_PASSWORD (va ADMIN_NAME neu muon) trong file .env roi chay: npm run create-admin');
    console.log('Cach 2: truyen truc tiep: node scripts/create-admin.js <email> <password> [ten]');
    process.exit(1);
  }
  if (password.length < 6) {
    console.log('Mat khau phai co it nhat 6 ky tu');
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const existing = await findUserByEmail(email);

  if (existing) {
    const users = (await readUsers()).map((u) =>
      u.email.toLowerCase() === email.toLowerCase()
        ? { ...u, name, passwordHash, role: 'admin' }
        : u
    );
    await writeUsers(users);
    console.log(`Tai khoan ${email} da duoc nang quyen admin va cap nhat mat khau moi.`);
  } else {
    await addUser({ name, email, passwordHash, role: 'admin', createdAt: new Date().toISOString() });
    console.log(`Da tao tai khoan admin moi: ${email}`);
  }
}

main();
