import React, { useEffect, useMemo, useState } from 'react';
import { Plus, CalendarDays, Clock, MapPin, CheckCircle2, XCircle, UserX, Pencil } from 'lucide-react';
import { get, post, patch, withQuery, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, Tabs, useToast, toneFor } from '../ui';
import {
  VISIT_STATUS, faNum, formatDate, formatTime, formatWeekday, formatDateTime, toLocalInputValue, localInputToIso, classNames,
} from '../utils';

const STATUS_TABS = [
  { key: 'all', label: 'همه' },
  { key: 'scheduled', label: 'زمان‌بندی‌شده' },
  { key: 'completed', label: 'انجام‌شده' },
  { key: 'cancelled', label: 'لغوشده' },
  { key: 'no_show', label: 'عدم حضور مشتری' },
];

function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return toLocalInputValue(d);
}

export default function Visits({ route }: { route: any }) {
  const { can } = useApp();
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState(route.query.get('status') || 'all');
  const [staffFilter, setStaffFilter] = useState('');
  const [todayOnly, setTodayOnly] = useState(route.query.get('today') === '1');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [custOpts, setCustOpts] = useState<any[]>([]);
  const [propOpts, setPropOpts] = useState<any[]>([]);
  const [optsError, setOptsError] = useState('');
  const [form, setForm] = useState({ customer_id: '', property_id: '', staff_id: '', start_at: defaultStart(), duration_minutes: '45', title: '', location: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [resultVisit, setResultVisit] = useState<any>(null);
  const [resultStatus, setResultStatus] = useState('completed');
  const [resultText, setResultText] = useState('');
  const [resultBusy, setResultBusy] = useState(false);
  const [resultError, setResultError] = useState('');

  const load = () => {
    setError('');
    get(withQuery('/api/visits', { status: statusFilter === 'all' ? '' : statusFilter, staff_id: staffFilter }))
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [statusFilter, staffFilter]);

  const openNew = () => {
    setFormError('');
    setOptsError('');
    setNewOpen(true);
    setForm((f) => ({ ...f, customer_id: '', property_id: '', title: '', location: '', notes: '', start_at: defaultStart(), staff_id: '' }));
    if (custOpts.length === 0 || propOpts.length === 0) {
      Promise.all([get('/api/customers?limit=300'), get('/api/properties')])
        .then(([c, p]) => {
          setCustOpts(c.items || []);
          setPropOpts((p.items || []).filter((x: any) => ['active', 'reserved'].includes(x.status)));
        })
        .catch((e) => setOptsError(e.message));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.customer_id || !form.property_id) { setFormError('مشتری و فایل ملکی را انتخاب کنید.'); return; }
    if (!form.start_at) { setFormError('زمان شروع جلسه را مشخص کنید.'); return; }
    setBusy(true);
    try {
      const payload: any = {
        customer_id: Number(form.customer_id),
        property_id: Number(form.property_id),
        start_at: localInputToIso(form.start_at),
        duration_minutes: Number(form.duration_minutes) || 45,
        title: form.title.trim() || undefined,
        location: form.location.trim() || undefined,
        notes: form.notes.trim() || undefined,
      };
      if (form.staff_id) payload.staff_id = Number(form.staff_id);
      await post('/api/visits', payload);
      toast('جلسه/بازدید نمایشی زمان‌بندی شد و در فعالیت‌های مشتری ثبت گردید.', 'success');
      setNewOpen(false);
      load();
    } catch (e2: any) {
      setFormError(e2 instanceof ApiError ? e2.message : 'ثبت جلسه ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  const openResult = (v: any) => {
    setResultVisit(v);
    setResultStatus('completed');
    setResultText('');
    setResultError('');
  };

  const submitResult = async () => {
    if (!resultVisit) return;
    setResultError('');
    setResultBusy(true);
    try {
      await patch(`/api/visits/${resultVisit.id}`, { status: resultStatus, result: resultText.trim() || undefined });
      toast(`نتیجهٔ جلسه ثبت شد: ${VISIT_STATUS[resultStatus]}.`, 'success');
      setResultVisit(null);
      load();
    } catch (e: any) {
      setResultError(e instanceof ApiError ? e.message : 'ثبت نتیجه ناموفق بود');
    } finally {
      setResultBusy(false);
    }
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: 0 };
    for (const c of data?.counts || []) { map[c.status] = Number(c.count); map.all += Number(c.count); }
    return map;
  }, [data]);

  const items = useMemo(() => {
    const rows = data?.items || [];
    if (!todayOnly || !data?.today) return rows;
    const [s, e] = data.today;
    return rows.filter((v: any) => v.start_at >= s && v.start_at < e);
  }, [data, todayOnly]);

  return (
    <>
      <PageHeader
        title="جلسات و بازدیدها"
        subtitle="زمان‌بندی، ثبت نتیجه و جلوگیری از تداخل زمانی؛ همهٔ جلسات نمایشی هستند."
        actions={can('visits.manage') ? <button className="btn btn-primary" onClick={openNew}><Plus size={17} /> جلسه/بازدید جدید</button> : null}
      />

      <Panel flush>
        <div className="tabs-bar">
          <Tabs
            active={statusFilter}
            onChange={setStatusFilter}
            tabs={STATUS_TABS.map((t) => ({ key: t.key, label: t.label, count: counts[t.key] ?? 0 }))}
          />
        </div>
        <div className="filter-bar compact">
          {data?.staff?.length > 1 ? (
            <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} aria-label="فیلتر مشاور">
              <option value="">همهٔ مشاوران</option>
              {data.staff.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          ) : <span className="muted small">محدودهٔ نمایش: جلسات در دسترس شما</span>}
          <label className="check-inline">
            <input type="checkbox" checked={todayOnly} onChange={(e) => setTodayOnly(e.target.checked)} />
            فقط جلسات امروز
          </label>
        </div>

        {error ? <div className="panel-pad"><ErrorBox message={error} onRetry={load} /></div> : null}
        {!data && !error ? <div className="panel-pad"><Spinner /></div> : null}
        {data ? (
          items.length === 0 ? (
            <EmptyState title="جلسه‌ای با این فیلتر پیدا نشد" text="فیلتر را تغییر دهید یا جلسهٔ جدیدی زمان‌بندی کنید." icon={<CalendarDays size={22} />} />
          ) : (
            <div className="visit-list">
              {items.map((v: any) => {
                const dur = Math.round((new Date(v.end_at).getTime() - new Date(v.start_at).getTime()) / 60000);
                return (
                  <div className="visit-card" key={v.id}>
                    <div className="visit-date">
                      <strong>{formatWeekday(v.start_at)}</strong>
                      <span>{formatDate(v.start_at)}</span>
                      <div className="visit-time-badge"><Clock size={13} /> {formatTime(v.start_at)} تا {formatTime(v.end_at)}</div>
                    </div>
                    <div className="visit-body">
                      <div className="visit-title-row">
                        <strong>{v.title}</strong>
                        <Badge tone={toneFor(v.status)} dot>{VISIT_STATUS[v.status] || v.status}</Badge>
                        <span className="mono muted">{v.code}</span>
                      </div>
                      <div className="visit-meta">
                        <span>مشتری: <a className="link" href={`#/customers/${v.customer_id}`}>{v.customer_name}</a></span>
                        <span>فایل: {v.property_title} <small className="mono">({v.property_code})</small></span>
                        <span>مشاور: {v.staff_name}</span>
                        <span><MapPin size={13} /> {v.location || '—'}</span>
                        <span>{faNum(dur)} دقیقه</span>
                      </div>
                      {v.result ? <div className="visit-result"><strong>نتیجه:</strong> {v.result}</div> : null}
                      {v.notes ? <div className="visit-notes"><strong>یادداشت:</strong> {v.notes}</div> : null}
                    </div>
                    {can('visits.manage') && ['scheduled', 'completed'].includes(v.status) ? (
                      <div className="visit-actions">
                        <button className="btn btn-sm" onClick={() => openResult(v)}><Pencil size={14} /> {v.status === 'scheduled' ? 'ثبت نتیجه' : 'ویرایش نتیجه'}</button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )
        ) : null}
      </Panel>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="زمان‌بندی جلسه/بازدید جدید (نمایشی)" size="lg">
        {optsError ? <ErrorBox message={optsError} /> : null}
        <form onSubmit={submit} className="form-grid">
          {formError ? <div className="error-box span-2" role="alert">{formError}</div> : null}
          <Field label="مشتری" required>
            <select value={form.customer_id} onChange={(e) => setForm((f) => ({ ...f, customer_id: e.target.value }))}>
              <option value="">انتخاب کنید…</option>
              {custOpts.map((c: any) => <option key={c.id} value={c.id}>{c.full_name} — {c.code}</option>)}
            </select>
          </Field>
          <Field label="فایل ملکی" required>
            <select value={form.property_id} onChange={(e) => setForm((f) => ({ ...f, property_id: e.target.value }))}>
              <option value="">انتخاب کنید…</option>
              {propOpts.map((p: any) => <option key={p.id} value={p.id}>{p.title} — {p.region}</option>)}
            </select>
          </Field>
          <Field label="زمان شروع" required>
            <input type="datetime-local" value={form.start_at} onChange={(e) => setForm((f) => ({ ...f, start_at: e.target.value }))} dir="ltr" />
          </Field>
          <Field label="مدت (دقیقه)">
            <input type="number" min={15} max={480} value={form.duration_minutes} onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))} dir="ltr" />
          </Field>
          {data?.staff?.length > 1 ? (
            <Field label="مشاور جلسه">
              <select value={form.staff_id} onChange={(e) => setForm((f) => ({ ...f, staff_id: e.target.value }))}>
                <option value="">خودم</option>
                {data.staff.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label="عنوان جلسه (اختیاری)">
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="در صورت خالی بودن، از عنوان فایل ساخته می‌شود" />
          </Field>
          <Field label="محل جلسه (اختیاری)">
            <input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="مثلاً: بازدید میدانی از ملک" />
          </Field>
          <Field label="یادداشت">
            <textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="توضیح ساختگی" />
          </Field>
          <div className="form-actions span-2">
            <button className="btn" type="button" onClick={() => setNewOpen(false)} disabled={busy}>انصراف</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'در حال ثبت…' : 'ثبت زمان‌بندی'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(resultVisit)}
        onClose={() => setResultVisit(null)}
        title={`ثبت نتیجهٔ جلسه — ${resultVisit?.title || ''}`}
        size="md"
        footer={(
          <>
            <button className="btn" onClick={() => setResultVisit(null)} disabled={resultBusy}>انصراف</button>
            <button className="btn btn-primary" onClick={submitResult} disabled={resultBusy}>{resultBusy ? 'در حال ثبت…' : 'ثبت نتیجه'}</button>
          </>
        )}
      >
        {resultVisit ? (
          <div className="stack">
            <div className="note-box">
              <strong>{resultVisit.customer_name} · {resultVisit.property_title}</strong>
              <p>{formatDateTime(resultVisit.start_at)} · مشاور: {resultVisit.staff_name}</p>
            </div>
            {resultError ? <div className="error-box" role="alert">{resultError}</div> : null}
            <Field label="وضعیت جلسه">
              <select value={resultStatus} onChange={(e) => setResultStatus(e.target.value)}>
                <option value="completed">انجام‌شده</option>
                <option value="no_show">عدم حضور مشتری</option>
                <option value="cancelled">لغوشده</option>
                <option value="scheduled">بازگشت به زمان‌بندی‌شده</option>
              </select>
            </Field>
            <Field label="نتیجه / یادداشت جلسه">
              <textarea rows={3} value={resultText} onChange={(e) => setResultText(e.target.value)} placeholder="مثلاً: مشتری از فایل بازدید کرد و برای مذاکرهٔ قیمت اعلام آمادگی نمود." />
            </Field>
            <div className="rules-note">
              <CheckCircle2 size={15} />
              <span>با ثبت وضعیت «انجام‌شده»، یک فعالیت نتیجهٔ بازدید نیز در پروندهٔ مشتری ثبت می‌شود.</span>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
