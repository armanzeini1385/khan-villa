export const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function faNum(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function groupNum(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(Math.round(n));
  return sign + String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
}

export function faGroup(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return faNum(groupNum(value));
}

export function tomanToIrr(toman: number): number {
  return Math.round(toman * 10);
}

export function irrToToman(irr: number | string | null | undefined): number {
  return Math.round(Number(irr || 0) / 10);
}

export function formatToman(irr: number | string | null | undefined, short = false): string {
  if (irr === null || irr === undefined || irr === '') return '—';
  const toman = Number(irr) / 10;
  if (short && Math.abs(toman) >= 1_000_000_000) {
    const b = toman / 1_000_000_000;
    const text = b >= 10 ? String(Math.round(b)) : String(Math.round(b * 10) / 10).replace('.', '٫');
    return `${faNum(text)} میلیارد تومان`;
  }
  return `${faGroup(toman)} تومان`;
}

export function formatIrr(irr: number | string | null | undefined): string {
  if (irr === null || irr === undefined || irr === '') return '—';
  return `${faGroup(irr)} ریال`;
}

const dateFmt = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
const dateShortFmt = new Intl.DateTimeFormat('fa-IR', { year: '2-digit', month: '2-digit', day: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const weekdayFmt = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
const monthFmt = new Intl.DateTimeFormat('fa-IR', { month: 'short' });

export function isValidDate(value: any): value is string | number | Date {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!isValidDate(value)) return '—';
  return dateFmt.format(new Date(value));
}

export function formatDateShort(value: string | Date | null | undefined): string {
  if (!isValidDate(value)) return '—';
  return dateShortFmt.format(new Date(value));
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!isValidDate(value)) return '—';
  return timeFmt.format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!isValidDate(value)) return '—';
  const d = new Date(value);
  return `${dateFmt.format(d)}، ساعت ${timeFmt.format(d)}`;
}

export function formatWeekday(value: string | Date): string {
  return weekdayFmt.format(new Date(value));
}

export function formatMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return monthFmt.format(new Date(y, m - 1, 1));
}

export function relativeTime(value: string | Date | null | undefined): string {
  if (!isValidDate(value)) return '—';
  const diff = Date.now() - new Date(value).getTime();
  const abs = Math.abs(diff);
  const minute = 60000;
  const hour = 3600000;
  const day = 86400000;
  const suffix = diff >= 0 ? 'پیش' : 'بعد';
  if (abs < minute) return 'هم‌اکنون';
  if (abs < hour) return `${faNum(Math.round(abs / minute))} دقیقه ${suffix}`;
  if (abs < day) return `${faNum(Math.round(abs / hour))} ساعت ${suffix}`;
  if (abs < 30 * day) return `${faNum(Math.round(abs / day))} روز ${suffix}`;
  return formatDate(value);
}

export function daysUntil(value: string | Date | null | undefined): number | null {
  if (!isValidDate(value)) return null;
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86400000);
}

export function toLocalInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function localInputToIso(value: string): string {
  if (!value) return '';
  return new Date(value).toISOString();
}

export function todayInputDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const STAGE_TITLES: Record<string, string> = {
  new: 'نیازسنجی',
  contacted: 'تماس اولیه',
  qualified: 'تکمیل نیازها',
  proposal: 'ارائهٔ پیشنهاد',
  visit_scheduled: 'زمان‌بندی بازدید',
  visited: 'بازدید انجام‌شده',
  negotiation: 'مذاکره',
  preliminary: 'توافق اولیه',
  contract: 'تنظیم قرارداد',
  won: 'قرارداد نهایی',
  lost: 'از دست‌رفته',
};

export const PROPERTY_STATUS: Record<string, string> = {
  active: 'فعال',
  reserved: 'رزرو‌شده',
  sold: 'فروخته‌شده',
  rented: 'اجاره‌رفته',
  pending_approval: 'در انتظار تأیید',
  expired: 'منقضی',
};

export const VISIT_STATUS: Record<string, string> = {
  scheduled: 'زمان‌بندی‌شده',
  completed: 'انجام‌شده',
  cancelled: 'لغوشده',
  no_show: 'عدم حضور مشتری',
};

