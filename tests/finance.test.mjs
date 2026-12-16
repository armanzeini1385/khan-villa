import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, resetDatabase, withTransaction } from '../server/db.mjs';
import { commissionTotalFor, splitCommission, approveContract, payCommission, createCommissionsForContract } from '../server/finance.mjs';
import { hashPassword, verifyPassword } from '../server/auth.mjs';

let counter = 0;
function tempDb() {
  counter += 1;
  const file = path.join(os.tmpdir(), `khan-villa-test-${process.pid}-${Date.now()}-${counter}.db`);
  return { file, db: openDatabase(file) };
}

test('هش رمز عبور و بررسی آن درست کار می‌کند', () => {
  const stored = hashPassword('demo1234');
  assert.ok(verifyPassword('demo1234', stored));
  assert.ok(!verifyPassword('wrong', stored));
  assert.ok(!verifyPassword('demo1234', 'broken'));
});

test('فرمول کمیسیون فروش و اجاره بر پایهٔ bps است', () => {
  const sale = commissionTotalFor({ contract_type: 'sale', total_amount_irr: 50_000_000_000, commission_sale_bps: 50 });
  assert.equal(sale.total, 250_000_000);
  const rent = commissionTotalFor({ contract_type: 'rent', monthly_rent_irr: 40_000_000, commission_rent_bps: 5000 });
  assert.equal(rent.total, 20_000_000);
});

test('تقسیم کمیسیون مجموع را حفظ می‌کند و درصدها را نرمال می‌کند', () => {
  const parts = splitCommission(101, '{"advisor":60,"supervisor":25,"contract_manager":15}');
  assert.equal(parts.advisor + parts.supervisor + parts.contract_manager, 101);
  assert.equal(parts.advisor, 61);
  const normalized = splitCommission(1000, '{"advisor":1,"supervisor":1,"contract_manager":2}');
  assert.equal(normalized.advisor, 250);
  assert.equal(normalized.contract_manager, 500);
  const fallback = splitCommission(1000, 'not-json');
  assert.equal(fallback.advisor, 600);
  assert.equal(fallback.supervisor, 250);
  assert.equal(fallback.contract_manager, 150);
});

test('دادهٔ ساختگی کامل، DEMO و دارای روابط منطقی است', () => {
  const { db, file } = tempDb();
  try {
    const count = (t) => Number(db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c);
    assert.equal(count('staff'), 16);
    assert.equal(count('customers'), 40);
    assert.equal(count('properties'), 28);
    assert.equal(count('visits'), 20);
    assert.equal(count('tasks'), 36);
    assert.equal(count('deals'), 14);
    assert.equal(count('contracts'), 8);
    assert.ok(count('activities') >= 200);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM staff WHERE is_demo = 1 AND demo_tag = ?').get('DEMO').c), 16);
    assert.equal(Number(db.prepare("SELECT COUNT(*) AS c FROM customers WHERE code NOT LIKE 'DEMO-%'").get().c), 0);
    assert.equal(Number(db.prepare("SELECT COUNT(*) AS c FROM properties WHERE code NOT LIKE 'DEMO-%'").get().c), 0);
    assert.equal(Number(db.prepare("SELECT COUNT(*) AS c FROM outbox WHERE status != 'simulated'").get().c), 0);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM deals WHERE customer_id NOT IN (SELECT id FROM customers)').get().c), 0);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM visits WHERE customer_id NOT IN (SELECT id FROM customers) OR property_id NOT IN (SELECT id FROM properties)').get().c), 0);
    // وظایف: معوق، امروز/آینده و انجام‌شده
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE status != 'done' AND due_at < ?").get(new Date().toISOString()).c) >= 8);
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS c FROM tasks WHERE status = 'done'").get().c) >= 8);
    // جلسات: امروز، آینده، گذشته، لغوشده
    const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS c FROM visits WHERE status = 'scheduled' AND start_at >= ? AND start_at < ?").get(dayStart.toISOString(), dayEnd.toISOString()).c) >= 2);
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS c FROM visits WHERE status = 'completed'").get().c) >= 5);
    assert.ok(Number(db.prepare("SELECT COUNT(*) AS c FROM visits WHERE status = 'cancelled'").get().c) >= 1);
    // معاملات موفق، ناموفق و باز
    for (const status of ['won', 'lost', 'open']) {
      assert.ok(Number(db.prepare('SELECT COUNT(*) AS c FROM deals WHERE status = ?').get(status).c) > 0, `deal status ${status}`);
    }
    // مشتریان در همهٔ مراحل قیف
    const stages = db.prepare('SELECT COUNT(DISTINCT stage) AS c FROM customers').get();
    assert.ok(Number(stages.c) >= 10);
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});

