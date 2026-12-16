export function nextNumber(db, table, prefix) {
  const row = db.prepare(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`).get();
  return `${prefix}-${String(Number(row.maxId) + 1).padStart(4, '0')}`;
}

export function commissionTotalFor(contract) {
  const isRent = contract.contract_type === 'rent';
  const basis = isRent ? Number(contract.monthly_rent_irr || 0) : Number(contract.total_amount_irr || 0);
  const rate = isRent ? Number(contract.commission_rent_bps || 0) : Number(contract.commission_sale_bps || 0);
  return { basis, rate, total: Math.round((basis * rate) / 10000) };
}

export function splitCommission(total, splitJson) {
  let split;
  try {
    split = typeof splitJson === 'string' ? JSON.parse(splitJson) : splitJson;
  } catch {
    split = null;
  }
  const advisorPct = Number(split?.advisor ?? 60);
  const supervisorPct = Number(split?.supervisor ?? 25);
  const managerPct = Number(split?.contract_manager ?? 15);
  const sum = advisorPct + supervisorPct + managerPct || 100;
  const advisor = Math.round((total * advisorPct) / sum);
  const supervisor = Math.round((total * supervisorPct) / sum);
  const manager = total - advisor - supervisor;
  return { advisor, supervisor, contract_manager: manager };
}

export function createCommissionsForContract(db, contractId, actorId, nowIso = new Date().toISOString()) {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM commissions WHERE contract_id = ?').get(contractId);
  if (Number(existing.count) > 0) return [];
  const contract = db.prepare(`
    SELECT ctr.*, d.owner_staff_id AS advisor_id
    FROM contracts ctr
    LEFT JOIN deals d ON d.id = ctr.deal_id
    WHERE ctr.id = ?
  `).get(contractId);
  if (!contract) throw new Error('قرارداد پیدا نشد');
  const advisorId = contract.advisor_id || contract.created_by;
  const advisor = db.prepare('SELECT id, supervisor_id FROM staff WHERE id = ?').get(advisorId);
  let supervisorId = advisor?.supervisor_id || null;
  if (!supervisorId) {
    const fallback = db.prepare("SELECT id FROM staff WHERE role = 'sales_manager' AND is_active = 1 ORDER BY id LIMIT 1").get();
    supervisorId = fallback?.id || null;
  }
  const manager = db.prepare("SELECT id FROM staff WHERE role = 'contract_manager' AND is_active = 1 ORDER BY id LIMIT 1").get();
  const { basis, rate, total } = commissionTotalFor(contract);
  const parts = splitCommission(total, contract.commission_split);
  const entries = [
    { staff_id: advisorId, role_type: 'advisor', amount: parts.advisor, code: `COM-${String(contractId).padStart(3, '0')}-A` },
    { staff_id: supervisorId, role_type: 'supervisor', amount: parts.supervisor, code: `COM-${String(contractId).padStart(3, '0')}-S` },
    { staff_id: manager?.id, role_type: 'contract_manager', amount: parts.contract_manager, code: `COM-${String(contractId).padStart(3, '0')}-C` },
  ].filter((x) => x.staff_id && x.amount > 0);

  const insert = db.prepare(`
    INSERT INTO commissions (code, contract_id, staff_id, role_type, basis_amount_irr, rate_bps, amount_irr, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `);
  const created = [];
  for (const e of entries) {
    const res = insert.run(e.code, contractId, e.staff_id, e.role_type, basis, rate, e.amount, nowIso);
    created.push({ id: Number(res.lastInsertRowid), ...e, basis, rate });
  }
  db.prepare('INSERT INTO audit_log (staff_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(actorId || null, 'commission.create', 'contract', contractId, JSON.stringify({ total, basis, rate, parts }), nowIso);
  return created;
}

export function payCommission(db, commissionId, actorId, nowIso = new Date().toISOString()) {
  const commission = db.prepare(`
    SELECT c.*, ctr.code AS contract_code, ctr.total_amount_irr, ctr.deposit_irr, ctr.monthly_rent_irr, ctr.contract_type
    FROM commissions c JOIN contracts ctr ON ctr.id = c.contract_id
    WHERE c.id = ?
  `).get(commissionId);
  if (!commission) return { error: 'not_found' };
  if (commission.status !== 'pending') return { error: 'already_paid', commission };
  db.prepare("UPDATE commissions SET status = 'paid', paid_at = ? WHERE id = ?").run(nowIso, commissionId);
  const settlementCode = nextNumber(db, 'settlements', 'SET');
  const ref = `MOCK-PAY-${String(commissionId).padStart(4, '0')}`;
  const settlement = db.prepare(`
    INSERT INTO settlements (code, contract_id, staff_id, amount_irr, status, method, reference_mock, paid_at, created_by, created_at)
    VALUES (?, ?, ?, ?, 'paid', 'شبیه‌سازی داخلی', ?, ?, ?, ?)
  `).run(settlementCode, commission.contract_id, commission.staff_id, commission.amount_irr, ref, nowIso, actorId || null, nowIso);

  const ledgerCode = nextNumber(db, 'ledger_entries', 'LED');
  db.prepare(`
    INSERT INTO ledger_entries (code, contract_id, kind, direction, amount_irr, description, entry_date, status, created_by, created_at)
    VALUES (?, ?, 'commission_payout', 'out', ?, ?, ?, 'posted', ?, ?)
  `).run(ledgerCode, commission.contract_id, commission.amount_irr, `پرداخت شبیه‌سازی‌شدهٔ کمیسیون ${commission.contract_code}`, nowIso.slice(0, 10), actorId || null, nowIso);

  db.prepare(`
    INSERT INTO outbox (channel, recipient, template, body, status, related_type, related_id, dedupe_key, created_at)
    VALUES ('payment', ?, 'تسویهٔ کمیسیون', ?, 'simulated', 'commission', ?, ?, ?)
  `).run(ref, `پرداخت نمایشی مبلغ ${commission.amount_irr} ریال برای کمیسیون ${commission.code} ثبت شد؛ هیچ تراکنش واقعی انجام نشد.`, commissionId, `commission-paid:${commissionId}`, nowIso);

  db.prepare('INSERT INTO audit_log (staff_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(actorId || null, 'commission.pay', 'commission', commissionId, JSON.stringify({ amount_irr: commission.amount_irr, reference: ref, settlement_id: Number(settlement.lastInsertRowid) }), nowIso);
  return { ok: true, settlementId: Number(settlement.lastInsertRowid), reference: ref };
}

export function approveContract(db, contractId, actorId, nowIso = new Date().toISOString()) {
  const contract = db.prepare('SELECT * FROM contracts WHERE id = ?').get(contractId);
  if (!contract) return { error: 'not_found' };
  if (contract.status !== 'pending_approval') return { error: 'invalid_status', contract };
  db.prepare("UPDATE contracts SET status = 'active', approved_by = ?, approved_at = ? WHERE id = ?").run(actorId || null, nowIso, contractId);
  const commissions = createCommissionsForContract(db, contractId, actorId, nowIso);
  const receiptAmount = contract.contract_type === 'rent' ? Number(contract.deposit_irr || 0) : Number(contract.total_amount_irr || 0);
  if (receiptAmount > 0) {
    const ledgerCode = nextNumber(db, 'ledger_entries', 'LED');
    db.prepare(`
      INSERT INTO ledger_entries (code, contract_id, kind, direction, amount_irr, description, entry_date, status, created_by, created_at)
      VALUES (?, ?, 'contract_receipt', 'in', ?, ?, ?, 'posted', ?, ?)
    `).run(ledgerCode, contractId, receiptAmount, `دریافت شبیه‌سازی‌شدهٔ وجه قرارداد ${contract.code}`, nowIso.slice(0, 10), actorId || null, nowIso);
  }
  db.prepare('INSERT INTO audit_log (staff_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(actorId || null, 'contract.approve', 'contract', contractId, JSON.stringify({ commissions: commissions.length, receiptAmount }), nowIso);
  db.prepare(`
    INSERT INTO outbox (channel, recipient, template, body, status, related_type, related_id, dedupe_key, created_at)
    VALUES ('sms', ?, 'تأیید قرارداد', ?, 'simulated', 'contract', ?, ?, ?)
  `).run(contract.code, `قرارداد ${contract.code} در محیط نمایشی تأیید شد. هیچ پیام واقعی ارسال نشد.`, contractId, `contract-approved:${contractId}`, nowIso);
  return { ok: true, commissions: commissions.length };
}
