import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Building2, Pencil, CheckCircle2, MapPin, RotateCcw, Ruler, BedDouble, CalendarDays } from 'lucide-react';
import { get, post, put, patch, withQuery, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Modal, Field, Spinner, ErrorBox, EmptyState, useToast, toneFor } from '../ui';
import {
  PROPERTY_STATUS, PROPERTY_TYPES, REGIONS, FEATURES, DEAL_STAGE, DEAL_STATUS,
  propertyPriceSummary, faNum, formatDate, formatDateShort, formatToman, daysUntil, tomanToIrr, irrToToman,
  classNames, parseList,
} from '../utils';

type StaffOption = { id: number; full_name: string; role: string };

const EDITABLE_STATUSES = ['active', 'reserved', 'sold', 'rented', 'expired'];

function PropertyForm({
  initial, onSubmit, allowAssign, staffOptions,
}: {
  initial?: any;
  onSubmit: (payload: any) => Promise<void>;
  allowAssign?: boolean;
  staffOptions?: StaffOption[];
}) {
  const p = initial || {};
  const [title, setTitle] = useState<string>(p.title || '');
  const [dealType, setDealType] = useState<string>(p.deal_type || 'sale');
  const [propertyType, setPropertyType] = useState<string>(p.property_type || PROPERTY_TYPES[0]);
  const [region, setRegion] = useState<string>(p.region || REGIONS[0]);
  const [address, setAddress] = useState<string>(p.address || '');
  const [area, setArea] = useState<string>(p.area ? String(p.area) : '');
  const [bedrooms, setBedrooms] = useState<string>(p.bedrooms !== null && p.bedrooms !== undefined ? String(p.bedrooms) : '');
  const [bathrooms, setBathrooms] = useState<string>(p.bathrooms !== null && p.bathrooms !== undefined ? String(p.bathrooms) : '');
  const [floor, setFloor] = useState<string>(p.floor !== null && p.floor !== undefined ? String(p.floor) : '');
  const [totalFloors, setTotalFloors] = useState<string>(p.total_floors !== null && p.total_floors !== undefined ? String(p.total_floors) : '');
  const [buildYear, setBuildYear] = useState<string>(p.build_year ? String(p.build_year) : '');
  const [price, setPrice] = useState<string>(p.price_irr ? String(irrToToman(p.price_irr)) : '');
  const [deposit, setDeposit] = useState<string>(p.deposit_irr ? String(irrToToman(p.deposit_irr)) : '');
  const [monthly, setMonthly] = useState<string>(p.monthly_rent_irr ? String(irrToToman(p.monthly_rent_irr)) : '');
  const [ownerName, setOwnerName] = useState<string>(p.owner_name || '');
  const [ownerPhone, setOwnerPhone] = useState<string>(p.owner_phone || '');
  const [features, setFeatures] = useState<string[]>(parseList(p.features));
  const [validUntil, setValidUntil] = useState<string>(p.valid_until ? String(p.valid_until).slice(0, 10) : '');
  const [description, setDescription] = useState<string>(p.description || '');
  const [assignedId, setAssignedId] = useState<string>('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (value: string) => setFeatures((list) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]));
  const num = (v: string) => (v === '' ? null : Number(v));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!title.trim()) { setErr('عنوان فایل را وارد کنید.'); return; }
    if (!region.trim()) { setErr('منطقه را وارد کنید.'); return; }
    if (!area) { setErr('متراژ را وارد کنید.'); return; }
    if (dealType === 'sale' && !price) { setErr('برای فایل فروشی، قیمت را وارد کنید.'); return; }
    if (dealType === 'rent' && !deposit && !monthly) { setErr('برای فایل اجاره‌ای، ودیعه یا اجارهٔ ماهانه را وارد کنید.'); return; }
    const payload: any = {
      title: title.trim(),
      deal_type: dealType,
      property_type: propertyType,
      region: region.trim(),
      address: address.trim() || 'آدرس نمایشی ثبت نشده',
      area: Number(area),
      bedrooms: num(bedrooms),
      bathrooms: num(bathrooms),
      floor: num(floor),
      total_floors: num(totalFloors),
      build_year: num(buildYear),
      price_irr: dealType === 'sale' && price !== '' ? tomanToIrr(Number(price)) : null,
      deposit_irr: dealType === 'rent' && deposit !== '' ? tomanToIrr(Number(deposit)) : null,
      monthly_rent_irr: dealType === 'rent' && monthly !== '' ? tomanToIrr(Number(monthly)) : null,
      owner_name: ownerName.trim() || 'مالک نمایشی',
      owner_phone: ownerPhone.trim() || null,
      features,
      valid_until: validUntil ? new Date(`${validUntil}T23:59:59`).toISOString() : undefined,
      description: description.trim() || null,
    };
    if (!initial && allowAssign && assignedId) payload.assigned_staff_id = Number(assignedId);
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (e: any) {
      setErr(e instanceof ApiError ? e.message : 'ثبت فایل ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form-grid">
      {err ? <div className="error-box span-2" role="alert">{err}</div> : null}
      <Field label="عنوان فایل" required>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: آپارتمان ۱۴۵ متری ویو دریا" />
      </Field>
      <Field label="نوع معامله">
        <select value={dealType} onChange={(e) => setDealType(e.target.value)}>
          <option value="sale">فروش</option>
          <option value="rent">اجاره</option>
        </select>
      </Field>
      <Field label="نوع ملک">
        <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="منطقه" required>
        <input list="kv-regions" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="منطقه" />
        <datalist id="kv-regions">{REGIONS.map((r) => <option key={r} value={r} />)}</datalist>
      </Field>
      <Field label="آدرس (ساختگی)">
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="نشانی ساختگی ملک" />
      </Field>
      <Field label="متراژ (متر)" required>
        <input type="number" min={0} value={area} onChange={(e) => setArea(e.target.value)} dir="ltr" />
      </Field>
      <Field label="اتاق خواب">
        <input type="number" min={0} value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} dir="ltr" />
      </Field>
      <Field label="سرویس بهداشتی">
        <input type="number" min={0} value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} dir="ltr" />
      </Field>
      <Field label="طبقه">
        <input type="number" min={0} value={floor} onChange={(e) => setFloor(e.target.value)} dir="ltr" />
      </Field>
      <Field label="تعداد طبقات">
        <input type="number" min={0} value={totalFloors} onChange={(e) => setTotalFloors(e.target.value)} dir="ltr" />
      </Field>
      <Field label="سال ساخت">
        <input type="number" min={0} value={buildYear} onChange={(e) => setBuildYear(e.target.value)} dir="ltr" />
      </Field>
      {dealType === 'sale' ? (
        <Field label="قیمت (تومان)" required>
          <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} dir="ltr" />
        </Field>
      ) : (
        <>
          <Field label="ودیعه (تومان)">
            <input type="number" min={0} value={deposit} onChange={(e) => setDeposit(e.target.value)} dir="ltr" />
          </Field>
          <Field label="اجارهٔ ماهانه (تومان)">
            <input type="number" min={0} value={monthly} onChange={(e) => setMonthly(e.target.value)} dir="ltr" />
          </Field>
        </>
      )}
      <Field label="نام مالک (ساختگی)">
        <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="مالک نمایشی" />
      </Field>
      <Field label="تلفن مالک (ساختگی)">
        <input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} dir="ltr" placeholder="DEMO-OWNER-0000" />
      </Field>
      <Field label="اعتبار آگهی تا">
        <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} dir="ltr" />
      </Field>
      {!initial && allowAssign && staffOptions && staffOptions.length > 0 ? (
        <Field label="کارشناس مسئول">
          <select value={assignedId} onChange={(e) => setAssignedId(e.target.value)}>
            <option value="">خودم</option>
            {staffOptions.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
      ) : null}
      <div className="field span-2">
        <span className="field-label">امکانات</span>
        <div className="chip-select">
          {FEATURES.map((f) => (
            <button type="button" key={f} className={classNames('pick-chip', features.includes(f) && 'active')} onClick={() => toggle(f)}>{f}</button>
          ))}
        </div>
      </div>
      <Field label="توضیحات">
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="توضیحات ساختگی فایل" />
      </Field>
      <div className="form-actions span-2">
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'در حال ذخیره…' : 'ذخیرهٔ فایل'}</button>
      </div>
    </form>
  );
}