test('تأیید قرارداد اتمیک است: کمیسیون، سند دریافت و پیام شبیه‌سازی‌شده', () => {
  const { db, file } = tempDb();
  try {
    const pending = db.prepare("SELECT * FROM contracts WHERE status = 'pending_approval' LIMIT 1").get();
    assert.ok(pending, 'قرارداد در انتظار تأیید باید در داده باشد');
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM commissions WHERE contract_id = ?').get(pending.id).c), 0);

    const before = commissionTotalFor(pending);
    const result = withTransaction(db, () => approveContract(db, pending.id, 4, new Date().toISOString()));
    assert.equal(result.ok, true);
    assert.equal(result.commissions, 3);

    const contract = db.prepare('SELECT * FROM contracts WHERE id = ?').get(pending.id);
    assert.equal(contract.status, 'active');
    assert.ok(contract.approved_at);
    const commissions = db.prepare('SELECT * FROM commissions WHERE contract_id = ? ORDER BY id').all(pending.id);
    assert.equal(commissions.length, 3);
    assert.equal(commissions.reduce((s, c) => s + Number(c.amount_irr), 0), before.total);
    assert.ok(commissions.every((c) => c.status === 'pending'));
    const receipt = db.prepare("SELECT * FROM ledger_entries WHERE contract_id = ? AND kind = 'contract_receipt'").get(pending.id);
    assert.equal(receipt.direction, 'in');
    assert.equal(Number(receipt.amount_irr), pending.contract_type === 'rent' ? pending.deposit_irr : pending.total_amount_irr);
    const outbox = db.prepare("SELECT * FROM outbox WHERE dedupe_key = ?").get(`contract-approved:${pending.id}`);
    assert.equal(outbox.status, 'simulated');

    const again = withTransaction(db, () => approveContract(db, pending.id, 4, new Date().toISOString()));
    assert.equal(again.error, 'invalid_status');
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM commissions WHERE contract_id = ?').get(pending.id).c), 3);
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});

test('پرداخت نمایشی کمیسیون تسویه، سند دفتر و صندوق خروجی می‌سازد و تکرار نمی‌شود', () => {
  const { db, file } = tempDb();
  try {
    const commission = db.prepare("SELECT * FROM commissions WHERE status = 'pending' LIMIT 1").get();
    assert.ok(commission);
    const paid = withTransaction(db, () => payCommission(db, commission.id, 6, new Date().toISOString()));
    assert.equal(paid.ok, true);
    assert.match(paid.reference, /^MOCK-PAY-\d{4}$/);
    assert.equal(db.prepare('SELECT status FROM commissions WHERE id = ?').get(commission.id).status, 'paid');
    const settlement = db.prepare('SELECT * FROM settlements WHERE id = ?').get(paid.settlementId);
    assert.equal(settlement.status, 'paid');
    assert.equal(Number(settlement.amount_irr), Number(commission.amount_irr));
    const ledger = db.prepare("SELECT * FROM ledger_entries WHERE contract_id = ? AND kind = 'commission_payout' ORDER BY id DESC").get(commission.contract_id);
    assert.equal(ledger.direction, 'out');
    assert.equal(Number(ledger.amount_irr), Number(commission.amount_irr));
    const outbox = db.prepare('SELECT * FROM outbox WHERE dedupe_key = ?').get(`commission-paid:${commission.id}`);
    assert.equal(outbox.status, 'simulated');

    const second = withTransaction(db, () => payCommission(db, commission.id, 6, new Date().toISOString()));
    assert.equal(second.error, 'already_paid');
    const missing = withTransaction(db, () => payCommission(db, 99999, 6, new Date().toISOString()));
    assert.equal(missing.error, 'not_found');
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});

test('ساخت کمیسیون تکراری انجام نمی‌شود', () => {
  const { db, file } = tempDb();
  try {
    const contract = db.prepare("SELECT * FROM contracts WHERE status = 'active' LIMIT 1").get();
    const before = Number(db.prepare('SELECT COUNT(*) AS c FROM commissions WHERE contract_id = ?').get(contract.id).c);
    const created = createCommissionsForContract(db, contract.id, 4, new Date().toISOString());
    assert.equal(created.length, 0);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM commissions WHERE contract_id = ?').get(contract.id).c), before);
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});

test('بازنشانی کامل دادهٔ نمایشی، نشست‌ها و تغییرات را پاک می‌کند', () => {
  const { db, file } = tempDb();
  try {
    db.prepare("INSERT INTO sessions (token_hash, staff_id, expires_at, created_at) VALUES ('x', 1, '2099-01-01', '2026-01-01')").run();
    db.prepare("UPDATE customers SET full_name = 'تغییر آزمایشی' WHERE id = 1").run();
    db.prepare("INSERT INTO outbox (channel, recipient, template, body, status, dedupe_key, created_at) VALUES ('sms', 'x', 't', 'b', 'simulated', 'extra-test', '2026-01-01')").run();
    resetDatabase(db);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM sessions').get().c), 0);
    assert.notEqual(db.prepare('SELECT full_name FROM customers WHERE id = 1').get().full_name, 'تغییر آزمایشی');
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM outbox WHERE dedupe_key = ?').get('extra-test').c), 0);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS c FROM customers').get().c), 40);
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});
