import React, { useEffect, useState } from 'react';
import {
  ArrowRight, Phone, MapPin, Wallet, CalendarClock, Pencil, Sparkles, Send, History, CheckCircle2, XCircle, MessageSquare, ClipboardList,
} from 'lucide-react';
import { get, post, put, patch, ApiError } from '../api';
import { useApp, navigate } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, Tabs, useToast, toneFor, ProgressBar } from '../ui';
import { CustomerForm } from './Customers';
import {
  STAGE_TITLES, PRIORITY, TASK_STATUS, VISIT_STATUS, DEAL_STAGE, DEAL_STATUS, ACTIVITY_TYPE, CHANNEL, REQUEST_TYPE, FEATURES,
  customerNeedSummary, customerBudgetSummary, propertyPriceSummary, faNum, formatDate, formatDateTime, formatToman,
  relativeTime, classNames, parseList,
} from '../utils';

function MatchCard({ match, onPropose }: { match: any; onPropose: (m: any) => void }) {
  const m = match;
  const p = m.property;
  const canPropose = ['active', 'reserved'].includes(p.status);
  return (
    <div className="match-card">
      <div className="match-head">
        <div>
          <strong>{p.title}</strong>
          <small className="mono">{p.code} · {p.region} · {p.property_type} · {p.deal_type === 'rent' ? 'اجاره' : 'فروش'}</small>
        </div>
        <Badge tone={toneFor(p.status)}>{p.status === 'active' ? 'فعال' : p.status === 'reserved' ? 'رزرو‌شده' : p.status}</Badge>
      </div>
      <div className="match-score-row">
        <div className="match-score">
          <span className="score-num">{faNum(m.score)}٪</span>
          <div className="match-bar"><div className={classNames('bar-fill', m.score >= 70 ? 'bar-fill-brand' : 'bar-fill-neutral')} style={{ width: `${m.score}%` }} /></div>
        </div>
        <div className="match-meta">
          <span className="amount">{propertyPriceSummary(p)}</span>
          <small>{faNum(p.area || 0)} متر{p.bedrooms ? ` · ${faNum(p.bedrooms)} اتاق` : ''} · امتیاز خام {faNum(m.rawScore)} از {faNum(m.maxScore)}</small>
        </div>
      </div>
      {m.reasons?.length ? (
        <div className="match-reasons">
          {m.reasons.map((r: string, i: number) => (
            <span className="reason ok" key={i}><CheckCircle2 size={13} /> {r}</span>
          ))}
        </div>
      ) : null}
      {m.misses?.length ? (
        <div className="match-reasons">
          {m.misses.map((r: string, i: number) => (
            <span className="reason miss" key={i}><XCircle size={13} /> {r}</span>
          ))}
        </div>
      ) : null}
      <div className="match-foot">
        <button className="btn btn-sm btn-primary" disabled={!canPropose} onClick={() => onPropose(m)}>
          <Send size={14} /> ارائهٔ پیشنهاد (شبیه‌سازی)
        </button>
        {!canPropose ? <small className="muted">این فایل در وضعیت قابل پیشنهاد نیست.</small> : null}
      </div>
    </div>
  );
}

