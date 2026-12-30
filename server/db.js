const fs = require('fs');
const path = require('path');
const { createSeedData } = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let dbCache = null;
let writeQueue = Promise.resolve();

// Simple in-process serialization to avoid concurrent JSON write corruption.
function withWriteLock(fn) {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => {});
  return run;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb() {
  if (dbCache) return dbCache;
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    dbCache = createSeedData();
    saveDb(dbCache);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    dbCache = JSON.parse(raw);
    return dbCache;
  } catch (err) {
    console.error('Failed to parse db.json, re-seeding:', err);
    dbCache = createSeedData();
    saveDb(dbCache);
    return dbCache;
  }
}

function saveDb(data) {
  ensureDataDir();
  dbCache = data;
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function resetDb() {
  dbCache = createSeedData();
  saveDb(dbCache);
  return dbCache;
}

module.exports = {
  loadDb,
  saveDb,
  resetDb,
  withWriteLock,
};
