const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'database.json');
const USERS_KEY = 'users';

const useRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

let redis = null;
if (useRedis) {
  const { Redis } = require('@upstash/redis');
  redis = Redis.fromEnv();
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
  if (useRedis) {
    const users = await redis.get(USERS_KEY);
    return users || [];
  }
  return readUsersFromFile();
}

async function writeUsers(users) {
  if (useRedis) {
    await redis.set(USERS_KEY, users);
    return;
  }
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
