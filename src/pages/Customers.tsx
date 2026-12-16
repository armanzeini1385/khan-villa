import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Users, RotateCcw } from 'lucide-react';
import { get, post, withQuery, ApiError } from '../api';
import { useApp, navigate } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, useToast, toneFor } from '../ui';
import {
  STAGE_TITLES, REGIONS, PROPERTY_TYPES, FEATURES, REQUEST_TYPE, customerNeedSummary, customerBudgetSummary,
  faNum, formatDate, formatDateShort, relativeTime, todayInputDate, tomanToIrr, irrToToman, classNames, parseList,
} from '../utils';

type StaffOption = { id: number; full_name: string; role: string; role_meta?: { label: string } };

export function CustomerForm({
  initial, staffOptions, canAssign, onSubmit,
}: {
  initial?: any;
  staffOptions?: StaffOption[];
  canAssign?: boolean;
  onSubmit: (payload: any) => Promise<void>;
}) {
  const c = initial || {};
  const [fullName, setFullName] = useState<string>(c.full_name || '');
  const [company, setCompany] = useState<string>(c.company || '');
  const [customerType, setCustomerType] = useState<string>(c.customer_type || 'person');
  const [phone, setPhone] = useState<string>(c.phone || '');
  const [nationalId, setNationalId] = useState<string>(c.national_id || '');
  const [requestType, setRequestType] = useState<string>(c.request_type || 'buy');
  const [propertyType, setPropertyType] = useState<string>(c.property_type || PROPERTY_TYPES[0]);
  const [budgetMin, setBudgetMin] = useState<string>(c.budget_min_irr ? String(irrToToman(c.budget_min_irr)) : '');
  const [budgetMax, setBudgetMax] = useState<string>(c.budget_max_irr ? String(irrToToman(c.budget_max_irr)) : '');
  const [deposit, setDeposit] = useState<string>(c.deposit_budget_irr ? String(irrToToman(c.deposit_budget_irr)) : '');
  const [rent, setRent] = useState<string>(c.rent_budget_irr ? String(irrToToman(c.rent_budget_irr)) : '');
  const [minArea, setMinArea] = useState<string>(c.min_area ? String(c.min_area) : '');
  const [maxArea, setMaxArea] = useState<string>(c.max_area ? String(c.max_area) : '');
  const [bedrooms, setBedrooms] = useState<string>(c.bedrooms !== null && c.bedrooms !== undefined ? String(c.bedrooms) : '');
  const [regions, setRegions] = useState<string[]>(parseList(c.preferred_regions));
  const [features, setFeatures] = useState<string[]>(parseList(c.features));
  const [notes, setNotes] = useState<string>(c.notes || '');
  const [nextFollowup, setNextFollowup] = useState<string>(c.next_followup_at ? String(c.next_followup_at).slice(0, 10) : '');
  const [ownerId, setOwnerId] = useState<string>(c.owner_staff_id ? String(c.owner_staff_id) : '');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!fullName.trim()) { setErr('نام مشتری را وارد کنید.'); return; }
    const num = (v: string) => (v === '' ? null : Number(v));
    const payload: any = {
      full_name: fullName.trim(),
      company: company.trim() || null,
      customer_type: customerType,
      phone: phone.trim() || null,
      national_id: nationalId.trim() || null,
      request_type: requestType,
      property_type: propertyType,
      budget_min_irr: requestType === 'buy' && budgetMin !== '' ? tomanToIrr(Number(budgetMin)) : null,
      budget_max_irr: requestType === 'buy' && budgetMax !== '' ? tomanToIrr(Number(budgetMax)) : null,
      deposit_budget_irr: requestType === 'rent' && deposit !== '' ? tomanToIrr(Number(deposit)) : null,
      rent_budget_irr: requestType === 'rent' && rent !== '' ? tomanToIrr(Number(rent)) : null,
      min_area: num(minArea),
      max_area: num(maxArea),
      bedrooms: num(bedrooms),
      preferred_regions: regions,
      features,
      notes: notes.trim() || null,
      next_followup_at: nextFollowup ? new Date(`${nextFollowup}T09:00:00`).toISOString() : null,
    };
    if (canAssign && ownerId) payload.owner_staff_id = Number(ownerId);
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (e: any) {
      setErr(e instanceof ApiError ? e.message : 'ثبت اطلاعات ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form-grid">
      {err ? <div className="error-box span-2" role="alert">{err}</div> : null}
      <Field label="نام و نام خانوادگی" required>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="مثلاً: سارا نمونه‌زاده" />
      </Field>
      <Field label="نوع مشتری">
        <select value={customerType} onChange={(e) => setCustomerType(e.target.value)}>
          <option value="person">شخص حقیقی</option>
          <option value="company">شخص حقوقی</option>
        </select>
      </Field>
      <Field label="نام شرکت (اختیاری)">
        <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="در صورت شخص حقوقی" />
      </Field>
      <Field label="شمارهٔ تماس (ساختگی)">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" placeholder="DEMO-0912-0000" />
      </Field>
      <Field label="کد ملی (ساختگی)">
        <input value={nationalId} onChange={(e) => setNationalId(e.target.value)} dir="ltr" placeholder="DEMO-ID-0000" />
      </Field>
      <Field label="نوع درخواست">
        <select value={requestType} onChange={(e) => setRequestType(e.target.value)}>
          <option value="buy">خرید</option>
          <option value="rent">اجاره</option>
        </select>
      </Field>
      <Field label="نوع ملک">
        <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </Field>
      {requestType === 'buy' ? (
        <>
          <Field label="حداقل بودجه (تومان)">
            <input type="number" min={0} value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} dir="ltr" placeholder="مثلاً 8000000000" />
          </Field>
          <Field label="حداکثر بودجه (تومان)">
            <input type="number" min={0} value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} dir="ltr" placeholder="مثلاً 12000000000" />
          </Field>
        </>
      ) : (
        <>
          <Field label="بودجهٔ ودیعه (تومان)">
            <input type="number" min={0} value={deposit} onChange={(e) => setDeposit(e.target.value)} dir="ltr" />
          </Field>
          <Field label="بودجهٔ اجارهٔ ماهانه (تومان)">
            <input type="number" min={0} value={rent} onChange={(e) => setRent(e.target.value)} dir="ltr" />
          </Field>
        </>
      )}
      <Field label="حداقل متراژ (متر)">
        <input type="number" min={0} value={minArea} onChange={(e) => setMinArea(e.target.value)} dir="ltr" />
      </Field>
      <Field label="حداکثر متراژ (متر)">
        <input type="number" min={0} value={maxArea} onChange={(e) => setMaxArea(e.target.value)} dir="ltr" />
      </Field>
      <Field label="تعداد اتاق خواب">
        <input type="number" min={0} value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} dir="ltr" />
      </Field>
      <Field label="تاریخ پیگیری بعدی">
        <input type="date" value={nextFollowup} onChange={(e) => setNextFollowup(e.target.value)} dir="ltr" />
      </Field>
      {canAssign && staffOptions && staffOptions.length > 0 ? (
        <Field label="مسئول پرونده">
          <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            <option value="">خودم</option>
            {staffOptions.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
      ) : null}
      <div className="field span-2">
        <span className="field-label">مناطق مورد نظر</span>
        <div className="chip-select">
          {REGIONS.map((r) => (
            <button type="button" key={r} className={classNames('pick-chip', regions.includes(r) && 'active')} onClick={() => toggle(regions, setRegions, r)}>{r}</button>
          ))}
        </div>
      </div>
      <div className="field span-2">
        <span className="field-label">امکانات مورد نظر</span>
        <div className="chip-select">
          {FEATURES.map((f) => (
            <button type="button" key={f} className={classNames('pick-chip', features.includes(f) && 'active')} onClick={() => toggle(features, setFeatures, f)}>{f}</button>
          ))}
        </div>
      </div>
      <Field label="یادداشت" >
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="توضیحات ساختگی دربارهٔ نیاز مشتری" />
      </Field>
      <div className="form-actions span-2">
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'در حال ذخیره…' : 'ذخیرهٔ مشتری'}</button>
      </div>
    </form>
  );
}

