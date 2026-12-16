import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Briefcase, Columns3, List, ArrowLeft } from 'lucide-react';
import { get, post, patch, ApiError } from '../api';
import { useApp, navigate } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, Tabs, useToast, toneFor } from '../ui';
import {
  DEAL_STAGE, DEAL_STATUS, customerNeedSummary, customerBudgetSummary, propertyPriceSummary, faNum, formatToman, formatDate, formatDateShort,
} from '../utils';

const DEAL_STAGES = ['negotiation', 'preliminary', 'contract', 'won', 'lost'];

function NewDealModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [customers, setCustomers] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    setErr('');
    setLoading(true);
    Promise.all([get('/api/customers?limit=300'), get('/api/properties')])
      .then(([c, p]) => {
        setCustomers(c.items || []);
        setProperties((p.items || []).filter((x: any) => ['active', 'reserved'].includes(x.status)));
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!customerId || !propertyId) { setErr('مشتری و فایل ملکی را انتخاب کنید.'); return; }
    setBusy(true);
    try {
      await post('/api/deals', { customer_id: Number(customerId), property_id: Number(propertyId), notes: notes.trim() || undefined });
      toast('فرصت معاملاتی جدید در مرحلهٔ مذاکره ایجاد شد.', 'success');
      setCustomerId(''); setPropertyId(''); setNotes('');
      onCreated();
    } catch (e2: any) {
      setErr(e2 instanceof ApiError ? e2.message : 'ایجاد فرصت ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="ایجاد فرصت معاملاتی جدید" size="md">
      {loading ? <Spinner /> : (
        <form onSubmit={submit} className="form-grid">
          {err ? <div className="error-box span-2" role="alert">{err}</div> : null}
          <Field label="مشتری" required>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">انتخاب کنید…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} — {c.code}</option>)}
            </select>
          </Field>
          <Field label="فایل ملکی فعال یا رزروشده" required>
            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
              <option value="">انتخاب کنید…</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.title} — {propertyPriceSummary(p)}</option>)}
            </select>
          </Field>
          <Field label="یادداشت">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="توضیح ساختگی دربارهٔ فرصت" />
          </Field>
          <div className="form-actions span-2">
            <button className="btn" type="button" onClick={onClose} disabled={busy}>انصراف</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'در حال ثبت…' : 'ایجاد فرصت'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function Pipeline() {
  const { can } = useApp();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<'board' | 'deals'>('board');
  const [newOpen, setNewOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [lostDeal, setLostDeal] = useState<any>(null);
  const [lostReason, setLostReason] = useState('');

  const load = () => {
    setError('');
    get('/api/pipeline').then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const openDeals = data.deals.filter((d: any) => d.status === 'open');
    const openValue = openDeals.reduce((s: number, d: any) => s + Number(d.value_irr || 0), 0);
    const won = data.deals.filter((d: any) => d.status === 'won').length;
    const lost = data.deals.filter((d: any) => d.status === 'lost').length;
    return { total: data.customers.length, openDeals: openDeals.length, openValue, won, lost };
  }, [data]);

  const changeDealStage = async (deal: any, stage: string, reason?: string) => {
    setBusyId(deal.id);
    try {
      await patch(`/api/pipeline/deals/${deal.id}`, { stage, loss_reason: reason });
      toast(stage === 'won' ? `فرصت ${deal.code} به موفق بسته شد و مشتری به مرحلهٔ قرارداد نهایی رفت.` : stage === 'lost' ? `فرصت ${deal.code} ناموفق ثبت شد.` : `مرحلهٔ فرصت ${deal.code} به «${DEAL_STAGE[stage]}» تغییر کرد.`, 'success');
      setLostDeal(null);
      setLostReason('');
      load();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تغییر مرحله ناموفق بود', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <><PageHeader title="تطبیق و قیف فروش" /><ErrorBox message={error} onRetry={load} /></>;
  if (!data || !stats) return <div className="page-loader"><Spinner /></div>;

  const customersByStage = (key: string) => data.customers.filter((c: any) => c.stage === key);

  return (
    <>
      <PageHeader
        title="تطبیق و قیف فروش"
        subtitle="نمای قیف مشتریان و فرصت‌های معاملاتی در محدودهٔ دسترسی شما."
        actions={can('pipeline.manage') ? <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={17} /> فرصت جدید</button> : null}
      />

      <div className="stats-grid stats-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">مشتریان در قیف</span></div><div className="stat-value">{faNum(stats.total)}</div><div className="stat-hint">در همهٔ مراحل</div></div>
        <div className="stat-card stat-brand"><div className="stat-top"><span className="stat-label">فرصت‌های باز</span></div><div className="stat-value">{faNum(stats.openDeals)}</div><div className="stat-hint">ارزش کل: {formatToman(stats.openValue, true)}</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">فرصت‌های موفق</span></div><div className="stat-value">{faNum(stats.won)}</div><div className="stat-hint">بسته‌شده به نفع مشتری</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">فرصت‌های ناموفق</span></div><div className="stat-value">{faNum(stats.lost)}</div><div className="stat-hint">با دلیل ثبت‌شده</div></div>
      </div>

      <div className="tabs-bar standalone">
        <Tabs
          active={view}
          onChange={(k) => setView(k as any)}
          tabs={[
            { key: 'board', label: 'قیف مشتریان', count: data.customers.length },
            { key: 'deals', label: 'فرصت‌های معاملاتی', count: data.deals.length },
          ]}
        />
      </div>

      {view === 'board' ? (
        <div className="board-scroll">
          <div className="board">
            {data.stages.map((st: any) => {
              const items = customersByStage(st.key);
              return (
                <div className="board-col" key={st.key}>
                  <div className="board-col-head">
                    <Badge tone={toneFor(st.key)} dot>{st.title}</Badge>
                    <span className="board-count">{faNum(items.length)}</span>
                  </div>
                  <div className="board-col-body">
                    {items.length === 0 ? <div className="board-empty">موردی نیست</div> : items.map((c: any) => (
                      <a className="board-card" href={`#/customers/${c.id}`} key={c.id}>
                        <strong>{c.full_name}</strong>
                        <small>{customerNeedSummary(c)}</small>
                        <span className="board-budget">{customerBudgetSummary(c)}</span>
                        <div className="board-card-foot">
                          <small>{c.owner_name || '—'}</small>
                          {c.next_followup_at ? <small className="follow-flag">پیگیری {formatDateShort(c.next_followup_at)}</small> : null}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <Panel flush>
          {data.deals.length === 0 ? <EmptyState title="فرصت معاملاتی ثبت نشده" icon={<Briefcase size={22} />} /> : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>فرصت</th><th>مشتری</th><th>فایل</th><th>مبلغ</th><th>مسئول</th><th>باز شده</th><th>وضعیت</th><th>مرحله</th></tr>
                </thead>
                <tbody>
                  {data.deals.map((d: any) => (
                    <tr key={d.id}>
                      <td><div className="cell-main"><strong>{d.title}</strong><small className="mono">{d.code}{d.loss_reason ? ` · دلیل: ${d.loss_reason}` : ''}</small></div></td>
                      <td><a className="link" href={`#/customers/${d.customer_id}`}>{d.customer_name}</a></td>
                      <td>{d.property_title || '—'}</td>
                      <td className="amount">{formatToman(d.value_irr, true)}</td>
                      <td>{d.owner_name || '—'}</td>
                      <td>{formatDate(d.opened_at)}</td>
                      <td><Badge tone={toneFor(d.status)}>{DEAL_STATUS[d.status] || d.status}</Badge></td>
                      <td>
                        {d.status === 'open' && can('pipeline.manage') ? (
                          <select
                            value={d.stage}
                            disabled={busyId === d.id}
                            aria-label={`تغییر مرحلهٔ ${d.code}`}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === d.stage) return;
                              if (val === 'lost') { setLostDeal(d); setLostReason(''); return; }
                              changeDealStage(d, val);
                            }}
                          >
                            {DEAL_STAGES.map((s) => <option key={s} value={s}>{DEAL_STAGE[s]}</option>)}
                          </select>
                        ) : <Badge tone={toneFor(d.stage)}>{DEAL_STAGE[d.stage] || d.stage}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <NewDealModal open={newOpen} onClose={() => setNewOpen(false)} onCreated={() => { setNewOpen(false); load(); setView('deals'); }} />

      <Modal
        open={Boolean(lostDeal)}
        onClose={() => setLostDeal(null)}
        title={`ثبت ناموفق شدن فرصت ${lostDeal?.code || ''}`}
        size="sm"
        footer={(
          <>
            <button className="btn" onClick={() => setLostDeal(null)}>انصراف</button>
            <button className="btn btn-primary" disabled={busyId !== null} onClick={() => lostDeal && changeDealStage(lostDeal, 'lost', lostReason.trim() || 'انصراف مشتری')}>ثبت ناموفق</button>
          </>
        )}
      >
        <div className="stack">
          <p className="muted">با ثبت ناموفق، فرصت بسته می‌شود و مشتری به مرحلهٔ «از دست‌رفته» منتقل می‌گردد.</p>
          <Field label="دلیل ناموفق بودن">
            <input value={lostReason} onChange={(e) => setLostReason(e.target.value)} placeholder="مثلاً: اختلاف قیمت یا انصراف مشتری" />
          </Field>
        </div>
      </Modal>
    </>
  );
}
