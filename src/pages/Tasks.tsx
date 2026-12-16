import React, { useEffect, useMemo, useState } from 'react';
import { Plus, CheckSquare, Search, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { get, post, patch, withQuery, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, Tabs, useToast, toneFor } from '../ui';
import {
  TASK_STATUS, TASK_CATEGORY, PRIORITY, faNum, formatDateTime, relativeTime, toLocalInputValue, localInputToIso, classNames,
} from '../utils';

type StaffOption = { id: number; full_name: string; role: string; is_active: number };

const TABS = [
  { key: 'all', label: 'همه' },
  { key: 'open', label: 'باز' },
  { key: 'in_progress', label: 'در حال انجام' },
  { key: 'done', label: 'انجام‌شده' },
  { key: 'overdue', label: 'معوق' },
];

function defaultDue() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toLocalInputValue(d);
}

export default function Tasks({ route }: { route: any }) {
  const { can } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState(route.query.get('overdue') === '1' ? 'overdue' : 'all');
  const [q, setQ] = useState('');
  const [searchText, setSearchText] = useState('');
  const [category, setCategory] = useState('');
  const [assignee, setAssignee] = useState('');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [staffOpts, setStaffOpts] = useState<StaffOption[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [custOpts, setCustOpts] = useState<any[]>([]);
  const [optsError, setOptsError] = useState('');
  const [form, setForm] = useState({ title: '', description: '', customer_id: '', assignee_id: '', due_at: defaultDue(), priority: 'medium', category: 'followup' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [rowBusy, setRowBusy] = useState<number | null>(null);

  const load = () => {
    setError('');
    get(withQuery('/api/tasks', {
      status: ['open', 'in_progress', 'done'].includes(tab) ? tab : '',
      overdue: tab === 'overdue' ? '1' : '',
      category,
      assignee_id: assignee,
      q: q.trim(),
    })).then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, [tab, category, assignee, q]);

  useEffect(() => {
    const t = setTimeout(() => { if (searchText !== q) setQ(searchText); }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    if (can('staff.view')) {
      get('/api/staff').then((d) => setStaffOpts((d.staff || []).filter((s: any) => s.is_active && ['advisor', 'supervisor'].includes(s.role)))).catch(() => {});
    }
  }, []);

  const openNew = () => {
    setFormError('');
    setOptsError('');
    setNewOpen(true);
    setForm({ title: '', description: '', customer_id: '', assignee_id: '', due_at: defaultDue(), priority: 'medium', category: 'followup' });
    if (custOpts.length === 0) {
      get('/api/customers?limit=300').then((d) => setCustOpts(d.items || [])).catch((e) => setOptsError(e.message));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) { setFormError('عنوان وظیفه را وارد کنید.'); return; }
    if (!form.due_at) { setFormError('زمان سررسید را مشخص کنید.'); return; }
    setBusy(true);
    try {
      const payload: any = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        due_at: localInputToIso(form.due_at),
        priority: form.priority,
        category: form.category,
      };
      if (form.customer_id) payload.customer_id = Number(form.customer_id);
      if (form.assignee_id) payload.assignee_id = Number(form.assignee_id);
      await post('/api/tasks', payload);
      toast('وظیفهٔ جدید ثبت شد.', 'success');
      setNewOpen(false);
      load();
    } catch (e2: any) {
      setFormError(e2 instanceof ApiError ? e2.message : 'ثبت وظیفه ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (task: any, status: string) => {
    setRowBusy(task.id);
    try {
      await patch(`/api/tasks/${task.id}`, { status });
      toast(status === 'done' ? `وظیفهٔ ${task.code} انجام‌شده ثبت شد.` : `وضعیت وظیفهٔ ${task.code} به «${TASK_STATUS[status]}» تغییر کرد.`, 'success');
      load();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تغییر وضعیت ناموفق بود', 'error');
    } finally {
      setRowBusy(null);
    }
  };

  const counts = data?.counts || {};
  const tabCounts = useMemo(() => ({
    all: Number(counts.open || 0) + Number(counts.in_progress || 0) + Number(counts.done || 0),
    open: Number(counts.open || 0),
    in_progress: Number(counts.in_progress || 0),
    done: Number(counts.done || 0),
    overdue: Number(counts.overdue || 0),
  }), [counts]);

  const hasFilter = Boolean(searchText || category || assignee);

  return (
    <>
      <PageHeader
        title="وظایف و پیگیری‌ها"
        subtitle="وظایف باز، در حال انجام، انجام‌شده و معوق در محدودهٔ دسترسی شما."
        actions={can('tasks.manage') ? <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> وظیفهٔ جدید</button> : null}
      />

      <div className="stats-grid stats-4">
        <div className="stat-card"><div className="stat-top"><span className="stat-label">وظایف باز</span></div><div className="stat-value">{faNum(tabCounts.open)}</div><div className="stat-hint">در انتظار شروع</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">در حال انجام</span></div><div className="stat-value">{faNum(tabCounts.in_progress)}</div><div className="stat-hint">پیگیری فعال</div></div>
        <div className="stat-card stat-danger"><div className="stat-top"><span className="stat-label">معوق</span></div><div className="stat-value">{faNum(tabCounts.overdue)}</div><div className="stat-hint">از سررسید گذشته</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">انجام‌شده</span></div><div className="stat-value">{faNum(tabCounts.done)}</div><div className="stat-hint">بسته‌شده</div></div>
      </div>

      <Panel flush>
        <div className="tabs-bar">
          <Tabs active={tab} onChange={setTab} tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: tabCounts[t.key as keyof typeof tabCounts] ?? 0 }))} />
        </div>
        <div className="filter-bar">
          <div className="filter-search">
            <Search size={16} />
            <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="عنوان یا کد وظیفه…" aria-label="جست‌وجوی وظیفه" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="دستهٔ وظیفه">
            <option value="">همهٔ دسته‌ها</option>
            {Object.entries(TASK_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {staffOpts.length > 1 ? (
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="مسئول وظیفه">
              <option value="">همهٔ مسئولان</option>
              {staffOpts.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          ) : null}
          {hasFilter ? <button className="btn btn-sm" onClick={() => { setSearchText(''); setCategory(''); setAssignee(''); }}><RotateCcw size={14} /> پاک‌کردن</button> : null}
        </div>

        {error ? <div className="panel-pad"><ErrorBox message={error} onRetry={load} /></div> : null}
        {!data && !error ? <div className="panel-pad"><Spinner /></div> : null}
        {data ? (
          data.items.length === 0 ? (
            <EmptyState title="وظیفه‌ای با این فیلتر پیدا نشد" text="فیلتر را تغییر دهید یا وظیفهٔ جدیدی ثبت کنید." icon={<CheckSquare size={22} />} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>وظیفه</th><th>مشتری</th><th>مسئول</th><th>سررسید</th><th>اولویت</th><th>دسته</th><th>وضعیت</th></tr>
                </thead>
                <tbody>
                  {data.items.map((t: any) => {
                    const overdue = Boolean(t.is_overdue);
                    return (
                      <tr key={t.id} className={t.status === 'done' ? 'row-done' : ''}>
                        <td>
                          <div className="cell-main">
                            <strong>{t.title}</strong>
                            <small className="mono">{t.code}{t.property_title ? ` · ${t.property_title}` : ''}</small>
                            {t.description ? <small>{t.description}</small> : null}
                          </div>
                        </td>
                        <td>{t.customer_name ? <a className="link" href={`#/customers/${t.customer_id}`}>{t.customer_name}</a> : '—'}</td>
                        <td>{t.assignee_name}</td>
                        <td>
                          <div className="cell-main">
                            <span className={overdue ? 'overdue-text' : ''}>{formatDateTime(t.due_at)}</span>
                            {overdue ? <small className="overdue-text"><AlertTriangle size={12} /> {relativeTime(t.due_at)}</small> : <small className="muted">{t.status !== 'done' ? relativeTime(t.due_at) : ''}</small>}
                          </div>
                        </td>
                        <td><Badge tone={toneFor(t.priority)}>{PRIORITY[t.priority] || t.priority}</Badge></td>
                        <td><span className="muted">{TASK_CATEGORY[t.category] || t.category}</span></td>
                        <td>
                          <div className="status-cell">
                            {can('tasks.manage') ? (
                              <select value={t.status} disabled={rowBusy === t.id} aria-label={`وضعیت ${t.code}`} onChange={(e) => changeStatus(t, e.target.value)}>
                                {Object.entries(TASK_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                              </select>
                            ) : <Badge tone={toneFor(t.status)}>{TASK_STATUS[t.status]}</Badge>}
                            {can('tasks.manage') && t.status !== 'done' ? (
                              <button className="icon-btn" title="انجام شد" aria-label="انجام شد" disabled={rowBusy === t.id} onClick={() => changeStatus(t, 'done')}>
                                <CheckCircle2 size={17} />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </Panel>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="ثبت وظیفهٔ جدید (نمایشی)" size="lg">
        {optsError ? <ErrorBox message={optsError} /> : null}
        <form onSubmit={submit} className="form-grid">
          {formError ? <div className="error-box span-2" role="alert">{formError}</div> : null}
          <Field label="عنوان وظیفه" required>
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="مثلاً: تماس پیگیری با مشتری" />
          </Field>
          <Field label="دسته">
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
              {Object.entries(TASK_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="مشتری مرتبط (اختیاری)">
            <select value={form.customer_id} onChange={(e) => setForm((f) => ({ ...f, customer_id: e.target.value }))}>
              <option value="">بدون مشتری</option>
              {custOpts.map((c: any) => <option key={c.id} value={c.id}>{c.full_name} — {c.code}</option>)}
            </select>
          </Field>
          {staffOpts.length > 1 ? (
            <Field label="مسئول انجام">
              <select value={form.assignee_id} onChange={(e) => setForm((f) => ({ ...f, assignee_id: e.target.value }))}>
                <option value="">خودم</option>
                {staffOpts.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label="سررسید" required>
            <input type="datetime-local" value={form.due_at} onChange={(e) => setForm((f) => ({ ...f, due_at: e.target.value }))} dir="ltr" />
          </Field>
          <Field label="اولویت">
            <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
              {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="توضیحات">
            <textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="توضیح ساختگی" />
          </Field>
          <div className="form-actions span-2">
            <button className="btn" type="button" onClick={() => setNewOpen(false)} disabled={busy}>انصراف</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'در حال ثبت…' : 'ثبت وظیفه'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
