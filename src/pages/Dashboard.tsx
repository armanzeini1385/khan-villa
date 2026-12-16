import React, { useEffect, useMemo, useState } from 'react';
import {
  Users, UserCheck, Handshake, CheckSquare, CalendarDays, Wallet, AlertTriangle, ArrowLeft, Clock, TrendingUp, Landmark, FileText,
} from 'lucide-react';
import { get } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, StatCard, Badge, Spinner, ErrorBox, EmptyState, toneFor } from '../ui';
import {
  STAGE_TITLES, PROPERTY_STATUS, VISIT_STATUS, PRIORITY, COMMISSION_STATUS, CONTRACT_STATUS, DEAL_STAGE,
  faNum, formatToman, formatTime, formatDate, formatDateTime, formatMonthKey, formatWeekday, relativeTime,
} from '../utils';

function StageBars({ rows }: { rows: Array<{ stage: string; count: number }> }) {
  const order = Object.keys(STAGE_TITLES);
  const data = order.map((stage) => ({ stage, count: Number(rows.find((r) => r.stage === stage)?.count || 0) }));
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="bar-list">
      {data.map((d) => (
        <div className="bar-row" key={d.stage}>
          <span className="bar-label">{STAGE_TITLES[d.stage]}</span>
          <div className="bar-track">
            <div
              className={`bar-fill ${d.stage === 'won' ? 'bar-fill-lime' : d.stage === 'lost' ? 'bar-fill-muted' : 'bar-fill-brand'}`}
              style={{ width: `${Math.max((d.count / max) * 100, d.count ? 4 : 0)}%` }}
            />
          </div>
          <span className="bar-value">{faNum(d.count)}</span>
        </div>
      ))}
    </div>
  );
}

function MonthlyChart({ monthly }: { monthly: Array<{ key: string; inflow: number; outflow: number }> }) {
  const max = Math.max(...monthly.map((m) => Math.max(m.inflow, m.outflow)), 1);
  return (
    <div className="month-chart" role="img" aria-label="نمودار ورودی و خروجی دفتر در شش ماه">
      {monthly.map((m) => (
        <div className="month-col" key={m.key}>
          <div className="month-bars">
            <div className="month-bar bar-fill-brand" style={{ height: `${Math.max((m.inflow / max) * 100, m.inflow ? 3 : 0)}%` }} title={`ورودی: ${formatToman(m.inflow)}`} />
            <div className="month-bar bar-fill-neutral" style={{ height: `${Math.max((m.outflow / max) * 100, m.outflow ? 3 : 0)}%` }} title={`خروجی: ${formatToman(m.outflow)}`} />
          </div>
          <span className="month-label">{formatMonthKey(m.key)}</span>
        </div>
      ))}
      <div className="chart-legend">
        <span><i className="legend-dot brand" /> ورودی دفتر</span>
        <span><i className="legend-dot neutral" /> خروجی دفتر</span>
      </div>
    </div>
  );
}

