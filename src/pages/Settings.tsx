import React, { useEffect, useMemo, useState } from 'react';
import {
  Settings as SettingsIcon, ShieldCheck, SlidersHorizontal, GitBranch, ScrollText, RotateCcw, Database, AlertTriangle, RefreshCw,
} from 'lucide-react';
import { get, post, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Spinner, ErrorBox, EmptyState, Tabs, useToast } from '../ui';
import { faNum, formatDateTime, formatToman, classNames } from '../utils';

const WEIGHT_LABELS: Record<string, string> = {
  deal: 'نوع معامله',
  region: 'منطقه',
  type: 'نوع ملک',
  budget: 'بودجه',
  area: 'متراژ',
  bedrooms: 'تعداد خواب',
  features: 'امکانات',
  amenities: 'امکانات',
  status: 'وضعیت فایل',
};

const COUNT_LABELS: Array<{ key: string; label: string }> = [
  { key: 'staff', label: 'کارکنان' },
  { key: 'customers', label: 'مشتریان' },
  { key: 'properties', label: 'فایل‌های ملکی' },
  { key: 'activities', label: 'فعالیت‌ها' },
  { key: 'visits', label: 'جلسات و بازدیدها' },
  { key: 'tasks', label: 'وظایف' },
  { key: 'deals', label: 'معاملات' },
  { key: 'contracts', label: 'قراردادها' },
  { key: 'commissions', label: 'کمیسیون‌ها' },
  { key: 'settlements', label: 'تسویه‌ها' },
  { key: 'ledger_entries', label: 'سندهای دفتر' },
  { key: 'outbox', label: 'پیام‌های صندوق خروجی' },
  { key: 'audit_log', label: 'رکورد ممیزی' },
  { key: 'sessions', label: 'نشست‌های فعال' },
];

const TABS = [
  { key: 'env', label: 'محیط نمایشی و داده‌ها' },
  { key: 'matching', label: 'قواعد تطبیق' },
  { key: 'stages', label: 'مراحل قیف فروش' },
  { key: 'audit', label: 'ممیزی' },
];

function prettyJson(value: any) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
}