export const TASK_STATUS: Record<string, string> = {
  open: 'باز',
  in_progress: 'در حال انجام',
  done: 'انجام‌شده',
};

export const TASK_CATEGORY: Record<string, string> = {
  followup: 'پیگیری مشتری',
  finance_referral: 'ارجاع مالی/قرارداد',
  meeting: 'جلسه',
  admin: 'اداری',
  documents: 'مدارک',
};

export const PRIORITY: Record<string, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'زیاد',
  urgent: 'فوری',
};

export const CONTRACT_STATUS: Record<string, string> = {
  pending_approval: 'در انتظار تأیید',
  active: 'فعال',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
};

export const COMMISSION_STATUS: Record<string, string> = {
  pending: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
};

export const DEAL_STATUS: Record<string, string> = {
  open: 'باز',
  won: 'موفق',
  lost: 'ناموفق',
};

export const DEAL_STAGE: Record<string, string> = {
  negotiation: 'مذاکره',
  preliminary: 'توافق اولیه',
  contract: 'تنظیم قرارداد',
  won: 'قرارداد نهایی',
  lost: 'از دست‌رفته',
};

export const COMMISSION_ROLE: Record<string, string> = {
  advisor: 'مشاور',
  supervisor: 'سرپرست',
  contract_manager: 'مسئول قرارداد',
};

export const LEDGER_KIND: Record<string, string> = {
  contract_receipt: 'دریافت وجه قرارداد',
  commission_payout: 'پرداخت کمیسیون',
  expense: 'هزینه',
  adjustment: 'اصلاحیه',
};

export const CHANNEL: Record<string, string> = {
  sms: 'پیامک',
  telegram: 'تلگرام',
  whatsapp: 'واتساپ',
  email: 'ایمیل',
  payment: 'پرداخت',
};

export const ACTIVITY_TYPE: Record<string, string> = {
  call: 'تماس تلفنی',
  note: 'یادداشت',
  message: 'پیام',
  followup: 'پیگیری',
  meeting: 'جلسه',
  visit_note: 'نتیجهٔ بازدید',
  proposal: 'پیشنهاد فایل',
};

export const REQUEST_TYPE: Record<string, string> = { buy: 'خرید', rent: 'اجاره' };

export const REGIONS = ['ساحل جنوبی', 'نخلستان', 'بندر قدیم', 'تپه‌های سبز', 'بلوار دریا'];
export const PROPERTY_TYPES = ['آپارتمان', 'ویلا', 'زمین', 'مغازه', 'دفتر کار'];
export const FEATURES = ['پارکینگ', 'آسانسور', 'انباری', 'ویو دریا', 'حیاط', 'بازسازی‌شده', 'استخر', 'لابی'];

export function parseList(value: any): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return value.split(',').map((x) => x.trim()).filter(Boolean);
    }
  }
  return [];
}

export function customerNeedSummary(c: any): string {
  const regions = parseList(c.preferred_regions);
  const base = `${REQUEST_TYPE[c.request_type] || c.request_type || ''} ${c.property_type || ''}`.trim();
  const where = regions.length ? ` در ${regions.join('، ')}` : '';
  return base + where;
}

export function customerBudgetSummary(c: any): string {
  if (c.request_type === 'rent') {
    return `ودیعه ${formatToman(c.deposit_budget_irr, true)} / اجاره ${formatToman(c.rent_budget_irr, true)}`;
  }
  const max = c.budget_max_irr;
  const min = c.budget_min_irr;
  if (!max && !min) return 'بودجه ثبت نشده';
  if (min && max) return `${formatToman(min, true)} تا ${formatToman(max, true)}`;
  return formatToman(max || min, true);
}

export function propertyPriceSummary(p: any): string {
  if (p.deal_type === 'rent') {
    return `ودیعه ${formatToman(p.deposit_irr, true)} · اجاره ${formatToman(p.monthly_rent_irr, true)}`;
  }
  return formatToman(p.price_irr, true);
}

export function classNames(...items: Array<string | false | null | undefined>): string {
  return items.filter(Boolean).join(' ');
}

export function initials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/);
  if (!parts[0]) return '؟';
  return parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : parts[0].slice(0, 2);
}