export default function CustomerDetail({ route }: { route: any }) {
  const { can } = useApp();
  const toast = useToast();
  const id = route.id;
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'matches' | 'activities' | 'visits' | 'tasks' | 'deals' | 'history'>('matches');
  const [matches, setMatches] = useState<any>(null);
  const [matchesError, setMatchesError] = useState('');
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [propMatch, setPropMatch] = useState<any>(null);
  const [propChannel, setPropChannel] = useState('sms');
  const [propMessage, setPropMessage] = useState('');
  const [propBusy, setPropBusy] = useState(false);
  const [propError, setPropError] = useState('');
  const [stage, setStage] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [stageBusy, setStageBusy] = useState(false);
  const [actType, setActType] = useState('call');
  const [actTitle, setActTitle] = useState('');
  const [actBody, setActBody] = useState('');
  const [actBusy, setActBusy] = useState(false);
  const [actError, setActError] = useState('');

  const load = () => {
    setError('');
    get(`/api/customers/${id}`).then((d) => {
      setData(d);
      setStage(d.customer.stage);
    }).catch((e) => setError(e.message));
  };
  useEffect(load, [id]);

  const loadMatches = () => {
    setMatchesLoading(true);
    setMatchesError('');
    get(`/api/customers/${id}/matches`).then(setMatches).catch((e) => setMatchesError(e.message)).finally(() => setMatchesLoading(false));
  };
  useEffect(() => {
    if (tab === 'matches' && !matches) loadMatches();
  }, [tab]);

  if (error) return <><PageHeader title="پروندهٔ مشتری" /><ErrorBox message={error} onRetry={load} /></>;
  if (!data) return <div className="page-loader"><Spinner /></div>;

  const c = data.customer;
  const canManage = data.can_manage;

  const saveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage === c.stage) { toast('مرحلهٔ انتخابی با مرحلهٔ فعلی یکسان است.', 'info'); return; }
    setStageBusy(true);
    try {
      await patch(`/api/customers/${id}/stage`, { stage, note: stageNote.trim() || undefined });
      toast(`مرحلهٔ مشتری به «${STAGE_TITLES[stage] || stage}» تغییر کرد.`, 'success');
      setStageNote('');
      load();
    } catch (err: any) {
      toast(err instanceof ApiError ? err.message : 'تغییر مرحله ناموفق بود', 'error');
    } finally {
      setStageBusy(false);
    }
  };

  const addActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActError('');
    if (!actTitle.trim() && !actBody.trim()) { setActError('عنوان یا شرح فعالیت را وارد کنید.'); return; }
    setActBusy(true);
    try {
      const res = await post(`/api/customers/${id}/activities`, {
        type: actType, title: actTitle.trim() || 'فعالیت نمایشی', body: actBody.trim() || actTitle.trim(),
      });
      toast(res.simulated ? 'فعالیت ثبت شد؛ پیام فقط به‌صورت شبیه‌سازی در صندوق خروجی قرار گرفت و ارسال واقعی انجام نشد.' : 'فعالیت ثبت شد.', 'success');
      setActTitle(''); setActBody('');
      load();
    } catch (err: any) {
      setActError(err instanceof ApiError ? err.message : 'ثبت فعالیت ناموفق بود');
    } finally {
      setActBusy(false);
    }
  };

  const openProposal = (m: any) => {
    setPropMatch(m);
    setPropChannel('sms');
    setPropError('');
    setPropMessage(`سلام ${c.full_name} عزیز، فایل «${m.property.title}» در ${m.property.region} با امتیاز تطبیق ${faNum(m.score)}٪ با نیاز شما هم‌خوانی دارد. برای هماهنگی بازدید در خدمت هستم.`);
  };

  const submitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setPropError('');
    setPropBusy(true);
    try {
      const res = await post(`/api/customers/${id}/proposals`, {
        property_id: propMatch.property.id, channel: propChannel, message: propMessage.trim(),
      });
      toast(`پیشنهاد ثبت شد؛ پیام ${CHANNEL[res.channel] || res.channel} فقط شبیه‌سازی شد و هیچ ارسال واقعی انجام نشد.`, 'success');
      setPropMatch(null);
      load();
    } catch (err: any) {
      setPropError(err instanceof ApiError ? err.message : 'ثبت پیشنهاد ناموفق بود');
    } finally {
      setPropBusy(false);
    }
  };

  const activityTypes = ['call', 'note', 'message', 'followup', 'meeting', 'proposal'];

  return (
    <>
      <div className="crumb"><a href="#/customers"><ArrowRight size={14} /> بازگشت به مشتریان</a><span>/</span><span className="mono">{c.code}</span></div>
      <PageHeader
        title={c.full_name}
        subtitle={<span className="head-sub"><Badge tone={toneFor(c.stage)} dot>{STAGE_TITLES[c.stage] || c.stage}</Badge> <span>مسئول: {c.owner_name || '—'}{c.unit_name ? ` · ${c.unit_name}` : ''}</span> <Badge tone="neutral">{c.code}</Badge></span>}
        actions={canManage ? <button className="btn" onClick={() => setEditOpen(true)}><Pencil size={15} /> ویرایش پرونده</button> : null}
      />

      <div className="grid-2 detail-grid">
        <Panel title="نیاز و بودجه" subtitle={c.source ? `منبع ثبت: ${c.source}` : undefined}>
          <div className="kv-list">
            <div><span>نوع درخواست</span><Badge tone="info">{REQUEST_TYPE[c.request_type] || c.request_type}</Badge></div>
            <div><span>نوع ملک</span><strong>{c.property_type || '—'}</strong></div>
            <div><span>خلاصهٔ نیاز</span><strong>{customerNeedSummary(c)}</strong></div>
            <div><span>بودجه</span><strong className="amount">{customerBudgetSummary(c)}</strong></div>
            {c.min_area || c.max_area ? <div><span>متراژ</span><strong>{c.min_area ? `${faNum(c.min_area)}` : 'بدون حداقل'} تا {c.max_area ? `${faNum(c.max_area)} متر` : 'بدون سقف'}</strong></div> : null}
            {c.bedrooms !== null && c.bedrooms !== undefined ? <div><span>اتاق خواب</span><strong>{faNum(c.bedrooms)}</strong></div> : null}
            <div><span>مناطق مورد نظر</span><span className="chip-inline">{c.preferred_regions.length ? c.preferred_regions.map((r: string) => <Badge key={r} tone="neutral">{r}</Badge>) : '—'}</span></div>
            <div><span>امکانات مورد نظر</span><span className="chip-inline">{c.features.length ? c.features.map((r: string) => <Badge key={r} tone="neutral">{r}</Badge>) : '—'}</span></div>
          </div>
          {c.notes ? <div className="note-box"><strong>یادداشت</strong><p>{c.notes}</p></div> : null}
        </Panel>

        <div className="stack">
          <Panel title="اطلاعات تماس و پیگیری">
            <div className="kv-list">
              <div><span><Phone size={14} /> شمارهٔ تماس</span><strong className="mono" dir="ltr">{c.phone || '—'}</strong></div>
              <div><span>کد ملی ساختگی</span><strong className="mono" dir="ltr">{c.national_id || '—'}</strong></div>
              <div><span>شرکت</span><strong>{c.company || '—'}</strong></div>
              <div><span>آخرین تماس</span><strong>{c.last_contact_at ? relativeTime(c.last_contact_at) : '—'}</strong></div>
              <div><span>پیگیری بعدی</span><strong>{c.next_followup_at ? formatDateTime(c.next_followup_at) : 'تعیین نشده'}</strong></div>
              <div><span>برچسب‌ها</span><span className="chip-inline">{c.tags.length ? c.tags.map((t: string) => <Badge key={t} tone="neutral">{t}</Badge>) : '—'}</span></div>
            </div>
          </Panel>

          {canManage ? (
            <Panel title="تغییر مرحلهٔ قیف فروش" subtitle="تغییر مرحله در تاریخچه و فعالیت‌های مشتری ثبت می‌شود.">
              <form onSubmit={saveStage} className="inline-form">
                <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="مرحلهٔ جدید">
                  {Object.entries(STAGE_TITLES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <input value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="یادداشت تغییر مرحله (اختیاری)" />
                <button className="btn btn-primary" type="submit" disabled={stageBusy}>{stageBusy ? 'در حال ثبت…' : 'ثبت مرحله'}</button>
              </form>
            </Panel>
          ) : null}
        </div>
      </div>

      <Panel flush className="tabs-panel">
        <div className="tabs-bar">
          <Tabs
            active={tab}
            onChange={(k) => setTab(k as any)}
            tabs={[
              { key: 'matches', label: 'تطبیق فایل‌ها' },
              { key: 'activities', label: 'فعالیت‌ها', count: data.activities.length },
              { key: 'visits', label: 'بازدیدها', count: data.visits.length },
              { key: 'tasks', label: 'وظایف', count: data.tasks.length },
              { key: 'deals', label: 'معاملات', count: data.deals.length },
              { key: 'history', label: 'تاریخچهٔ مرحله', count: data.history.length },
            ]}
          />
        </div>

        {tab === 'matches' ? (
          <div className="panel-pad">
            {matches?.rules ? (
              <div className="rules-note">
                <Sparkles size={15} />
                <span>
                  موتور تطبیق محلی نسخهٔ <strong className="mono">{matches.rules.version}</strong> — وزن‌ها:
                  {' '}بودجه {faNum(matches.rules.weights?.budget ?? '—')}، منطقه {faNum(matches.rules.weights?.region ?? '—')}، نوع معامله {faNum(matches.rules.weights?.deal ?? '—')}، نوع ملک {faNum(matches.rules.weights?.type ?? '—')}، متراژ {faNum(matches.rules.weights?.area ?? '—')}، اتاق {faNum(matches.rules.weights?.bedrooms ?? '—')}، امکانات {faNum(matches.rules.weights?.features ?? '—')}.
                  {' '}امتیاز نهایی از مجموع وزن‌ها نرمال می‌شود؛ دلایل و مغایرت‌ها شفاف نمایش داده می‌شوند.
                </span>
              </div>
            ) : null}
            {matchesLoading ? <Spinner label="در حال محاسبهٔ تطبیق‌ها…" /> : null}
            {matchesError ? <ErrorBox message={matchesError} onRetry={loadMatches} /> : null}
            {matches && !matchesLoading ? (
              matches.items.length === 0 ? (
                <EmptyState title="فایل مناسب فعالی پیدا نشد" text="هیچ فایل فعال یا رزروشده‌ای امتیاز تطبیق مثبتی با این پرونده نگرفت." icon={<Sparkles size={22} />} />
              ) : (
                <div className="match-grid">
                  {matches.items.map((m: any) => <MatchCard key={m.property.id} match={m} onPropose={openProposal} />)}
                </div>
              )
            ) : null}
          </div>
        ) : null}

        {tab === 'activities' ? (
          <div className="panel-pad">
            {canManage ? (
              <form onSubmit={addActivity} className="activity-form">
                <div className="activity-form-row">
                  <select value={actType} onChange={(e) => setActType(e.target.value)} aria-label="نوع فعالیت">
                    {activityTypes.map((t) => <option key={t} value={t}>{ACTIVITY_TYPE[t] || t}</option>)}
                  </select>
                  <input value={actTitle} onChange={(e) => setActTitle(e.target.value)} placeholder="عنوان فعالیت (مثلاً تماس پیگیری)" />
                </div>
                <textarea rows={2} value={actBody} onChange={(e) => setActBody(e.target.value)} placeholder="شرح فعالیت ساختگی…" />
                {actError ? <div className="error-box" role="alert">{actError}</div> : null}
                {actType === 'message' ? <small className="field-hint"><MessageSquare size={13} /> پیام‌ها فقط شبیه‌سازی می‌شوند و در صندوق خروجی ثبت می‌گردند؛ هیچ پیام واقعی ارسال نمی‌شود.</small> : null}
                <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={actBusy}>{actBusy ? 'در حال ثبت…' : 'ثبت فعالیت'}</button></div>
              </form>
            ) : null}
            {data.activities.length === 0 ? <EmptyState title="فعالیتی ثبت نشده" icon={<History size={22} />} /> : (
              <div className="activity-feed">
                {data.activities.map((a: any) => (
                  <div className="feed-item" key={a.id}>
                    <span className="feed-dot" />
                    <div>
                      <strong>{a.title} <Badge tone="neutral">{ACTIVITY_TYPE[a.type] || a.type}</Badge></strong>
                      <p>{a.body}</p>
                      <small>{a.staff_name || 'سامانه'} · {formatDateTime(a.happened_at)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {tab === 'visits' ? (
          <div className="panel-pad">
            {data.visits.length === 0 ? <EmptyState title="بازدیدی برای این مشتری ثبت نشده" icon={<CalendarClock size={22} />} /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>عنوان</th><th>فایل</th><th>زمان</th><th>مشاور</th><th>وضعیت</th><th>نتیجه</th></tr></thead>
                  <tbody>
                    {data.visits.map((v: any) => (
                      <tr key={v.id}>
                        <td><strong>{v.title}</strong><br /><small className="mono">{v.code}</small></td>
                        <td>{v.property_title}</td>
                        <td>{formatDateTime(v.start_at)}</td>
                        <td>{v.staff_name}</td>
                        <td><Badge tone={toneFor(v.status)}>{VISIT_STATUS[v.status] || v.status}</Badge></td>
                        <td>{v.result || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'tasks' ? (
          <div className="panel-pad">
            {data.tasks.length === 0 ? <EmptyState title="وظیفه‌ای برای این مشتری ثبت نشده" icon={<ClipboardList size={22} />} /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>عنوان</th><th>مسئول</th><th>سررسید</th><th>اولویت</th><th>وضعیت</th></tr></thead>
                  <tbody>
                    {data.tasks.map((t: any) => (
                      <tr key={t.id}>
                        <td><strong>{t.title}</strong><br /><small className="mono">{t.code}</small></td>
                        <td>{t.assignee_name}</td>
                        <td>{formatDateTime(t.due_at)}</td>
                        <td><Badge tone={toneFor(t.priority)}>{PRIORITY[t.priority] || t.priority}</Badge></td>
                        <td><Badge tone={toneFor(t.status)}>{TASK_STATUS[t.status] || t.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'deals' ? (
          <div className="panel-pad">
            {data.deals.length === 0 ? <EmptyState title="معامله‌ای برای این مشتری ثبت نشده" icon={<Wallet size={22} />} /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>عنوان</th><th>فایل</th><th>مبلغ</th><th>مرحله</th><th>وضعیت</th><th>مسئول</th><th>باز شده</th></tr></thead>
                  <tbody>
                    {data.deals.map((d: any) => (
                      <tr key={d.id}>
                        <td><strong>{d.title}</strong><br /><small className="mono">{d.code}</small></td>
                        <td>{d.property_title || '—'}</td>
                        <td className="amount">{formatToman(d.value_irr, true)}</td>
                        <td><Badge tone={toneFor(d.stage)}>{DEAL_STAGE[d.stage] || d.stage}</Badge></td>
                        <td><Badge tone={toneFor(d.status)}>{DEAL_STATUS[d.status] || d.status}</Badge></td>
                        <td>{d.owner_name}</td>
                        <td>{formatDate(d.opened_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'history' ? (
          <div className="panel-pad">
            {data.history.length === 0 ? <EmptyState title="تاریخچه‌ای ثبت نشده" icon={<History size={22} />} /> : (
              <div className="activity-feed">
                {data.history.map((h: any) => (
                  <div className="feed-item" key={h.id}>
                    <span className="feed-dot" />
                    <div>
                      <strong>{h.from_stage ? `${STAGE_TITLES[h.from_stage] || h.from_stage} ← ${STAGE_TITLES[h.to_stage] || h.to_stage}` : `ثبت در مرحلهٔ ${STAGE_TITLES[h.to_stage] || h.to_stage}`}</strong>
                      {h.note ? <p>{h.note}</p> : null}
                      <small>{h.staff_name || 'سامانه'} · {formatDateTime(h.created_at)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Panel>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`ویرایش پروندهٔ ${c.full_name}`} size="lg">
        <CustomerForm
          initial={c}
          onSubmit={async (payload) => {
            await put(`/api/customers/${id}`, payload);
            toast('اطلاعات پرونده به‌روزرسانی شد.', 'success');
            setEditOpen(false);
            load();
          }}
        />
      </Modal>

      <Modal
        open={Boolean(propMatch)}
        onClose={() => setPropMatch(null)}
        title="ارائهٔ پیشنهاد فایل (شبیه‌سازی)"
        size="md"
        footer={(
          <>
            <button className="btn" onClick={() => setPropMatch(null)} disabled={propBusy}>انصراف</button>
            <button className="btn btn-primary" onClick={submitProposal} disabled={propBusy}><Send size={15} /> {propBusy ? 'در حال ثبت…' : 'ثبت پیشنهاد شبیه‌سازی‌شده'}</button>
          </>
        )}
      >
        {propMatch ? (
          <form onSubmit={submitProposal} className="stack">
            <div className="note-box">
              <strong>{propMatch.property.title} <Badge tone="brand">امتیاز تطبیق {faNum(propMatch.score)}٪</Badge></strong>
              <p className="mono">{propMatch.property.code} · {propertyPriceSummary(propMatch.property)}</p>
            </div>
            {propError ? <div className="error-box" role="alert">{propError}</div> : null}
            <Field label="کانال ارسال (فقط شبیه‌سازی)">
              <select value={propChannel} onChange={(e) => setPropChannel(e.target.value)}>
                <option value="sms">پیامک</option>
                <option value="telegram">تلگرام</option>
                <option value="whatsapp">واتساپ</option>
                <option value="email">ایمیل</option>
              </select>
            </Field>
            <Field label="متن پیشنهاد">
              <textarea rows={4} value={propMessage} onChange={(e) => setPropMessage(e.target.value)} />
            </Field>
            <div className="rules-note">
              <Send size={15} />
              <span>با ثبت پیشنهاد، یک پیام ساختگی در صندوق خروجی با وضعیت «شبیه‌سازی‌شده» ذخیره می‌شود و هیچ پیام واقعی برای مشتری ارسال نمی‌گردد.</span>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