export default function SettingsPage() {
  const { can, logout } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState('env');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');

  const load = () => {
    setError('');
    get('/api/settings').then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const activeRule = useMemo(() => (data?.matching_rules || []).find((r: any) => r.is_active) || (data?.matching_rules || [])[0], [data]);
  const weightRows = useMemo(() => Object.entries(activeRule?.weights || {}).map(([k, v]) => ({ key: k, label: WEIGHT_LABELS[k] || k, value: Number(v) })), [activeRule]);
  const weightTotal = weightRows.reduce((s, r) => s + r.value, 0);

  const doReset = async () => {
    if (confirmText !== 'RESET-DEMO') return;
    setResetting(true);
    setResetError('');
    try {
      await post('/api/demo/reset', { confirm: 'RESET-DEMO' });
      toast('داده‌های نمایشی پاک و از نو ساخته شدند؛ لطفاً دوباره وارد شوید.', 'success');
      await logout();
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'بازنشانی ناموفق بود';
      setResetError(msg);
      toast(msg, 'error');
    } finally {
      setResetting(false);
    }
  };

  if (error) return <><PageHeader title="تنظیمات محیط نمایشی" /><ErrorBox message={error} onRetry={load} /></>;
  if (!data) return <div className="page-loader"><Spinner /></div>;

  const env = data.environment;
  const tabs = TABS.filter((t) => t.key !== 'audit' || data.recent_audit);

  return (
    <>
      <PageHeader
        title="تنظیمات محیط نمایشی"
        subtitle="مشخصات محیط DEMO، قواعد تطبیق، ساختار قیف فروش، گزارش ممیزی و بازنشانی کامل داده‌های ساختگی."
        actions={<button className="btn btn-sm" onClick={load}><RefreshCw size={14} /> به‌روزرسانی</button>}
      />

      <div className="env-banner">
        <div className="env-banner-main">
          <span className="demo-badge on-dark" style={{ background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}><i className="demo-dot" /> {env.badge}</span>
          <div>
            <strong>این سامانه در حالت نمایشی اجرا می‌شود</strong>
            <p>تمام اسامی، شماره‌ها، فایل‌ها، قیمت‌ها، قراردادها و مبالغ ساختگی‌اند؛ ارسال پیام و پرداخت واقعی در سرور غیرفعال است.</p>
          </div>
        </div>
        <div className="env-flags">
          <span className={classNames('env-flag', !env.real_delivery_enabled && 'ok')}>ارسال واقعی: {env.real_delivery_enabled ? 'فعال' : 'غیرفعال'}</span>
          <span className={classNames('env-flag', !env.real_payments_enabled && 'ok')}>پرداخت واقعی: {env.real_payments_enabled ? 'فعال' : 'غیرفعال'}</span>
        </div>
      </div>

      <Panel flush>
        <div className="tabs-bar">
          <Tabs active={tab} onChange={setTab} tabs={tabs} />
        </div>

        {tab === 'env' ? (
          <div className="panel-pad settings-stack">
            <div className="grid-2">
              <div>
                <h4 className="sub-title"><ShieldCheck size={16} /> شناسنامهٔ محیط</h4>
                <div className="kv-list">
                  <div><span>حالت نمایشی</span><strong><Badge tone="warn" dot>فعال</Badge></strong></div>
                  <div><span>نشانگر محیط</span><strong className="mono" dir="ltr">{env.badge}</strong></div>
                  <div><span>برچسب داده‌ها</span><strong className="mono" dir="ltr">{env.tag}</strong></div>
                  <div><span>نسخهٔ داده‌های ساختگی</span><strong className="mono" dir="ltr">{env.seed_version}</strong></div>
                  <div><span>زمان سرور</span><strong>{formatDateTime(env.server_time)}</strong></div>
                  <div><span>ارسال واقعی پیام</span><strong>{env.real_delivery_enabled ? 'فعال' : 'غیرفعال'}</strong></div>
                  <div><span>پرداخت واقعی</span><strong>{env.real_payments_enabled ? 'فعال' : 'غیرفعال'}</strong></div>
                </div>
              </div>
              <div>
                <h4 className="sub-title"><Database size={16} /> حجم داده‌های نمایشی</h4>
                <div className="count-grid">
                  {COUNT_LABELS.map((c) => (
                    <div className="count-cell" key={c.key}>
                      <span>{c.label}</span>
                      <strong>{faNum(data.counts[c.key] ?? 0)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h4 className="sub-title"><SettingsIcon size={16} /> تنظیمات ثبت‌شده</h4>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>کلید</th><th>مقدار</th><th>توضیح</th></tr></thead>
                  <tbody>
                    {(data.settings || []).map((s: any) => (
                      <tr key={s.key}>
                        <td><code dir="ltr">{s.key}</code></td>
                        <td><strong>{s.value}</strong></td>
                        <td className="muted">{s.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={classNames('reset-card', !data.can_reset && 'reset-disabled')}>
              <div className="reset-card-head">
                <span className="reset-icon"><AlertTriangle size={20} /></span>
                <div>
                  <strong>بازنشانی کامل داده‌های آزمایشی</strong>
                  <p>
                    با این عملیات همهٔ داده‌های ساختگی به‌طور کامل پاک و از نو ساخته می‌شوند و همهٔ نشست‌ها بسته می‌شود؛
                    هیچ دادهٔ واقعی در این پایگاه داده وجود ندارد. این عملیات فقط برای مدیر سامانه فعال است.
                  </p>
                </div>
              </div>
              {data.can_reset ? (
                <>
                  <div className="reset-confirm-row">
                    <label className="field">
                      <span className="field-label">برای تأیید، عبارت <code dir="ltr">RESET-DEMO</code> را وارد کنید</span>
                      <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESET-DEMO" dir="ltr" disabled={resetting} />
                    </label>
                    <button className="btn btn-danger" onClick={doReset} disabled={confirmText !== 'RESET-DEMO' || resetting}>
                      <RotateCcw size={16} /> {resetting ? 'در حال بازنشانی…' : 'پاک‌سازی و بازنشانی کامل'}
                    </button>
                  </div>
                  {resetError ? <div className="error-box" role="alert">{resetError}</div> : null}
                  <div className="rules-note"><span>پس از بازنشانی، از حساب خارج می‌شوید و می‌توانید دوباره با حساب‌های نمایشی وارد شوید.</span></div>
                </>
              ) : (
                <div className="rules-note"><span>نقش شما اجازهٔ بازنشانی داده‌ها را ندارد؛ این قابلیت فقط برای مدیر سامانه فعال است.</span></div>
              )}
            </div>
          </div>
        ) : null}

        {tab === 'matching' ? (
          <div className="panel-pad settings-stack">
            {!activeRule ? <EmptyState title="قاعدهٔ تطبیقی ثبت نشده است" icon={<SlidersHorizontal size={22} />} /> : (
              <>
                <div className="grid-2">
                  <div>
                    <h4 className="sub-title"><SlidersHorizontal size={16} /> قاعدهٔ فعال</h4>
                    <div className="kv-list">
                      <div><span>نام قاعده</span><strong>{activeRule.name}</strong></div>
                      <div><span>نسخه</span><strong className="mono" dir="ltr">{activeRule.version}</strong></div>
                      <div><span>وضعیت</span><strong><Badge tone={activeRule.is_active ? 'ok' : 'neutral'} dot>{activeRule.is_active ? 'فعال' : 'غیرفعال'}</Badge></strong></div>
                      <div><span>انعطاف بودجه به سمت پایین</span><strong>{faNum(activeRule.budget_lower_pct)}٪</strong></div>
                      <div><span>انعطاف بودجه به سمت بالا</span><strong>{faNum(activeRule.budget_upper_pct)}٪</strong></div>
                      <div><span>مجموع وزن‌ها</span><strong>{faNum(weightTotal)}</strong></div>
                    </div>
                  </div>
                  <div>
                    <h4 className="sub-title">وزن معیارها در امتیاز تطبیق</h4>
                    <div className="bar-list">
                      {weightRows.map((r) => (
                        <div className="bar-row" key={r.key}>
                          <span className="bar-label">{r.label}</span>
                          <div className="bar-track"><div className="bar-fill bar-fill-brand" style={{ width: `${weightTotal ? Math.max((r.value / weightTotal) * 100, 4) : 0}%` }} /></div>
                          <span className="bar-value">{faNum(r.value)}</span>
                        </div>
                      ))}
                    </div>
                    <p className="muted small">امتیاز هر فایل از ۱۰۰ محاسبه می‌شود و جمع وزن معیارهای شناخته‌شدهٔ هر مشتری، مبنای نمره است. فایل‌ها در صفحهٔ مشتری به ترتیب امتیاز نمایش داده می‌شوند.</p>
                  </div>
                </div>
                <div>
                  <h4 className="sub-title">تاریخچهٔ نسخه‌های قاعده</h4>
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>نسخه</th><th>نام</th><th>وضعیت</th><th>انعطاف بودجه</th><th>تاریخ ثبت</th></tr></thead>
                      <tbody>
                        {(data.matching_rules || []).map((r: any) => (
                          <tr key={r.id}>
                            <td><code dir="ltr">{r.version}</code></td>
                            <td><strong>{r.name}</strong></td>
                            <td><Badge tone={r.is_active ? 'ok' : 'neutral'} dot>{r.is_active ? 'فعال' : 'غیرفعال'}</Badge></td>
                            <td>{faNum(r.budget_lower_pct)}٪ پایین / {faNum(r.budget_upper_pct)}٪ بالا</td>
                            <td>{formatDateTime(r.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}

        {tab === 'stages' ? (
          <div className="panel-pad settings-stack">
            <h4 className="sub-title"><GitBranch size={16} /> مراحل قیف فروش مشتریان</h4>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>ترتیب</th><th>عنوان مرحله</th><th>کلید</th><th>نوع</th><th>وضعیت</th></tr></thead>
                <tbody>
                  {(data.pipeline_stages || []).map((s: any) => (
                    <tr key={s.key}>
                      <td>{faNum(s.position)}</td>
                      <td><strong>{s.title}</strong></td>
                      <td><code dir="ltr">{s.key}</code></td>
                      <td><Badge tone={s.kind === 'won' ? 'ok' : s.kind === 'lost' ? 'danger' : 'info'}>{s.kind === 'won' ? 'موفق' : s.kind === 'lost' ? 'ناموفق' : 'باز'}</Badge></td>
                      <td><Badge tone={s.active ? 'ok' : 'neutral'} dot>{s.active ? 'فعال' : 'غیرفعال'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rules-note"><span>جابه‌جایی مشتری بین مراحل از صفحهٔ مشتری یا صفحهٔ قیف فروش انجام می‌شود و هر تغییر در تاریخچهٔ مرحله ثبت می‌گردد.</span></div>
          </div>
        ) : null}

        {tab === 'audit' && data.recent_audit ? (
          <div className="panel-pad settings-stack">
            <h4 className="sub-title"><ScrollText size={16} /> آخرین رکوردهای ممیزی</h4>
            {data.recent_audit.length === 0 ? <EmptyState title="رکورد ممیزی وجود ندارد" icon={<ScrollText size={22} />} /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>زمان</th><th>کاربر</th><th>عملیات</th><th>موجودیت</th><th>جزئیات</th></tr></thead>
                  <tbody>
                    {data.recent_audit.map((a: any) => (
                      <tr key={a.id}>
                        <td className="nowrap">{formatDateTime(a.created_at)}</td>
                        <td>{a.staff_name || 'سامانه'}</td>
                        <td><code dir="ltr">{a.action}</code></td>
                        <td>{a.entity_type}{a.entity_id ? <> · <span className="mono">{faNum(a.entity_id)}</span></> : null}</td>
                        <td><pre className="audit-details" dir="ltr">{prettyJson(a.details)}</pre></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Panel>
    </>
  );
}