function NewCustomerModal({ open, onClose, staffOptions, canAssign, onCreated }: {
  open: boolean; onClose: () => void; staffOptions: StaffOption[]; canAssign: boolean; onCreated: (c: any) => void;
}) {
  const toast = useToast();
  return (
    <Modal open={open} onClose={onClose} title="ثبت مشتری جدید (نمایشی)" size="lg">
      <CustomerForm
        staffOptions={staffOptions}
        canAssign={canAssign}
        onSubmit={async (payload) => {
          const created = await post('/api/customers', payload);
          toast(`مشتری «${created.full_name}» با کد ${created.code} ثبت شد.`, 'success');
          onCreated(created);
        }}
      />
    </Modal>
  );
}

export default function Customers({ route }: { route: any }) {
  const { can, me } = useApp();
  const toast = useToast();
  const initial = useMemo(() => ({
    q: route.query.get('q') || '',
    stage: route.query.get('stage') || '',
    request_type: route.query.get('request_type') || '',
    sort: route.query.get('sort') || 'recent',
  }), [route.raw]);
  const [filters, setFilters] = useState(initial);
  const [searchText, setSearchText] = useState(initial.q);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [newOpen, setNewOpen] = useState(false);

  const load = () => {
    setError('');
    get(withQuery('/api/customers', { ...filters, q: filters.q.trim(), limit: 250 }))
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, [filters]);

  useEffect(() => {
    if (me.user.role === 'executive_manager' || me.user.role === 'sales_manager') {
      get('/api/staff').then((d) => {
        setStaffOptions((d.staff || []).filter((s: any) => s.is_active && ['advisor', 'supervisor'].includes(s.role)));
      }).catch(() => setStaffOptions([]));
    }
  }, [me.user.role]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (searchText !== filters.q) setFilters((f) => ({ ...f, q: searchText }));
    }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const stages = data?.stages || [];
  const reset = () => {
    setSearchText('');
    setFilters({ q: '', stage: '', request_type: '', sort: 'recent' });
  };
  const hasFilter = Boolean(filters.q || filters.stage || filters.request_type || filters.sort !== 'recent');

  return (
    <>
      <PageHeader
        title="مشتریان و سرنخ‌ها"
        subtitle="همهٔ پرونده‌ها در محدودهٔ دسترسی شما؛ داده‌ها ساختگی و با شناسهٔ DEMO هستند."
        actions={can('customers.manage') ? (
          <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={17} /> مشتری جدید</button>
        ) : null}
      />

      <Panel flush>
        <div className="filter-bar">
          <div className="filter-search">
            <Search size={16} />
            <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="نام، کد، شماره تماس یا شرکت…" aria-label="جست‌وجوی مشتری" />
          </div>
          <select value={filters.stage} onChange={(e) => setFilters((f) => ({ ...f, stage: e.target.value }))} aria-label="فیلتر مرحله">
            <option value="">همهٔ مراحل</option>
            {stages.map((s: any) => <option key={s.key} value={s.key}>{s.title || STAGE_TITLES[s.key] || s.key}</option>)}
          </select>
          <select value={filters.request_type} onChange={(e) => setFilters((f) => ({ ...f, request_type: e.target.value }))} aria-label="فیلتر نوع درخواست">
            <option value="">خرید و اجاره</option>
            <option value="buy">خرید</option>
            <option value="rent">اجاره</option>
          </select>
          <select value={filters.sort} onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))} aria-label="ترتیب نمایش">
            <option value="recent">آخرین به‌روزرسانی</option>
            <option value="created">تازه‌ترین ثبت</option>
            <option value="name">نام (الف تا ی)</option>
            <option value="followup">نزدیک‌ترین پیگیری</option>
          </select>
          {hasFilter ? <button className="btn btn-sm" onClick={reset}><RotateCcw size={14} /> پاک‌کردن فیلترها</button> : null}
        </div>
        {error ? <div className="panel-pad"><ErrorBox message={error} onRetry={load} /></div> : null}
        {!data && !error ? <div className="panel-pad"><Spinner /></div> : null}
        {data ? (
          <>
            <div className="table-meta">
              <span>نمایش {faNum(data.shown)} پرونده از {faNum(data.total)} پروندهٔ در دسترس شما</span>
              {data.shown === 0 && data.total > 0 ? <span className="muted">فیلتر فعلی نتیجه‌ای ندارد.</span> : null}
            </div>
            {data.items.length === 0 ? (
              <EmptyState title="مشتری‌ای پیدا نشد" text="می‌توانید فیلترها را پاک کنید یا مشتری جدیدی ثبت کنید." icon={<Users size={22} />} action={can('customers.manage') ? <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={16} /> مشتری جدید</button> : null} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>مشتری</th>
                      <th>تماس</th>
                      <th>نیاز</th>
                      <th>بودجه</th>
                      <th>مرحله</th>
                      <th>مسئول</th>
                      <th>پیگیری بعدی</th>
                      <th>فعالیت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((c: any) => {
                      const followDays = c.next_followup_at ? Math.ceil((new Date(c.next_followup_at).getTime() - Date.now()) / 86400000) : null;
                      const late = followDays !== null && followDays < 0 && c.status === 'active';
                      return (
                        <tr key={c.id} className="clickable" onClick={() => navigate(`/customers/${c.id}`)}>
                          <td>
                            <div className="cell-main">
                              <strong>{c.full_name}</strong>
                              <small className="mono">{c.code}{c.company ? ` · ${c.company}` : ''}</small>
                            </div>
                          </td>
                          <td className="mono" dir="ltr">{c.phone || '—'}</td>
                          <td>{customerNeedSummary(c)}</td>
                          <td className="amount">{customerBudgetSummary(c)}</td>
                          <td><Badge tone={toneFor(c.stage)} dot>{STAGE_TITLES[c.stage] || c.stage}</Badge></td>
                          <td>{c.owner_name || '—'}</td>
                          <td>
                            {c.next_followup_at ? (
                              <span className={late ? 'overdue-text' : ''}>
                                {formatDateShort(c.next_followup_at)}
                                {late ? ' · گذشته' : followDays === 0 ? ' · امروز' : followDays === 1 ? ' · فردا' : ''}
                              </span>
                            ) : '—'}
                          </td>
                          <td>{faNum(c.activity_count)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </Panel>

      <NewCustomerModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        staffOptions={staffOptions}
        canAssign={staffOptions.length > 0}
        onCreated={(c) => { setNewOpen(false); navigate(`/customers/${c.id}`); }}
      />
    </>
  );
}
