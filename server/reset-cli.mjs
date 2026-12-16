import { openDatabase, resetDatabase } from './db.mjs';

const db = openDatabase();
resetDatabase(db);
const counts = {
  staff: Number(db.prepare('SELECT COUNT(*) AS c FROM staff').get().c),
  customers: Number(db.prepare('SELECT COUNT(*) AS c FROM customers').get().c),
  properties: Number(db.prepare('SELECT COUNT(*) AS c FROM properties').get().c),
  visits: Number(db.prepare('SELECT COUNT(*) AS c FROM visits').get().c),
  tasks: Number(db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c),
};
console.log('[khan-villa] demo database reset complete', counts);
db.close();
