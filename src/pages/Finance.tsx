import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus, FileText, Wallet, Landmark, Send, Handshake, CheckCircle2, Eye, Search, RotateCcw, Info,
} from 'lucide-react';
import { get, post, withQuery, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, Tabs, useToast, toneFor } from '../ui';
import {
  CONTRACT_STATUS, COMMISSION_STATUS, COMMISSION_ROLE, LEDGER_KIND, CHANNEL,
  faNum, formatToman, formatDate, formatDateTime, formatDateShort, todayInputDate, classNames,
} from '../utils';

type TabKey = 'contracts' | 'commissions' | 'settlements' | 'ledger' | 'outbox';

function CommissionsTable({ items, canPay, onPay, busyId }: { items: any[]; canPay: boolean; onPay: (c: any) => void; busyId: number | null }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th>کد</th><th>قرارداد</th><th>ذی‌نفع</th><th>نقش</th><th>مبنای محاسبه</th><th>نرخ</th><th>مبلغ کمیسیون</th><th>وضعیت</th>{canPay ? <th>عملیات</th> : null}</tr>
        </thead>
        <tbody>
          {items.map((c: any) => (
            <tr key={c.id}>
              <td className="mono">{c.code}</td>
              <td className="mono">{c.contract_code}</td>
              <td>{c.staff_name}</td>
              <td><Badge tone="neutral">{COMMISSION_ROLE[c.role_type] || c.role_type}</Badge></td>
              <td className="amount">{formatToman(c.basis_amount_irr, true)}</td>
              <td>{faNum(Math.round(Number(c.rate_bps) / 100))}٪</td>
              <td className="amount strong-amount">{formatToman(c.amount_irr)}</td>
              <td><Badge tone={toneFor(c.status)} dot>{COMMISSION_STATUS[c.status] || c.status}</Badge></td>
              {canPay ? (
                <td>
                  {c.status === 'pending' ? (
                    <button className="btn btn-sm btn-primary" disabled={busyId === c.id} onClick={() => onPay(c)}>
                      <Wallet size={14} /> {busyId === c.id ? 'در حال ثبت…' : 'پرداخت نمایشی'}
                    </button>
                  ) : <small className="muted">{c.paid_at ? formatDateShort(c.paid_at) : '—'}</small>}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NewContractModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: any) => void }) {
  const toast = useToast();
  const [deals, setDeals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dealId, setDealId] = useState('');
  const [startDate, setStartDate] = useState(todayInputDate());
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setErr('');
    setLoading(true);
    get('/api/finance/deals').then((d) => setDeals(d.items || [])).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, [open]);

  const selected = deals.find((d) => String(d.id) === dealId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!dealId) { setErr('معامله را انتخاب کنید.'); return; }
    setBusy(true);
    try {
      const payload: any = { deal_id: Number(dealId), start_date: startDate || undefined, notes: notes.trim() || undefined };
      if (endDate) payload.end_date = endDate;
      const res = await post('/api/finance/contracts', payload);
      const created = await get(`/api/finance/contracts/${res.id}`);
      toast('قرارداد نمایشی ثبت شد و در انتظار تأیید است.', 'success');
      onCreated(created.contract);
    } catch (e2: any) {
      setErr(e2 instanceof ApiError ? e2.message : 'ثبت قرارداد ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="ثبت قرارداد جدید (نمایشی)" size="lg">
      {loading ? <Spinner label="در حال دریافت معاملات بدون قرارداد…" /> : (
        <form onSubmit={submit} className="form-grid">
          {err ? <div className="error-box span-2" role="alert">{err}</div> : null}
          <Field label="معامله (فرصت) بدون قرارداد" required hint="نوع قرارداد (فروش یا اجاره) و مبلغ کل از مشخصات فایل محاسبه می‌شود.">
            <select value={dealId} onChange={(e) => setDealId(e.target.value)}>
              <option value="">انتخاب کنید…</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.customer_name} — {d.property_title} ({d.deal_type === 'rent' ? 'اجاره' : 'فروش'})
                </option>
              ))}
            </select>
          </Field>
          {selected ? (
            <div className="note-box span-2">
              <strong>{selected.title}</strong>
              <p>
                {selected.customer_name} · {selected.property_title} · مسیر رسیدگی: {selected.owner_name || '—'}
                {selected.deal_type === 'rent'
                  ? ` · ودیعه ${formatToman(selected.deposit_irr, true)} و اجارهٔ ماهانه ${formatToman(selected.monthly_rent_irr, true)}`
                  : ` · قیمت ${formatToman(selected.price_irr, true)}`}
              </p>
            </div>
          ) : null}
          <Field label="تاریخ شروع">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} dir="ltr" />
          </Field>
          <Field label="تاریخ پایان (اختیاری)">
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} dir="ltr" />
          </Field>
          <Field label="یادداشت قرارداد">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="توضیح ساختگی قرارداد" />
          </Field>
          <div className="form-actions span-2">
            <button className="btn" type="button" onClick={onClose} disabled={busy}>انصراف</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'در حال ثبت…' : 'ثبت قرارداد'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function Finance({ route }: { route: any }) {
  const { can } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>(['contracts', 'commissions', 'settlements', 'ledger', 'outbox'].includes(route.query.get('tab') || '') ? route.query.get('tab') : 'contracts');
  const [summary, setSummary] = useState<any>(null);
  const [summaryError, setSummaryError] = useState('');

  const [contracts, setContracts] = useState<any>(null);
  const [contractsError, setContractsError] = useState('');
  const [cFilters, setCFilters] = useState({ status: '', contract_type: '', q: route.query.get('q') || '' });
  const [searchText, setSearchText] = useState(route.query.get('q') || '');

  const [commissions, setCommissions] = useState<any>(null);
  const [commissionsError, setCommissionsError] = useState('');
  const [commStatus, setCommStatus] = useState('');
  const [settlements, setSettlements] = useState<any>(null);
  const [settlementsError, setSettlementsError] = useState('');
  const [ledger, setLedger] = useState<any>(null);
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState({ kind: '', direction: '' });
  const [outbox, setOutbox] = useState<any>(null);
  const [outboxError, setOutboxError] = useState('');
  const [outboxChannel, setOutboxChannel] = useState('');

  const [detail, setDetail] = useState<any>(null);
  const [detailError, setDetailError] = useState('');
  const [detailBusy, setDetailBusy] = useState(false);
  const [payBusy, setPayBusy] = useState<number | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  const loadSummary = () => {
    setSummaryError('');
    get('/api/finance/summary').then(setSummary).catch((e) => setSummaryError(e.message));
  };
  useEffect(loadSummary, []);

  const loadContracts = () => {
    setContractsError('');
    get(withQuery('/api/finance/contracts', { status: cFilters.status, contract_type: cFilters.contract_type, q: cFilters.q.trim() }))
      .then(setContracts).catch((e) => setContractsError(e.message));
  };
  useEffect(() => { if (tab === 'contracts') loadContracts(); }, [tab, cFilters]);

  useEffect(() => {
    const t = setTimeout(() => { if (searchText !== cFilters.q) setCFilters((f) => ({ ...f, q: searchText })); }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const loadCommissions = () => {
    setCommissionsError('');
    get(withQuery('/api/finance/commissions', { status: commStatus })).then(setCommissions).catch((e) => setCommissionsError(e.message));
  };
  useEffect(() => { if (tab === 'commissions') loadCommissions(); }, [tab, commStatus]);

  const loadSettlements = () => {
    setSettlementsError('');
    get('/api/finance/settlements').then(setSettlements).catch((e) => setSettlementsError(e.message));
  };
  useEffect(() => { if (tab === 'settlements') loadSettlements(); }, [tab]);

  const loadLedger = () => {
    setLedgerError('');
    get(withQuery('/api/finance/ledger', { kind: ledgerFilter.kind, direction: ledgerFilter.direction })).then(setLedger).catch((e) => setLedgerError(e.message));
  };
  useEffect(() => { if (tab === 'ledger') loadLedger(); }, [tab, ledgerFilter]);

  const loadOutbox = () => {
    setOutboxError('');
    get('/api/finance/outbox').then(setOutbox).catch((e) => setOutboxError(e.message));
  };
  useEffect(() => { if (tab === 'outbox') loadOutbox(); }, [tab]);

  const openDetail = (id: number) => {
    setDetailError('');
    setDetail(null);
    get(`/api/finance/contracts/${id}`).then(setDetail).catch((e) => setDetailError(e.message));
  };

  const approveContract = async (id: number) => {
    setDetailBusy(true);
    try {
      const res = await post(`/api/finance/contracts/${id}/approve`, {});
      const count = typeof res.commissions === 'number' ? res.commissions : (res.commissions || []).length;
      toast(`قرارداد تأیید شد و ${faNum(count)} ردیف کمیسیون در انتظار پرداخت ایجاد گردید.`, 'success');
      openDetail(id);
      loadContracts();
      loadSummary();
      if (tab === 'commissions') loadCommissions();
      if (tab === 'outbox') loadOutbox();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تأیید قرارداد ناموفق بود', 'error');
    } finally {
      setDetailBusy(false);
    }
  };

  const payCommission = async (c: any) => {
    setPayBusy(c.id);
    try {
      const res = await post(`/api/finance/commissions/${c.id}/pay`, {});
      toast(`پرداخت نمایشی کمیسیون ${c.code} ثبت شد؛ مرجع شبیه‌سازی‌شده: ${res.reference} — هیچ پرداخت واقعی انجام نشد.`, 'success');
      loadSummary();
      if (tab === 'commissions') loadCommissions();
      if (tab === 'settlements') loadSettlements();
      if (tab === 'ledger') loadLedger();
      if (detail) openDetail(detail.contract.id);
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'ثبت پرداخت نمایشی ناموفق بود', 'error');
    } finally {
      setPayBusy(null);
    }
  };

  const commPending = summary?.commissions_by_status?.find((r: any) => r.status === 'pending');
  const commPaid = summary?.commissions_by_status?.find((r: any) => r.status === 'paid');
  const contractActive = summary?.contracts_by_status?.find((r: any) => r.status === 'active');
  const contractPending = summary?.contracts_by_status?.find((r: any) => r.status === 'pending_approval');

  const filteredOutbox = useMemo(() => (outbox?.items || []).filter((o: any) => !outboxChannel || o.channel === outboxChannel), [outbox, outboxChannel]);

  const tabs: Array<{ key: TabKey; label: string; count?: number | string }> = [
    { key: 'contracts', label: 'قراردادها', count: contracts ? contracts.items.length : undefined },
    { key: 'commissions', label: 'کمیسیون‌ها', count: commissions ? commissions.items.length : undefined },
    { key: 'settlements', label: 'تسویه‌ها', count: settlements ? settlements.items.length : undefined },
    { key: 'ledger', label: 'دفتر مالی', count: ledger ? ledger.items.length : undefined },
    { key: 'outbox', label: 'صندوق خروجی شبیه‌سازی', count: outbox ? outbox.items.length : undefined },
  ];

  return (
    <>
      <PageHeader
        title="مالی و قراردادها"
        subtitle="قراردادها، کمیسیون‌ها، تسویه‌ها و دفتر مالی نمایشی. همهٔ مبالغ ساختگی‌اند و هیچ پرداخت واقعی انجام نمی‌شود."
        actions={summary?.can_manage_contracts ? <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={17} /> قرارداد جدید</button> : null}
      />

      <div className="rules-note banner-note">
        <Info size={16} />
        <span>
          کانال‌های پیام و پرداخت در حالت شبیه‌سازی هستند؛ مراجع پرداخت با پیشوند <strong className="mono" dir="ltr">MOCK-PAY</strong> ثبت می‌شوند و پیام‌ها فقط در صندوق خروجی محلی باقی می‌مانند.
        </span>
      </div>

      {summaryError ? <ErrorBox message={summaryError} onRetry={loadSummary} /> : null}
      {!summary && !summaryError ? <div className="page-loader"><Spinner /></div> : null}
      {summary ? (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-top"><span className="stat-label">قراردادهای فعال</span><span className="stat-icon"><FileText size={18} /></span></div>
            <div className="stat-value">{faNum(Number(contractActive?.count || 0))}</div>
            <div className="stat-hint">{faNum(Number(contractPending?.count || 0))} قرارداد در انتظار تأیید</div>
          </div>
          <div className="stat-card stat-brand">
            <div className="stat-top"><span className="stat-label">کمیسیون در انتظار پرداخت</span><span className="stat-icon"><Wallet size={18} /></span></div>
            <div className="stat-value">{formatToman(Number(commPending?.total || 0), true)}</div>
            <div className="stat-hint">{faNum(Number(commPending?.count || 0))} مورد · پرداخت‌شده: {formatToman(Number(commPaid?.total || 0), true)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-top"><span className="stat-label">ورودی دفتر نمایشی</span><span className="stat-icon"><Landmark size={18} /></span></div>
            <div className="stat-value">{formatToman(Number(summary.ledger.inflow || 0), true)}</div>
            <div className="stat-hint">مجموع سندهای دریافت</div>
          </div>
          <div className="stat-card stat-lime">
            <div className="stat-top"><span className="stat-label">خالص دفتر نمایشی</span><span className="stat-icon"><Handshake size={18} /></span></div>
            <div className="stat-value">{formatToman(Number(summary.ledger.net || 0), true)}</div>
            <div className="stat-hint">خروجی: {formatToman(Number(summary.ledger.outflow || 0), true)}</div>
          </div>
        </div>
      ) : null}

      <Panel flush className="tabs-panel">
        <div className="tabs-bar">
          <Tabs active={tab} onChange={(k) => setTab(k as TabKey)} tabs={tabs} />
        </div>

        {tab === 'contracts' ? (
          <>
            <div className="filter-bar">
              <div className="filter-search">
                <Search size={16} />
                <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="کد قرارداد، مشتری یا فایل…" aria-label="جست‌وجوی قرارداد" />
              </div>
              <select value={cFilters.status} onChange={(e) => setCFilters((f) => ({ ...f, status: e.target.value }))} aria-label="وضعیت قرارداد">
                <option value="">همهٔ وضعیت‌ها</option>
                {Object.entries(CONTRACT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={cFilters.contract_type} onChange={(e) => setCFilters((f) => ({ ...f, contract_type: e.target.value }))} aria-label="نوع قرارداد">
                <option value="">فروش و اجاره</option>
                <option value="sale">فروش</option>
                <option value="rent">اجاره</option>
              </select>
              {(cFilters.status || cFilters.contract_type || searchText) ? (
                <button className="btn btn-sm" onClick={() => { setSearchText(''); setCFilters({ status: '', contract_type: '', q: '' }); }}><RotateCcw size={14} /> پاک‌کردن</button>
              ) : null}
            </div>
            {contractsError ? <div className="panel-pad"><ErrorBox message={contractsError} onRetry={loadContracts} /></div> : null}
            {!contracts && !contractsError ? <div className="panel-pad"><Spinner /></div> : null}
            {contracts ? (
              contracts.items.length === 0 ? <EmptyState title="قراردادی با این فیلتر پیدا نشد" icon={<FileText size={22} />} /> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>قرارداد</th><th>نوع</th><th>مشتری / فایل</th><th>مبلغ کل</th><th>کمیسیون (پیش‌نمایش)</th><th>وضعیت</th><th>ثبت‌کننده</th><th>عملیات</th></tr>
                    </thead>
                    <tbody>
                      {contracts.items.map((c: any) => (
                        <tr key={c.id}>
                          <td><div className="cell-main"><strong className="mono">{c.code}</strong><small>{c.start_date} تا {c.end_date || '—'}</small></div></td>
                          <td><Badge tone={c.contract_type === 'rent' ? 'info' : 'neutral'}>{c.contract_type === 'rent' ? 'اجاره' : 'فروش'}</Badge></td>
                          <td><div className="cell-main"><strong>{c.customer_name}</strong><small>{c.property_title} <span className="mono">({c.property_code})</span></small></div></td>
                          <td className="amount">
                            {formatToman(c.total_amount_irr, true)}
                            {c.contract_type === 'rent' ? <small className="cell-sub">ودیعه {formatToman(c.deposit_irr, true)} · اجاره {formatToman(c.monthly_rent_irr, true)}</small> : null}
                          </td>
                          <td className="amount">
                            {c.status === 'pending_approval' ? <span>{formatToman(c.commission_preview?.total, true)} <small className="muted">(پس از تأیید)</small></span> : formatToman(c.commission_total_irr, true)}
                            <small className="cell-sub">{faNum(c.commission_count || 0)} ردیف · {faNum(c.pending_commission_count || 0)} در انتظار</small>
                          </td>
                          <td><Badge tone={toneFor(c.status)} dot>{CONTRACT_STATUS[c.status] || c.status}</Badge></td>
                          <td>{c.created_by_name || '—'}</td>
                          <td>
                            <div className="inline-actions">
                              <button className="btn btn-sm" onClick={() => openDetail(c.id)}><Eye size={14} /> جزئیات</button>
                              {c.status === 'pending_approval' && contracts.can_manage ? (
                                <button className="btn btn-sm btn-primary" disabled={detailBusy} onClick={() => approveContract(c.id)}><CheckCircle2 size={14} /> تأیید</button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </>
        ) : null}

        {tab === 'commissions' ? (
          <>
            <div className="filter-bar compact">
              <div className="tabs mini-tabs">
                {[{ k: '', l: 'همه' }, { k: 'pending', l: 'در انتظار پرداخت' }, { k: 'paid', l: 'پرداخت‌شده' }].map((x) => (
                  <button key={x.k} className={classNames('tab', commStatus === x.k && 'active')} onClick={() => setCommStatus(x.k)}>{x.l}</button>
                ))}
              </div>
              {commissions?.totals?.length ? (
                <span className="muted small">
                  {commissions.totals.map((t: any) => `${COMMISSION_STATUS[t.status] || t.status}: ${faNum(t.count)} مورد — ${formatToman(t.total, true)}`).join(' · ')}
                </span>
              ) : null}
            </div>
            {commissionsError ? <div className="panel-pad"><ErrorBox message={commissionsError} onRetry={loadCommissions} /></div> : null}
            {!commissions && !commissionsError ? <div className="panel-pad"><Spinner /></div> : null}
            {commissions ? (
              commissions.items.length === 0 ? <EmptyState title="کمیسیونی با این فیلتر پیدا نشد" icon={<Wallet size={22} />} /> : (
                <CommissionsTable items={commissions.items} canPay={commissions.can_pay} onPay={payCommission} busyId={payBusy} />
              )
            ) : null}
          </>
        ) : null}

        {tab === 'settlements' ? (
          <>
            {settlementsError ? <div className="panel-pad"><ErrorBox message={settlementsError} onRetry={loadSettlements} /></div> : null}
            {!settlements && !settlementsError ? <div className="panel-pad"><Spinner /></div> : null}
            {settlements ? (
              settlements.items.length === 0 ? <EmptyState title="تسویه‌ای ثبت نشده" icon={<Wallet size={22} />} /> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کد تسویه</th><th>قرارداد</th><th>ذی‌نفع</th><th>مبلغ</th><th>روش</th><th>مرجع شبیه‌سازی‌شده</th><th>وضعیت</th><th>زمان ثبت</th></tr></thead>
                    <tbody>
                      {settlements.items.map((s: any) => (
                        <tr key={s.id}>
                          <td className="mono">{s.code}</td>
                          <td className="mono">{s.contract_code}</td>
                          <td>{s.staff_name}</td>
                          <td className="amount">{formatToman(s.amount_irr)}</td>
                          <td>{s.method}</td>
                          <td className="mono">{s.reference_mock || '—'}</td>
                          <td><Badge tone="ok" dot>پرداخت نمایشی</Badge></td>
                          <td>{formatDateTime(s.paid_at || s.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </>
        ) : null}

        {tab === 'ledger' ? (
          <>
            <div className="filter-bar compact">
              <select value={ledgerFilter.kind} onChange={(e) => setLedgerFilter((f) => ({ ...f, kind: e.target.value }))} aria-label="نوع سند">
                <option value="">همهٔ انواع سند</option>
                {Object.entries(LEDGER_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={ledgerFilter.direction} onChange={(e) => setLedgerFilter((f) => ({ ...f, direction: e.target.value }))} aria-label="جهت سند">
                <option value="">ورودی و خروجی</option>
                <option value="in">ورودی</option>
                <option value="out">خروجی</option>
              </select>
            </div>
            {ledgerError ? <div className="panel-pad"><ErrorBox message={ledgerError} onRetry={loadLedger} /></div> : null}
            {!ledger && !ledgerError ? <div className="panel-pad"><Spinner /></div> : null}
            {ledger ? (
              ledger.items.length === 0 ? <EmptyState title="سندی با این فیلتر پیدا نشد" icon={<Landmark size={22} />} /> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کد سند</th><th>تاریخ</th><th>نوع</th><th>جهت</th><th>مبلغ</th><th>قرارداد</th><th>شرح</th><th>ثبت‌کننده</th></tr></thead>
                    <tbody>
                      {ledger.items.map((l: any) => (
                        <tr key={l.id}>
                          <td className="mono">{l.code}</td>
                          <td>{formatDate(l.entry_date)}</td>
                          <td>{LEDGER_KIND[l.kind] || l.kind}</td>
                          <td><Badge tone={l.direction === 'in' ? 'ok' : 'warn'} dot>{l.direction === 'in' ? 'ورودی' : 'خروجی'}</Badge></td>
                          <td className="amount">{formatToman(l.amount_irr)}</td>
                          <td className="mono">{l.contract_code || '—'}</td>
                          <td>{l.description}</td>
                          <td>{l.created_by_name || 'سامانه'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </>
        ) : null}

        {tab === 'outbox' ? (
          <>
            <div className="filter-bar compact">
              <div className="tabs mini-tabs">
                {[{ k: '', l: 'همه کانال‌ها' }, ...Object.entries(CHANNEL).map(([k, l]) => ({ k, l }))].map((x) => (
                  <button key={x.k} className={classNames('tab', outboxChannel === x.k && 'active')} onClick={() => setOutboxChannel(x.k)}>{x.l}</button>
                ))}
              </div>
              <span className="muted small"><Send size={13} /> همهٔ پیام‌ها شبیه‌سازی‌شده‌اند و هیچ پیامی ارسال نشده است.</span>
            </div>
            {outboxError ? <div className="panel-pad"><ErrorBox message={outboxError} onRetry={loadOutbox} /></div> : null}
            {!outbox && !outboxError ? <div className="panel-pad"><Spinner /></div> : null}
            {outbox ? (
              filteredOutbox.length === 0 ? <EmptyState title="پیامی در صندوق خروجی نیست" text="با ثبت پیشنهاد شبیه‌سازی‌شده، یادآورها یا اجرای خودکارسازی، پیام‌ها اینجا ثبت می‌شوند." icon={<Send size={22} />} /> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کانال</th><th>قالب</th><th>گیرندهٔ ساختگی</th><th>متن پیام</th><th>وضعیت</th><th>زمان ثبت</th></tr></thead>
                    <tbody>
                      {filteredOutbox.map((o: any) => (
                        <tr key={o.id}>
                          <td><Badge tone="info">{CHANNEL[o.channel] || o.channel}</Badge></td>
                          <td>{o.template}</td>
                          <td className="mono" dir="ltr">{o.recipient}</td>
                          <td className="outbox-body">{o.body}</td>
                          <td><Badge tone="warn" dot>شبیه‌سازی‌شده</Badge></td>
                          <td>{formatDateTime(o.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
          </>
        ) : null}
      </Panel>

      <NewContractModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(contract) => {
          setNewOpen(false);
          loadContracts();
          loadSummary();
          if (contract?.id) openDetail(contract.id);
        }}
      />

      <Modal open={Boolean(detail) || Boolean(detailError)} onClose={() => { setDetail(null); setDetailError(''); }} title={detail ? `جزئیات قرارداد ${detail.contract.code}` : 'جزئیات قرارداد'} size="xl">
        {detailError ? <ErrorBox message={detailError} /> : null}
        {!detail && !detailError ? <Spinner /> : null}
        {detail ? (
          <div className="stack">
            <div className="detail-head-row">
              <div className="chip-inline">
                <Badge tone={toneFor(detail.contract.status)} dot>{CONTRACT_STATUS[detail.contract.status]}</Badge>
                <Badge tone={detail.contract.contract_type === 'rent' ? 'info' : 'neutral'}>{detail.contract.contract_type === 'rent' ? 'اجاره' : 'فروش'}</Badge>
                <Badge tone="neutral">{detail.contract.deal_code || 'بدون معامله'}</Badge>
              </div>
              {detail.contract.status === 'pending_approval' && summary?.can_manage_contracts ? (
                <button className="btn btn-primary btn-sm" disabled={detailBusy} onClick={() => approveContract(detail.contract.id)}>
                  <CheckCircle2 size={15} /> {detailBusy ? 'در حال تأیید…' : 'تأیید قرارداد و ایجاد کمیسیون‌ها'}
                </button>
              ) : null}
            </div>

            <div className="kv-grid">
              <div className="kv-card"><small>مبلغ کل قرارداد</small><strong className="amount big-amount">{formatToman(detail.contract.total_amount_irr)}</strong></div>
              {detail.contract.contract_type === 'rent' ? (
                <>
                  <div className="kv-card"><small>ودیعه</small><strong className="amount">{formatToman(detail.contract.deposit_irr)}</strong></div>
                  <div className="kv-card"><small>اجارهٔ ماهانه</small><strong className="amount">{formatToman(detail.contract.monthly_rent_irr)}</strong></div>
                </>
              ) : null}
              <div className="kv-card"><small>کمیسیون کل</small><strong className="amount">{formatToman(detail.contract.commission_preview?.total || 0)}</strong></div>
            </div>

            <div className="kv-list">
              <div><span>مشتری</span><strong>{detail.contract.customer_name}</strong></div>
              <div><span>فایل ملکی</span><strong>{detail.contract.property_title} <span className="mono">({detail.contract.property_code})</span></strong></div>
              <div><span>بازهٔ قرارداد</span><strong>{detail.contract.start_date} تا {detail.contract.end_date || '—'}</strong></div>
              <div><span>ثبت‌کننده / تأییدکننده</span><strong>{detail.contract.created_by_name || '—'} / {detail.contract.approved_by_name || 'در انتظار تأیید'}</strong></div>
              <div><span>نرخ کمیسیون</span><strong>فروش {faNum(detail.contract.commission_sale_bps)} صدم‌درصد (bps) · اجاره {faNum(detail.contract.commission_rent_bps)} صدم‌درصد (bps)</strong></div>
              <div><span>سهم‌ها</span><strong className="mono" dir="ltr">{detail.contract.commission_split}</strong></div>
              {detail.contract.notes ? <div><span>یادداشت</span><strong>{detail.contract.notes}</strong></div> : null}
            </div>

            <div>
              <h4 className="sub-title">ردیف‌های کمیسیون</h4>
              {detail.commissions.length === 0 ? (
                <p className="muted">{detail.contract.status === 'pending_approval' ? 'کمیسیون‌ها پس از تأیید قرارداد به‌صورت خودکار و با همین مبالغ پیش‌نمایش ایجاد می‌شوند.' : 'کمیسیونی برای این قرارداد ثبت نشده است.'}</p>
              ) : (
                <CommissionsTable items={detail.commissions.map((c: any) => ({ ...c, contract_code: detail.contract.code }))} canPay={Boolean(commissions?.can_pay || summary?.can_pay)} onPay={payCommission} busyId={payBusy} />
              )}
            </div>

            {detail.settlements.length > 0 ? (
              <div>
                <h4 className="sub-title">تسویه‌های این قرارداد</h4>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کد</th><th>ذی‌نفع</th><th>مبلغ</th><th>مرجع شبیه‌سازی‌شده</th><th>زمان</th></tr></thead>
                    <tbody>
                      {detail.settlements.map((s: any) => (
                        <tr key={s.id}><td className="mono">{s.code}</td><td>{s.staff_name}</td><td className="amount">{formatToman(s.amount_irr)}</td><td className="mono">{s.reference_mock}</td><td>{formatDateTime(s.paid_at || s.created_at)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {detail.ledger.length > 0 ? (
              <div>
                <h4 className="sub-title">سندهای دفتر مالی این قرارداد</h4>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کد</th><th>نوع</th><th>جهت</th><th>مبلغ</th><th>شرح</th><th>تاریخ</th></tr></thead>
                    <tbody>
                      {detail.ledger.map((l: any) => (
                        <tr key={l.id}>
                          <td className="mono">{l.code}</td>
                          <td>{LEDGER_KIND[l.kind] || l.kind}</td>
                          <td><Badge tone={l.direction === 'in' ? 'ok' : 'warn'}>{l.direction === 'in' ? 'ورودی' : 'خروجی'}</Badge></td>
                          <td className="amount">{formatToman(l.amount_irr)}</td>
                          <td>{l.description}</td>
                          <td>{formatDate(l.entry_date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}