export default function Properties({ route }: { route: any }) {
  const { can, me } = useApp();
  const toast = useToast();
  const initialStatus = route.query.get('status') || '';
  const openId = route.query.get('open');
  const [filters, setFilters] = useState({ q: '', status: initialStatus, deal_type: '', property_type: '', region: '', mine: '' });
  const [searchText, setSearchText] = useState('');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [newOpen, setNewOpen] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [detailId, setDetailId] = useState<number | null>(openId ? Number(openId) : null);
  const [detailError, setDetailError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = () => {
    setError('');
    get(withQuery('/api/properties', { ...filters, q: filters.q.trim() })).then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, [filters]);

  const loadDetail = (id: number) => {
    setDetailError('');
    get(`/api/properties/${id}`).then(setDetail).catch((e) => { setDetailError(e.message); setDetail(null); });
  };
  useEffect(() => {
    if (detailId) loadDetail(detailId);
  }, [detailId]);

  useEffect(() => {
    if (me.user.role === 'executive_manager' || me.user.role === 'sales_manager') {
      get('/api/staff').then((d) => setStaffOptions((d.staff || []).filter((s: any) => s.is_active && ['advisor', 'supervisor'].includes(s.role)))).catch(() => {});
    }
  }, [me.user.role]);

  useEffect(() => {
    const t = setTimeout(() => { if (searchText !== filters.q) setFilters((f) => ({ ...f, q: searchText })); }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const canCreate = can('properties.manage_own') || can('properties.manage_all');
  const hasFilter = Boolean(filters.q || filters.status || filters.deal_type || filters.property_type || filters.region || filters.mine);
  const reset = () => { setSearchText(''); setFilters({ q: '', status: '', deal_type: '', property_type: '', region: '', mine: '' }); };

  const statusTotal = (key: string) => Number(data?.status_counts?.find((x: any) => x.status === key)?.count || 0);

  const changeStatus = async (status: string) => {
    if (!detail) return;
    setStatusBusy(true);
    try {
      await patch(`/api/properties/${detail.property.id}/status`, { status });
      toast(`وضعیت فایل به «${PROPERTY_STATUS[status] || status}» تغییر کرد.`, 'success');
      loadDetail(detail.property.id);
      load();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تغییر وضعیت ناموفق بود', 'error');
    } finally {
      setStatusBusy(false);
    }
  };

  const approve = async () => {
    if (!detail) return;
    setStatusBusy(true);
    try {
      await post(`/api/properties/${detail.property.id}/approve`, {});
      toast('فایل تأیید شد و به وضعیت فعال درآمد.', 'success');
      loadDetail(detail.property.id);
      load();
    } catch (e: any) {
      toast(e instanceof ApiError ? e.message : 'تأیید فایل ناموفق بود', 'error');
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="فایل‌های ملکی"
        subtitle="فایل‌های فروش و اجاره در محدودهٔ دید شما؛ فایل‌های در انتظار تأیید فقط برای ثبت‌کننده و تأییدکننده دیده می‌شوند."
        actions={canCreate ? <button className="btn btn-primary" onClick={() => setNewOpen(true)}><Plus size={17} /> فایل جدید</button> : null}
      />

      <div className="status-chips property-chips">
        <button className={classNames('status-chip', !filters.status && 'selected-chip')} onClick={() => setFilters((f) => ({ ...f, status: '' }))}>
          <span className="chip-label">همه</span><strong>{faNum((data?.items?.length) || 0)}</strong>
        </button>
        {Object.entries(PROPERTY_STATUS).map(([key, label]) => (
          <button key={key} className={classNames('status-chip', filters.status === key && 'selected-chip', !statusTotal(key) && 'muted-chip')} onClick={() => setFilters((f) => ({ ...f, status: f.status === key ? '' : key }))}>
            <Badge tone={toneFor(key)}>{label}</Badge><strong>{faNum(statusTotal(key))}</strong>
          </button>
        ))}
      </div>

      <Panel flush>
        <div className="filter-bar">
          <div className="filter-search">
            <Search size={16} />
            <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="عنوان، کد، منطقه یا آدرس…" aria-label="جست‌وجوی فایل" />
          </div>
          <select value={filters.deal_type} onChange={(e) => setFilters((f) => ({ ...f, deal_type: e.target.value }))} aria-label="نوع معامله">
            <option value="">فروش و اجاره</option>
            <option value="sale">فروش</option>
            <option value="rent">اجاره</option>
          </select>
          <select value={filters.property_type} onChange={(e) => setFilters((f) => ({ ...f, property_type: e.target.value }))} aria-label="نوع ملک">
            <option value="">همهٔ انواع ملک</option>
            {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={filters.region} onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))} aria-label="منطقه">
            <option value="">همهٔ مناطق</option>
            {(data?.regions || REGIONS).map((r: string) => <option key={r} value={r}>{r}</option>)}
          </select>
          {canCreate ? (
            <label className="check-inline">
              <input type="checkbox" checked={filters.mine === '1'} onChange={(e) => setFilters((f) => ({ ...f, mine: e.target.checked ? '1' : '' }))} />
              فقط فایل‌های من
            </label>
          ) : null}
          {hasFilter ? <button className="btn btn-sm" onClick={reset}><RotateCcw size={14} /> پاک‌کردن</button> : null}
        </div>

        {error ? <div className="panel-pad"><ErrorBox message={error} onRetry={load} /></div> : null}
        {!data && !error ? <div className="panel-pad"><Spinner /></div> : null}
        {data ? (
          data.items.length === 0 ? (
            <EmptyState title="فایلی با این مشخصات پیدا نشد" text="فیلترها را تغییر دهید یا فایل جدیدی ثبت کنید." icon={<Building2 size={22} />} />
          ) : (
            <>
              <div className="table-meta"><span>{faNum(data.items.length)} فایل نمایش داده می‌شود</span></div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>فایل</th>
                      <th>نوع</th>
                      <th>منطقه</th>
                      <th>متراژ</th>
                      <th>قیمت</th>
                      <th>وضعیت</th>
                      <th>کارشناس</th>
                      <th>اعتبار</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((p: any) => {
                      const d = daysUntil(p.valid_until);
                      return (
                        <tr key={p.id} className="clickable" onClick={() => { setDetail(null); setDetailId(p.id); }}>
                          <td>
                            <div className="cell-main">
                              <strong>{p.title}</strong>
                              <small className="mono">{p.code} · مالک: {p.owner_name}</small>
                            </div>
                          </td>
                          <td><Badge tone={p.deal_type === 'rent' ? 'info' : 'neutral'}>{p.deal_type === 'rent' ? 'اجاره' : 'فروش'}</Badge> <span className="muted">{p.property_type}</span></td>
                          <td><MapPin size={13} /> {p.region}</td>
                          <td>{faNum(p.area || 0)} متر{p.bedrooms ? ` · ${faNum(p.bedrooms)} اتاق` : ''}</td>
                          <td className="amount">{propertyPriceSummary(p)}</td>
                          <td><Badge tone={toneFor(p.status)} dot>{PROPERTY_STATUS[p.status] || p.status}</Badge></td>
                          <td>{p.assigned_name || '—'}</td>
                          <td>{d === null ? '—' : d < 0 ? <span className="overdue-text">منقضی</span> : d <= 7 ? <span className="overdue-text">{faNum(d)} روز مانده</span> : <span>{faNum(d)} روز</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : null}
      </Panel>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="ثبت فایل ملکی جدید (نمایشی)" size="lg">
        <PropertyForm
          allowAssign={staffOptions.length > 0}
          staffOptions={staffOptions}
          onSubmit={async (payload) => {
            const created = await post('/api/properties', payload);
            toast(created.status === 'pending_approval' ? `فایل ${created.code} ثبت شد و در انتظار تأیید است.` : `فایل ${created.code} ثبت و فعال شد.`, 'success');
            setNewOpen(false);
            load();
          }}
        />
      </Modal>

      <Modal open={detailId !== null} onClose={() => { setDetailId(null); setDetail(null); setDetailError(''); }} title={detail?.property?.title || 'جزئیات فایل ملکی'} size="lg">
        {detailError ? <ErrorBox message={detailError} onRetry={() => detailId && loadDetail(detailId)} /> : null}
        {!detail && !detailError ? <Spinner /> : null}
        {detail ? (
          <div className="stack">
            <div className="detail-head-row">
              <div className="chip-inline">
                <Badge tone={toneFor(detail.property.status)} dot>{PROPERTY_STATUS[detail.property.status] || detail.property.status}</Badge>
                <Badge tone={detail.property.deal_type === 'rent' ? 'info' : 'neutral'}>{detail.property.deal_type === 'rent' ? 'اجاره' : 'فروش'}</Badge>
                <Badge tone="neutral">{detail.property.property_type}</Badge>
                <Badge tone="neutral">{detail.property.region}</Badge>
                <span className="mono muted">{detail.property.code}</span>
              </div>
              <div className="inline-actions">
                {detail.can_edit || (data?.can_approve && detail.property.status === 'pending_approval') ? (
                  <button className="btn btn-sm" onClick={() => { setEditOpen(true); setDetailId(null); }}><Pencil size={14} /> ویرایش</button>
                ) : null}
                {data?.can_approve && detail.property.status === 'pending_approval' ? (
                  <button className="btn btn-sm btn-primary" disabled={statusBusy} onClick={approve}><CheckCircle2 size={14} /> تأیید فایل</button>
                ) : null}
              </div>
            </div>

            <div className="kv-grid">
              <div className="kv-card"><small>قیمت / اجاره</small><strong className="amount big-amount">{propertyPriceSummary(detail.property)}</strong></div>
              <div className="kv-card"><small><Ruler size={13} /> متراژ</small><strong>{faNum(detail.property.area || 0)} متر</strong></div>
              <div className="kv-card"><small><BedDouble size={13} /> اتاق / سرویس</small><strong>{faNum(detail.property.bedrooms ?? 0)} / {faNum(detail.property.bathrooms ?? 0)}</strong></div>
              <div className="kv-card"><small><CalendarDays size={13} /> اعتبار آگهی</small><strong>{formatDate(detail.property.valid_until)}</strong></div>
            </div>

            <div className="kv-list">
              <div><span>آدرس</span><strong>{detail.property.address || '—'}</strong></div>
              <div><span>طبقه</span><strong>{detail.property.floor !== null && detail.property.floor !== undefined ? `${faNum(detail.property.floor)} از ${faNum(detail.property.total_floors ?? '—')}` : '—'}</strong></div>
              <div><span>سال ساخت</span><strong>{detail.property.build_year ? faNum(detail.property.build_year) : '—'}</strong></div>
              <div><span>مالک (ساختگی)</span><strong>{detail.property.owner_name} · <span className="mono" dir="ltr">{detail.property.owner_phone || '—'}</span></strong></div>
              <div><span>کارشناس مسئول</span><strong>{detail.property.assigned_name || '—'}</strong></div>
              <div><span>تأییدکننده</span><strong>{detail.property.reviewer_name || '—'}</strong></div>
              <div><span>امکانات</span><span className="chip-inline">{detail.property.features.length ? detail.property.features.map((f: string) => <Badge key={f} tone="neutral">{f}</Badge>) : '—'}</span></div>
              {detail.property.description ? <div><span>توضیحات</span><strong>{detail.property.description}</strong></div> : null}
            </div>

            {detail.can_edit ? (
              <div className="status-change">
                <span className="field-label">تغییر وضعیت فایل</span>
                <div className="inline-actions">
                  {EDITABLE_STATUSES.map((s) => (
                    <button key={s} className={classNames('btn btn-sm', detail.property.status === s && 'btn-primary')} disabled={statusBusy || detail.property.status === s} onClick={() => changeStatus(s)}>
                      {PROPERTY_STATUS[s]}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <h4 className="sub-title">معاملات مرتبط با این فایل</h4>
              {detail.deals.length === 0 ? <p className="muted">معامله‌ای برای این فایل ثبت نشده است.</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>کد</th><th>مشتری</th><th>مبلغ</th><th>مرحله</th><th>وضعیت</th></tr></thead>
                    <tbody>
                      {detail.deals.map((d: any) => (
                        <tr key={d.id}>
                          <td className="mono">{d.code}</td>
                          <td>{d.customer_name}</td>
                          <td className="amount">{formatToman(d.value_irr, true)}</td>
                          <td><Badge tone={toneFor(d.stage)}>{DEAL_STAGE[d.stage] || d.stage}</Badge></td>
                          <td><Badge tone={toneFor(d.status)}>{DEAL_STATUS[d.status] || d.status}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="ویرایش فایل ملکی" size="lg">
        {detail?.property ? (
          <PropertyForm
            initial={detail.property}
            onSubmit={async (payload) => {
              await put(`/api/properties/${detail.property.id}`, payload);
              toast('فایل ملکی به‌روزرسانی شد. اگر فایل در انتظار تأیید باشد، پس از ویرایش توسط تأییدکننده بررسی می‌شود.', 'success');
              setEditOpen(false);
              load();
              if (detail?.property?.id) { const pid = detail.property.id; setDetailId(null); setTimeout(() => setDetailId(pid), 0); }
            }}
          />
        ) : null}
      </Modal>
    </>
  );
}
