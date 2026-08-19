const fs = require('fs');
const os = require('os');
const path = require('path');

// Tren Vercel, thu muc deploy la read-only - ghi vao thu muc tam cua he
// dieu hanh (os.tmpdir() -> /tmp tren Vercel) de khong bi crash khi ghi
// (nhung khong ben vung qua cac lan cold start, chi phu hop demo).
const DB_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), 'database.json')
  : path.join(__dirname, '..', 'database.json');

const useSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

let supabase = null;
if (useSupabase) {
  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
}

function rowToUser(row) {
  return {
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

function userToRow(user) {
  return {
    name: user.name,
    email: user.email.toLowerCase(),
    password_hash: user.passwordHash,
    role: user.role || 'user',
    created_at: user.createdAt,
  };
}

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
  if (useSupabase) {
    const { data, error } = await supabase.from('users').select('*');
    if (error) throw error;
    return data.map(rowToUser);
  }
  return readUsersFromFile();
}

async function writeUsers(users) {
  if (useSupabase) {
    if (users.length === 0) return;
    const { error } = await supabase.from('users').upsert(users.map(userToRow), { onConflict: 'email' });
    if (error) throw error;
    return;
  }
  writeUsersToFile(users);
}

async function findUserByEmail(email) {
  if (useSupabase) {
    const { data, error } = await supabase.from('users').select('*').eq('email', email.toLowerCase()).maybeSingle();
    if (error) throw error;
    return data ? rowToUser(data) : undefined;
  }
  const users = await readUsers();
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

async function addUser(user) {
  if (useSupabase) {
    const row = userToRow({ ...user, createdAt: user.createdAt || new Date().toISOString() });
    const { error } = await supabase.from('users').insert(row);
    if (error) throw error;
    return;
  }
  const users = await readUsers();
  users.push(user);
  await writeUsers(users);
}

module.exports = { readUsers, writeUsers, findUserByEmail, addUser };
