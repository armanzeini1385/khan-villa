import React, { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Users, CalendarCheck, ListChecks, TrendingUp, Building2, Wallet, BarChart3 } from 'lucide-react';
import { get, withQuery } from '../api';
import { PageHeader, Panel, Badge, Spinner, ErrorBox, EmptyState, toneFor } from '../ui';
import {
  STAGE_TITLES, PROPERTY_STATUS, CONTRACT_STATUS, COMMISSION_STATUS, LEDGER_KIND, PRIORITY,
  faNum, formatToman, formatMonthKey,
} from '../utils';

const DAY_OPTIONS = [
  { value: 7, label: '۷ روز اخیر' },
  { value: 30, label: '۳۰ روز اخیر' },
  { value: 90, label: '۹۰ روز اخیر' },
];

function TrendColumns({ data }: { data: Array<{ label: string; count: number; date: string }> }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="month-chart trend-chart" role="img" aria-label="نمودار بازدیدهای تکمیل‌شده در هفت روز اخیر">
      {data.map((d) => (
        <div className="month-col" key={d.date}>
          <span className="trend-num">{faNum(d.count)}</span>
          <div className="month-bars single">
            <div className="month-bar bar-fill-brand" style={{ height: `${Math.max((d.count / max) * 100, d.count ? 4 : 0)}%` }} title={`${d.label}: ${d.count}`} />
          </div>
          <span className="month-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function MonthlyBars({ monthly }: { monthly: Array<{ key: string; inflow: number; outflow: number }> }) {
  const max = Math.max(...monthly.map((m) => Math.max(m.inflow, m.outflow)), 1);
  return (
    <div>
      <div className="month-chart" role="img" aria-label="نمودار ورودی و خروجی دفتر">
        {monthly.map((m) => (
          <div className="month-col" key={m.key}>
            <div className="month-bars">
              <div className="month-bar bar-fill-brand" style={{ height: `${Math.max((m.inflow / max) * 100, m.inflow ? 3 : 0)}%` }} title={`ورودی: ${formatToman(m.inflow)}`} />
              <div className="month-bar bar-fill-neutral" style={{ height: `${Math.max((m.outflow / max) * 100, m.outflow ? 3 : 0)}%` }} title={`خروجی: ${formatToman(m.outflow)}`} />
            </div>
            <span className="month-label">{formatMonthKey(m.key)}</span>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        <span><i className="legend-dot brand" /> ورودی دفتر</span>
        <span><i className="legend-dot neutral" /> خروجی دفتر</span>
      </div>
    </div>
  );
}

export default function Reports() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setError('');
    setLoading(true);
    get(withQuery('/api/reports', { days })).then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, [days]);

  const funnel = useMemo(() => {
    if (!data?.sales?.funnel) return [];
    const rows = data.sales.funnel;
    const max = Math.max(...rows.map((r: any) => Number(r.count)), 1);
    return Object.keys(STAGE_TITLES).map((stage) => ({ stage, count: Number(rows.find((r: any) => r.stage === stage)?.count || 0), max }));
  }, [data]);

  const typeRows = useMemo(() => {
    if (!data?.properties?.active_by_type) return [];
    const rows = data.properties.active_by_type as any[];
    const max = Math.max(...rows.map((r) => Number(r.count)), 1);
    return rows.map((r) => ({ label: String(r.property_type), count: Number(r.count), max }));
  }, [data]);

  return (
    <>
      <PageHeader
        title="گزارش‌ها"
        subtitle="گزارش‌های عملیاتی و مالی در محدودهٔ دسترسی شما؛ ارقام ساختگی و نمایشی هستند."
        actions={(
          <div className="tabs mini-tabs">
            {DAY_OPTIONS.map((o) => (
              <button key={o.value} className={days === o.value ? 'tab active' : 'tab'} onClick={() => setDays(o.value)}><CalendarRange size={14} /> {o.label}</button>
            ))}
          </div>
        )}
      />

      {error ? <ErrorBox message={error} onRetry={load} /> : null}
      {loading && !data ? <div className="page-loader"><Spinner /></div> : null}

      {data ? (
        <div className={loading ? 'report-body dimmed' : 'report-body'}>
          {data.sales ? (
            <>
              <div className="stats-grid stats-6">
                <div className="stat-card"><div className="stat-top"><span className="stat-label">مشتری جدید</span><span className="stat-icon"><Users size={17} /></span></div><div className="stat-value">{faNum(data.sales.new_customers)}</div><div className="stat-hint">در {faNum(data.days)} روز اخیر</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">بازدید تکمیل‌شده</span><span className="stat-icon"><CalendarCheck size={17} /></span></div><div className="stat-value">{faNum(data.sales.completed_visits)}</div><div className="stat-hint">جلسات انجام‌شده</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">فعالیت ثبت‌شده</span><span className="stat-icon"><ListChecks size={17} /></span></div><div className="stat-value">{faNum(data.sales.activities)}</div><div className="stat-hint">تماس، یادداشت و پیگیری</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">وظیفهٔ انجام‌شده</span></div><div className="stat-value">{faNum(data.sales.done_tasks)}</div><div className="stat-hint">بسته‌شده در بازه</div></div>
                <div className="stat-card stat-brand"><div className="stat-top"><span className="stat-label">نرخ تبدیل</span><span className="stat-icon"><TrendingUp size={17} /></span></div><div className="stat-value">{faNum(data.sales.conversion_rate)}٪</div><div className="stat-hint">موفق: {faNum(data.sales.deals.won)} · ناموفق: {faNum(data.sales.deals.lost)} · باز: {faNum(data.sales.deals.open)}</div></div>
                <div className="stat-card"><div className="stat-top"><span className="stat-label">معاملات موفق بازه</span></div><div className="stat-value">{faNum(data.sales.deals.won)}</div><div className="stat-hint">بر اساس تاریخ بستن</div></div>
              </div>

              <div className="grid-2">
                <Panel title="قیف فروش مشتریان" subtitle="توزیع پرونده‌ها در مراحل قیف">
                  <div className="bar-list">
                    {funnel.map((f) => (
                      <div className="bar-row" key={f.stage}>
                        <span className="bar-label">{STAGE_TITLES[f.stage]}</span>
                        <div className="bar-track">
                          <div className={`bar-fill ${f.stage === 'won' ? 'bar-fill-lime' : f.stage === 'lost' ? 'bar-fill-muted' : 'bar-fill-brand'}`} style={{ width: `${Math.max((f.count / f.max) * 100, f.count ? 4 : 0)}%` }} />
                        </div>
                        <span className="bar-value">{faNum(f.count)}</span>
                      </div>
                    ))}
                  </div>
                </Panel>
                <Panel title="روند بازدیدهای تکمیل‌شده" subtitle="هفت روز اخیر">
                  <TrendColumns data={data.sales.visit_trend} />
                </Panel>
              </div>

              <Panel title="عملکرد مشاوران" subtitle="در محدودهٔ دسترسی شما" flush>
                {data.sales.leaderboard.length === 0 ? <EmptyState title="داده‌ای برای نمایش نیست" icon={<BarChart3 size={22} />} /> : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>مشاور</th><th>مشتری جدید در بازه</th><th>کل پرونده‌ها</th><th>موفق</th><th>ناموفق</th></tr></thead>
                      <tbody>
                        {data.sales.leaderboard.map((r: any) => (
                          <tr key={r.staff_id}>
                            <td><strong>{r.full_name}</strong></td>
                            <td>{faNum(r.new_customers)}</td>
                            <td>{faNum(r.total)}</td>
                            <td><Badge tone="ok">{faNum(r.won)}</Badge></td>
                            <td><Badge tone="danger">{faNum(r.lost)}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </>
          ) : null}

          {data.properties ? (
            <div className="grid-2">
              <Panel title="وضعیت فایل‌های ملکی" subtitle="در محدودهٔ دید شما">
                <div className="status-chips">
                  {Object.entries(PROPERTY_STATUS).map(([key, label]) => {
                    const count = Number(data.properties.by_status.find((r: any) => r.status === key)?.count || 0);
                    return (
                      <span key={key} className={`status-chip ${count ? '' : 'muted-chip'}`}>
                        <Badge tone={toneFor(key)}>{label}</Badge><strong>{faNum(count)}</strong>
                      </span>
                    );
                  })}
                </div>
              </Panel>
              <Panel title="فایل‌های فعال به تفکیک نوع ملک">
                {typeRows.length === 0 ? <EmptyState title="فایل فعالی وجود ندارد" icon={<Building2 size={22} />} /> : (
                  <div className="bar-list">
                    {typeRows.map((r) => (
                      <div className="bar-row" key={r.label}>
                        <span className="bar-label">{r.label}</span>
                        <div className="bar-track"><div className="bar-fill bar-fill-lime" style={{ width: `${Math.max((r.count / r.max) * 100, 4)}%` }} /></div>
                        <span className="bar-value">{faNum(r.count)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          ) : null}

          {data.finance ? (
            <>
              <div className="grid-2">
                <Panel title="روند ورودی و خروجی دفتر" subtitle="شش ماه اخیر — مبالغ نمایشی">
                  <MonthlyBars monthly={data.finance.monthly} />
                </Panel>
                <Panel title="خلاصهٔ دفتر و کمیسیون‌ها" subtitle={`بازهٔ ${faNum(data.days)} روز اخیر`}>
                  <div className="kv-list">
                    <div><span>ورودی کل دفتر</span><strong className="amount">{formatToman(data.finance.ledger.inflow)}</strong></div>
                    <div><span>خروجی کل دفتر</span><strong className="amount">{formatToman(data.finance.ledger.outflow)}</strong></div>
                    <div><span>خالص دفتر</span><strong className="amount">{formatToman(data.finance.ledger.net)}</strong></div>
                    {data.finance.period_commissions.map((c: any) => (
                      <div key={c.status}><span>کمیسیون {COMMISSION_STATUS[c.status] || c.status} در بازه</span><strong>{faNum(c.count)} مورد · {formatToman(c.total)}</strong></div>
                    ))}
                    {data.finance.period_commissions.length === 0 ? <div><span>کمیسیون ثبت‌شده در بازه</span><strong>موردی نیست</strong></div> : null}
                  </div>
                </Panel>
              </div>

              <div className="grid-2">
                <Panel title="سندهای دفتر مالی در بازه" flush>
                  {data.finance.period_ledger.length === 0 ? <EmptyState title="سندی در این بازه ثبت نشده" icon={<Wallet size={22} />} /> : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead><tr><th>نوع سند</th><th>جهت</th><th>تعداد</th><th>مبلغ کل</th></tr></thead>
                        <tbody>
                          {data.finance.period_ledger.map((l: any, i: number) => (
                            <tr key={i}>
                              <td>{LEDGER_KIND[l.kind] || l.kind}</td>
                              <td><Badge tone={l.direction === 'in' ? 'ok' : 'warn'}>{l.direction === 'in' ? 'ورودی' : 'خروجی'}</Badge></td>
                              <td>{faNum(l.count)}</td>
                              <td className="amount">{formatToman(l.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
                <Panel title="قراردادها به تفکیک وضعیت">
                  <div className="status-chips">
                    {Object.entries(CONTRACT_STATUS).map(([key, label]) => {
                      const count = Number(data.finance.contracts_by_status.find((r: any) => r.status === key)?.count || 0);
                      return (
                        <span key={key} className={`status-chip ${count ? '' : 'muted-chip'}`}>
                          <Badge tone={toneFor(key)}>{label}</Badge><strong>{faNum(count)}</strong>
                        </span>
                      );
                    })}
                  </div>
                </Panel>
              </div>
            </>
          ) : null}

          {!data.sales && !data.properties && !data.finance ? (
            <Panel><EmptyState title="گزارشی برای نقش شما در دسترس نیست" icon={<BarChart3 size={22} />} /></Panel>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
