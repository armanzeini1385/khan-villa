import React, { useEffect, useMemo, useState } from 'react';
import { Search, Users, Building, ShieldCheck, Power } from 'lucide-react';
import { get, patch, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Spinner, ErrorBox, EmptyState, useToast, toneFor } from '../ui';
import { faNum, formatDate, classNames } from '../utils';

const ROLE_ORDER: Record<string, number> = {
  executive_manager: 0, sales_manager: 1, finance_manager: 1, contract_manager: 2, accountant: 2,
  system_admin: 3, supervisor: 4, advisor: 5,
};

export default function Staff({ route }: { route: any }) {
  const { me } = useApp();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState(route.query.get('q') || '');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = () => {
    setError('');
    get('/api/staff').then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const toggleActive = async (s: any) => {
    setBusyId(s.id);
    try {
      await patch(`/api/staff/${s.id}`, { is_active: !s.is_active });
      toast(s.is_active ? `حساب «${s.full_name}» غیرفعال شد و نشست‌های فعالش بسته شد.` : `حساب «${s.full_name}» دوباره فعال شد.`, 'success');
      load();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تغییر وضعیت حساب ناموفق بود', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const rows = data?.staff || [];
    const needle = q.trim();
    if (!needle) return rows;
    return rows.filter((s: any) => [s.full_name, s.code, s.username, s.title, s.phone, s.email, s.unit_name, s.supervisor_name].some((x) => String(x || '').includes(needle)));
  }, [data, q]);

  const grouped = useMemo(() => {
    const units = data?.units || [];
    const map = new Map<number | string, { name: string; kind: string; rows: any[] }>();
    for (const u of units) map.set(u.id, { name: u.name, kind: u.kind, rows: [] });
    map.set('none', { name: 'بدون واحد سازمانی', kind: 'other', rows: [] });
    for (const s of filtered) {
      const key = s.unit_id && map.has(s.unit_id) ? s.unit_id : 'none';
      map.get(key)!.rows.push(s);
    }
    for (const g of map.values()) {
      g.rows.sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.full_name.localeCompare(b.full_name, 'fa'));
    }
    return Array.from(map.entries()).filter(([, g]) => g.rows.length > 0);
  }, [data, filtered]);

  if (error) return <><PageHeader title="کارکنان و ساختار" /><ErrorBox message={error} onRetry={load} /></>;
  if (!data) return <div className="page-loader"><Spinner /></div>;

  const activeCount = data.staff.filter((s: any) => s.is_active).length;

  return (
    <>
      <PageHeader
        title="کارکنان و ساختار"
        subtitle="کاربران نمایشی سامانه به تفکیک واحد سازمانی؛ همهٔ حساب‌ها ساختگی‌اند و رمز نمایشی دارند."
      />

      <div className="stats-grid stats-4">
        <div className="stat-card stat-brand"><div className="stat-top"><span className="stat-label">کارکنان فعال</span><span className="stat-icon"><Users size={18} /></span></div><div className="stat-value">{faNum(activeCount)}</div><div className="stat-hint">از {faNum(data.staff.length)} حساب نمایشی</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">واحدهای سازمانی</span><span className="stat-icon"><Building size={18} /></span></div><div className="stat-value">{faNum(data.units.length)}</div><div className="stat-hint">{data.units.map((u: any) => u.name).join('، ')}</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">سرپرستان و مدیران</span><span className="stat-icon"><ShieldCheck size={18} /></span></div><div className="stat-value">{faNum(data.staff.filter((s: any) => ['executive_manager', 'sales_manager', 'supervisor', 'finance_manager'].includes(s.role)).length)}</div><div className="stat-hint">با دسترسی‌های متفاوت</div></div>
        <div className="stat-card"><div className="stat-top"><span className="stat-label">مشاوران</span></div><div className="stat-value">{faNum(data.staff.filter((s: any) => s.role === 'advisor').length)}</div><div className="stat-hint">فقط محدودهٔ پرونده‌های خود</div></div>
      </div>

      <div className="filter-bar standalone-bar">
        <div className="filter-search">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی نام، کد، سمت یا واحد…" aria-label="جست‌وجوی کارکنان" />
        </div>
        <span className="muted small">{data.can_manage ? 'امکان فعال/غیرفعال‌کردن حساب‌ها (به‌جز حساب خودتان) فعال است.' : 'نمایش ساختار سازمانی؛ تغییر وضعیت حساب‌ها فقط برای مدیر سامانه فعال است.'}</span>
      </div>

      {grouped.length === 0 ? (
        <Panel><EmptyState title="کارمندی با این مشخصات پیدا نشد" icon={<Users size={22} />} /></Panel>
      ) : grouped.map(([key, g]) => (
        <Panel
          key={String(key)}
          title={<span className="unit-title"><Building size={17} /> {g.name}</span>}
          subtitle={`${faNum(g.rows.length)} نفر · ${g.kind === 'sales' ? 'واحد فروش و عملیات' : g.kind === 'finance' ? 'واحد مالی و قراردادها' : 'سایر'}`}
          flush
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>کارمند</th><th>نقش</th><th>سرپرست</th><th>تماس ساختگی</th><th>استخدام</th><th>وضعیت</th>{data.can_manage ? <th>عملیات</th> : null}</tr>
              </thead>
              <tbody>
                {g.rows.map((s: any) => (
                  <tr key={s.id} className={s.is_active ? '' : 'row-done'}>
                    <td>
                      <div className="cell-main">
                        <strong>{s.full_name} <span className="muted small">· {s.title}</span></strong>
                        <small className="mono">{s.code} · {s.username}</small>
                      </div>
                    </td>
                    <td><Badge tone={s.role === 'advisor' ? 'info' : s.role === 'supervisor' ? 'brand' : 'neutral'}>{s.role_meta?.label || s.role}</Badge></td>
                    <td>{s.supervisor_name || '—'}</td>
                    <td>
                      <div className="cell-main">
                        <small className="mono" dir="ltr">{s.phone || '—'}</small>
                        <small className="mono" dir="ltr">{s.email || '—'}</small>
                      </div>
                    </td>
                    <td>{s.hire_date ? formatDate(s.hire_date) : '—'}</td>
                    <td><Badge tone={s.is_active ? 'ok' : 'neutral'} dot>{s.is_active ? 'فعال' : 'غیرفعال'}</Badge></td>
                    {data.can_manage ? (
                      <td>
                        <button
                          className={classNames('btn btn-sm', s.is_active ? '' : 'btn-primary')}
                          disabled={busyId === s.id || s.id === me.user.id}
                          title={s.id === me.user.id ? 'امکان غیرفعال‌سازی حساب خودتان وجود ندارد' : ''}
                          onClick={() => toggleActive(s)}
                        >
                          <Power size={14} /> {s.is_active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ))}
    </>
  );
}
