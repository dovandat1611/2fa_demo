const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'database.json');

function readUsers() {
  if (!fs.existsSync(DB_PATH)) return [];
  const raw = fs.readFileSync(DB_PATH, 'utf-8').trim();
  if (!raw) return [];
  return JSON.parse(raw);
}

function writeUsers(users) {
  fs.writeFileSync(DB_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

function findUserByEmail(email) {
  return readUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
}

function addUser(user) {
  const users = readUsers();
  users.push(user);
  writeUsers(users);
}

module.exports = { readUsers, writeUsers, findUserByEmail, addUser };