function FinanceSection({ finance, compact = false }: { finance: any; compact?: boolean }) {
  const pendingTotal = Number(finance.commissions_by_status.find((r: any) => r.status === 'pending')?.total || 0);
  const pendingCount = Number(finance.commissions_by_status.find((r: any) => r.status === 'pending')?.count || 0);
  const activeContracts = Number(finance.contracts_by_status.find((r: any) => r.status === 'active')?.count || 0);
  const pendingContracts = Number(finance.contracts_by_status.find((r: any) => r.status === 'pending_approval')?.count || 0);
  return (
    <div className="dash-section">
      {!compact ? <h3 className="section-title">نگاه مالی</h3> : null}
      <div className="stats-grid">
        <StatCard label="قراردادهای فعال" value={faNum(activeContracts)} hint={`${faNum(pendingContracts)} قرارداد در انتظار تأیید`} icon={<FileText size={18} />} />
        <StatCard label="کمیسیون در انتظار پرداخت" value={formatToman(pendingTotal, true)} hint={`${faNum(pendingCount)} مورد آمادهٔ تسویهٔ نمایشی`} icon={<Wallet size={18} />} accent="brand" />
        <StatCard label="ورودی دفتر نمایشی" value={formatToman(finance.ledger.inflow, true)} hint="مجموع سندهای دریافت قرارداد" icon={<Landmark size={18} />} />
        <StatCard label="خالص دفتر نمایشی" value={formatToman(finance.ledger.net, true)} hint={`خروجی: ${formatToman(finance.ledger.outflow, true)}`} icon={<TrendingUp size={18} />} accent="lime" />
      </div>
      <div className="grid-2">
        <Panel title="روند ورودی و خروجی دفتر" subtitle="شش ماه اخیر — مبالغ نمایشی">
          <MonthlyChart monthly={finance.monthly} />
        </Panel>
        <Panel title="قراردادهای در انتظار تأیید" subtitle={pendingContracts ? 'نیازمند بررسی توسط مالی یا مسئول قراردادها' : 'موردی در انتظار نیست'} actions={<a className="link-more" href="#/finance">بخش مالی <ArrowLeft size={14} /></a>}>
          {finance.pending_contracts.length === 0 ? (
            <EmptyState title="قرارداد در انتظاری وجود ندارد" icon={<FileText size={20} />} />
          ) : (
            <div className="simple-list">
              {finance.pending_contracts.map((c: any) => (
                <a className="simple-row" href="#/finance?tab=contracts" key={c.id}>
                  <div>
                    <strong>{c.code}</strong>
                    <small>{c.customer_name} · {c.property_title}</small>
                  </div>
                  <div className="simple-row-side">
                    <Badge tone="warn">در انتظار تأیید</Badge>
                    <span className="amount">{formatToman(c.contract_type === 'rent' ? Number(c.deposit_irr || 0) + Number(c.monthly_rent_irr || 0) * 12 : c.total_amount_irr, true)}</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </Panel>
      </div>
      {finance.pending_commissions.length > 0 ? (
        <Panel title="کمیسیون‌های در انتظار پرداخت" subtitle="پرداخت‌ها فقط نمایشی هستند و در دفتر و تسویه ثبت می‌شوند" actions={<a className="link-more" href="#/finance?tab=commissions">همهٔ کمیسیون‌ها <ArrowLeft size={14} /></a>}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>کد</th><th>قرارداد</th><th>ذی‌نفع</th><th>نقش</th><th>مبلغ</th><th>وضعیت</th></tr>
              </thead>
              <tbody>
                {finance.pending_commissions.map((c: any) => (
                  <tr key={c.id}>
                    <td className="mono">{c.code}</td>
                    <td className="mono">{c.contract_code}</td>
                    <td>{c.staff_name}</td>
                    <td><Badge tone="neutral">{c.role_type === 'advisor' ? 'مشاور' : c.role_type === 'supervisor' ? 'سرپرست' : 'مسئول قرارداد'}</Badge></td>
                    <td className="amount">{formatToman(c.amount_irr)}</td>
                    <td><Badge tone={toneFor(c.status)}>{COMMISSION_STATUS[c.status] || c.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

export default function Dashboard() {
  const { me, can } = useApp();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    get('/api/dashboard').then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const today = useMemo(() => new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), []);

  if (error) return <><PageHeader title="داشبورد" /><ErrorBox message={error} onRetry={load} /></>;
  if (!data) return <div className="page-loader"><Spinner /></div>;

  const sales = data.sales;
  const finance = data.finance;
  const admin = data.admin;
  const conversion = sales && (Number(sales.deal_counts.won || 0) + Number(sales.deal_counts.lost || 0)) > 0
    ? Math.round((Number(sales.deal_counts.won || 0) / (Number(sales.deal_counts.won || 0) + Number(sales.deal_counts.lost || 0))) * 100)
    : 0;
  const propertyTotal = sales ? sales.properties_by_status.reduce((s: number, r: any) => s + Number(r.count), 0) : 0;

  return (
    <>
      <PageHeader
        title={`داشبورد ${me.role_meta.label}`}
        subtitle={`${me.user.full_name} · ${today} · نمای ${data.role_kind === 'finance' ? 'مالی' : data.role_kind === 'admin' ? 'مدیریت سامانه' : 'فروش و عملیات'}`}
      />

      {sales ? (
        <>
          <div className="stats-grid">
            <StatCard label="مشتریان در محدودهٔ شما" value={faNum(sales.total_customers)} hint={`${faNum(sales.active_customers)} پروندهٔ فعال`} icon={<Users size={18} />} onClick={() => (window.location.hash = '#/customers')} />
            <StatCard label="معاملات موفق" value={faNum(sales.deal_counts.won)} hint={`نرخ تبدیل ${faNum(conversion)}٪ · ${faNum(sales.deal_counts.open)} فرصت باز`} icon={<Handshake size={18} />} accent="brand" onClick={() => (window.location.hash = '#/pipeline')} />
            <StatCard label="بازدیدهای امروز" value={faNum(sales.today_visits.length)} hint={`${faNum(sales.visit_counts.scheduled)} جلسهٔ زمان‌بندی‌شده در مجموع`} icon={<CalendarDays size={18} />} onClick={() => (window.location.hash = '#/visits')} />
            <StatCard label="وظایف معوق" value={faNum(sales.task_counts.overdue)} hint={`${faNum(sales.task_counts.open)} وظیفهٔ باز`} icon={Number(sales.task_counts.overdue) > 0 ? <AlertTriangle size={18} /> : <CheckSquare size={18} />} accent={Number(sales.task_counts.overdue) > 0 ? 'danger' : 'neutral'} onClick={() => (window.location.hash = '#/tasks?overdue=1')} />
          </div>

          <div className="grid-2">
            <Panel title="قیف فروش" subtitle={`${faNum(sales.total_customers)} مشتری در مراحل مختلف`} actions={<a className="link-more" href="#/pipeline">تختهٔ قیف <ArrowLeft size={14} /></a>}>
              <StageBars rows={sales.customers_by_stage} />
            </Panel>
            <Panel title="جلسات و بازدیدهای امروز" subtitle={sales.today_visits.length ? `${faNum(sales.today_visits.length)} جلسه برای امروز` : 'امروز جلسه‌ای ثبت نشده'} actions={<a className="link-more" href="#/visits">همهٔ جلسات <ArrowLeft size={14} /></a>}>
              {sales.today_visits.length === 0 ? (
                <EmptyState title="جلسه‌ای برای امروز نیست" text="می‌توانید از بخش جلسات، بازدید جدید زمان‌بندی کنید." icon={<CalendarDays size={20} />} />
              ) : (
                <div className="timeline-list">
                  {sales.today_visits.map((v: any) => (
                    <div className="visit-row" key={v.id}>
                      <div className="visit-time">
                        <strong>{formatTime(v.start_at)}</strong>
                        <small>{faNum(Math.round((new Date(v.end_at).getTime() - new Date(v.start_at).getTime()) / 60000))} دقیقه</small>
                      </div>
                      <div className="visit-main">
                        <strong>{v.title}</strong>
                        <small>{v.customer_name} · {v.property_title}</small>
                        <small>مشاور: {v.staff_name}</small>
                      </div>
                      <Badge tone={toneFor(v.status)}>{VISIT_STATUS[v.status] || v.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid-2">
            <Panel title="وظایف معوق" subtitle={Number(sales.task_counts.overdue) > 0 ? 'نیازمند پیگیری فوری' : 'موردی از سررسید نگذشته'} actions={<a className="link-more" href="#/tasks?overdue=1">همهٔ وظایف <ArrowLeft size={14} /></a>}>
              {sales.overdue_tasks.length === 0 ? (
                <EmptyState title="وظیفهٔ معوقی وجود ندارد" icon={<CheckSquare size={20} />} />
              ) : (
                <div className="simple-list">
                  {sales.overdue_tasks.map((t: any) => (
                    <a className="simple-row" href="#/tasks?overdue=1" key={t.id}>
                      <div>
                        <strong>{t.title}</strong>
                        <small>{t.assignee_name}{t.customer_name ? ` · ${t.customer_name}` : ''} · سررسید {relativeTime(t.due_at)}</small>
                      </div>
                      <div className="simple-row-side">
                        <Badge tone={toneFor(t.priority)}>{PRIORITY[t.priority] || t.priority}</Badge>
                        <span className="overdue-text"><Clock size={13} /> {formatDate(t.due_at)}</span>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </Panel>
            <Panel title="آخرین فعالیت‌ها" subtitle="در محدودهٔ دسترسی شما">
              {sales.recent_activities.length === 0 ? (
                <EmptyState title="فعالیتی ثبت نشده" icon={<Clock size={20} />} />
              ) : (
                <div className="activity-feed">
                  {sales.recent_activities.map((a: any) => (
                    <a className="feed-item" href={`#/customers/${a.customer_id}`} key={a.id}>
                      <span className="feed-dot" />
                      <div>
                        <strong>{a.title}</strong>
                        <p>{a.body}</p>
                        <small>{a.customer_name} · {a.staff_name || 'سامانه'} · {relativeTime(a.happened_at)}</small>
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid-2">
            <Panel title="وضعیت فایل‌های ملکی" subtitle={can('properties.view') ? `${faNum(propertyTotal)} فایل در محدودهٔ دید شما` : ''} actions={<a className="link-more" href="#/properties">فایل‌ها <ArrowLeft size={14} /></a>}>
              <div className="status-chips">
                {Object.entries(PROPERTY_STATUS).map(([key, label]) => {
                  const count = Number(sales.properties_by_status.find((r: any) => r.status === key)?.count || 0);
                  return (
                    <a href={`#/properties?status=${key}`} key={key} className={`status-chip ${count ? '' : 'muted-chip'}`}>
                      <Badge tone={toneFor(key)}>{label}</Badge>
                      <strong>{faNum(count)}</strong>
                    </a>
                  );
                })}
              </div>
              <div className="deal-mini">
                <div><small>فرصت‌های باز</small><strong>{faNum(sales.deal_counts.open)}</strong></div>
                <div><small>معاملات ناموفق</small><strong>{faNum(sales.deal_counts.lost)}</strong></div>
                <div><small>موفق ۳۰ روز اخیر</small><strong>{faNum(sales.deal_counts.won_period)}</strong></div>
              </div>
            </Panel>
            <Panel title="عملکرد مشاوران" subtitle={sales.advisor_stats.length > 1 ? 'در محدودهٔ دسترسی شما' : 'عملکرد شما'}>
              <div className="leader-list">
                {sales.advisor_stats.map((a: any, idx: number) => {
                  const max = Math.max(...sales.advisor_stats.map((x: any) => Number(x.customers)), 1);
                  return (
                    <div className="leader-row" key={a.staff_id}>
                      <span className="leader-rank">{faNum(idx + 1)}</span>
                      <div className="leader-main">
                        <div className="leader-top"><strong>{a.full_name}</strong><small>{faNum(a.won)} موفق · {faNum(a.lost)} ناموفق</small></div>
                        <div className="bar-track"><div className="bar-fill bar-fill-lime" style={{ width: `${(Number(a.customers) / max) * 100}%` }} /></div>
                      </div>
                      <span className="bar-value">{faNum(a.customers)} پرونده</span>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>
        </>
      ) : null}

      {finance ? <FinanceSection finance={finance} compact={!sales && !admin} /> : null}

      {admin ? (
        <div className="dash-section">
          <h3 className="section-title">نمای مدیریت سامانه</h3>
          <div className="stats-grid">
            <StatCard label="کارکنان ثبت‌شده" value={faNum(admin.counts.staff)} hint="شامل مدیران، سرپرستان و مشاوران" icon={<Users size={18} />} />
            <StatCard label="مشتریان نمایشی" value={faNum(admin.counts.customers)} hint={`${faNum(admin.counts.properties)} فایل ملکی`} icon={<UserCheck size={18} />} />
            <StatCard label="جلسات و بازدیدها" value={faNum(admin.counts.visits)} hint={`${faNum(admin.counts.tasks)} وظیفه`} icon={<CalendarDays size={18} />} />
            <StatCard label="پیام‌های شبیه‌سازی‌شده" value={faNum(admin.counts.outbox)} hint="همه در صندوق خروجی محلی" icon={<Wallet size={18} />} accent="brand" />
          </div>
          <div className="grid-2">
            <Panel title="آخرین رخدادهای حسابرسی" actions={<a className="link-more" href="#/settings">تنظیمات محیط نمایشی <ArrowLeft size={14} /></a>}>
              {admin.recent_audit.length === 0 ? <EmptyState title="رخدادی ثبت نشده" /> : (
                <div className="simple-list">
                  {admin.recent_audit.map((a: any) => (
                    <div className="simple-row" key={a.id}>
                      <div>
                        <strong className="mono">{a.action}</strong>
                        <small>{a.staff_name || 'سامانه'} · {a.entity_type}{a.entity_id ? ` #${faNum(a.entity_id)}` : ''}</small>
                      </div>
                      <small className="muted">{formatDateTime(a.created_at)}</small>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
            <Panel title="وضعیت محیط نمایشی" subtitle="همهٔ سرویس‌های بیرونی غیرفعال‌اند">
              <div className="kv-list">
                <div><span>نشانگر محیط</span><Badge tone="ok" dot>DEMO ENVIRONMENT</Badge></div>
                <div><span>نسخهٔ دادهٔ ساختگی</span><strong className="mono">{data.environment.seed_version}</strong></div>
                <div><span>ارسال واقعی پیام</span><strong>غیرفعال</strong></div>
                <div><span>پرداخت واقعی</span><strong>غیرفعال</strong></div>
                <div><span>بازنشانی دادهٔ آزمایشی</span><strong>{admin.can_reset ? 'فقط توسط مدیر سامانه' : 'نیازمند دسترسی مدیر سامانه'}</strong></div>
              </div>
              {admin.can_reset ? <a className="btn btn-block" href="#/settings" style={{ marginTop: 14 }}>رفتن به تنظیمات و بازنشانی</a> : null}
            </Panel>
          </div>
        </div>
      ) : null}

      {finance && (data.role_kind === 'finance' || data.role_kind === 'admin') && !sales ? (
        <div style={{ marginTop: 18 }}>
          <Panel title="آخرین فعالیت‌های مالی" subtitle="قراردادها و کمیسیون‌های اخیر">
            <div className="kv-list">
              <div><span>قراردادهای فعال</span><strong>{faNum(Number(finance.contracts_by_status.find((r: any) => r.status === 'active')?.count || 0))}</strong></div>
              <div><span>تسویه‌های انجام‌شده</span><strong>{faNum(finance.settlements.count)} مورد · {formatToman(finance.settlements.total)}</strong></div>
              <div><span>کمیسیون پرداخت‌شده</span><strong>{formatToman(finance.commissions_by_status.find((r: any) => r.status === 'paid')?.total || 0)}</strong></div>
              <div><span>آخرین به‌روزرسانی</span><strong>{formatDateTime(data.environment.server_time)}</strong></div>
            </div>
          </Panel>
        </div>
      ) : null}
    </>
  );
}
