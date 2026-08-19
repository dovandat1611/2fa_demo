const fs = require('fs');
const os = require('os');
const path = require('path');

// Tren Vercel, thu muc deploy la read-only - ghi vao thu muc tam cua he
// dieu hanh (os.tmpdir() -> /tmp tren Vercel) de khong bi crash khi ghi
// (nhung khong ben vung qua cac lan cold start, chi phu hop demo).
const DB_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), 'database.json')
  : path.join(__dirname, '..', 'database.json');

function readUsersFromFile() {
  if (!fs.existsSync(DB_PATH)) return [];
  const raw = fs.readFileSync(DB_PATH, 'utf-8').trim();
  if (!raw) return [];
  return JSON.parse(raw);
}

function writeUsersToFile(users) {
  fs.writeFileSync(DB_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

async function readUsers() {
  return readUsersFromFile();
}

async function writeUsers(users) {
  writeUsersToFile(users);
}

async function findUserByEmail(email) {
  const users = await readUsers();
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

async function addUser(user) {
  const users = await readUsers();
  users.push(user);
  await writeUsers(users);
}

module.exports = { readUsers, writeUsers, findUserByEmail, addUser };
