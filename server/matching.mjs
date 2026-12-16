export const DEFAULT_WEIGHTS = {
  deal: 25,
  region: 20,
  budget: 30,
  type: 15,
  bedrooms: 5,
  area: 10,
  features: 10,
};

export function normalizeFa(value) {
  return String(value ?? '')
    .toLocaleLowerCase('fa-IR')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[\u200c\u200f\u200e\s\-_/،,]+/g, ' ')
    .trim();
}

function toArray(value) {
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

function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function pushReason(list, text) {
  if (!list.includes(text)) list.push(text);
}

export function matchPropertyToCustomer(customer, property, options = {}) {
  const weights = { ...DEFAULT_WEIGHTS, ...(options.weights || {}) };
  const lowerPct = options.budget_lower_pct ?? 10;
  const upperPct = options.budget_upper_pct ?? 10;

  const reasons = [];
  const misses = [];
  const breakdown = [];
  let score = 0;
  let maxScore = 0;
  let known = 0;

  const add = (key, ratio, reason, miss) => {
    const weight = Number(weights[key]) || 0;
    if (!weight) return;
    known += 1;
    maxScore += weight;
    const safe = Math.max(0, Math.min(1, ratio));
    const gained = weight * safe;
    score += gained;
    breakdown.push({ key, weight, ratio: Math.round(safe * 100), gained: Math.round(gained * 10) / 10 });
    if (reason) pushReason(reasons, reason);
    if (miss && safe < 1) pushReason(misses, miss);
  };

  // نوع معامله
  const wantsRent = customer.request_type === 'rent';
  const isRent = property.deal_type === 'rent';
  if (customer.request_type) {
    add(
      'deal',
      wantsRent === isRent ? 1 : 0,
      wantsRent === isRent ? 'نوع معامله با درخواست مشتری هم‌خوان است' : null,
      wantsRent === isRent ? null : 'نوع معامله با درخواست مشتری متفاوت است',
    );
  }

  // منطقه
  const regions = toArray(customer.preferred_regions).map(normalizeFa).filter(Boolean);
  const pRegion = normalizeFa(property.region);
  if (regions.length) {
    const hit = regions.find((r) => r && pRegion && (r.includes(pRegion) || pRegion.includes(r)));
    add(
      'region',
      hit ? 1 : 0,
      hit ? `منطقهٔ ${property.region} با ترجیح مشتری هم‌خوان است` : null,
      hit ? null : `منطقهٔ ${property.region || 'فایل'} در ترجیح مشتری نیست`,
    );
  }

  // بودجه
  if (!wantsRent) {
    const min = num(customer.budget_min_irr);
    const max = num(customer.budget_max_irr) ?? min;
    const lower = min ?? max;
    const price = num(property.price_irr);
    if (max !== null) {
      if (price === null) {
        add('budget', 0, null, 'قیمت فایل ثبت نشده است');
      } else if (price >= (lower ?? 0) && price <= max) {
        add('budget', 1, 'قیمت در محدودهٔ بودجهٔ خریدار است');
      } else if (lower !== null && price >= lower * (1 - lowerPct / 100) && price < lower) {
        add('budget', 0.9, `قیمت تا ${lowerPct}٪ کمتر از کف بودجه است`);
      } else if (price > max && price <= max * (1 + upperPct / 100)) {
        add(
          'budget',
          0.7,
          `قیمت تا ${upperPct}٪ بالاتر از سقف بودجه است`,
          'برای تطبیق کامل، قیمت باید تا سقف بودجه کاهش یابد یا با مشتری مذاکره شود',
        );
      } else if (price < (lower ?? 0) * (1 - lowerPct / 100)) {
        add('budget', 0, null, `قیمت بیش از ${lowerPct}٪ کمتر از کف بودجه است`);
      } else {
        add('budget', 0, null, `قیمت بیش از ${upperPct}٪ بالاتر از بودجه است`);
      }
    }
  } else {
    const depositBudget = num(customer.deposit_budget_irr);
    const rentBudget = num(customer.rent_budget_irr);
    const deposit = num(property.deposit_irr);
    const rent = num(property.monthly_rent_irr);
    const halfWeight = (Number(weights.budget) || 0) / 2;
    const checkRentPart = (label, budget, actual, missingText) => {
      if (budget === null) return;
      known += 1;
      maxScore += halfWeight;
      if (actual === null) {
        misses.push(missingText);
        breakdown.push({ key: 'budget', label, weight: halfWeight, ratio: 0, gained: 0 });
      } else if (actual <= budget) {
        score += halfWeight;
        reasons.push(`${label} در محدودهٔ بودجهٔ مشتری است`);
        breakdown.push({ key: 'budget', label, weight: halfWeight, ratio: 100, gained: halfWeight });
      } else if (actual <= budget * (1 + upperPct / 100)) {
        score += halfWeight * 0.7;
        reasons.push(`${label} تا ${upperPct}٪ بالاتر از بودجه است`);
        misses.push(`${label} کمی بالاتر از بودجه است و نیاز به مذاکره دارد`);
        breakdown.push({ key: 'budget', label, weight: halfWeight, ratio: 70, gained: Math.round(halfWeight * 7) / 10 });
      } else {
        misses.push(`${label} بیش از ${upperPct}٪ بالاتر از بودجه است`);
        breakdown.push({ key: 'budget', label, weight: halfWeight, ratio: 0, gained: 0 });
      }
    };
    checkRentPart('ودیعه', depositBudget, deposit, 'ودیعهٔ فایل ثبت نشده است');
    checkRentPart('اجارهٔ ماهانه', rentBudget, rent, 'اجارهٔ ماهانهٔ فایل ثبت نشده است');
  }

  // نوع ملک
  const wantedType = normalizeFa(customer.property_type);
  const pType = normalizeFa(property.property_type);
  if (wantedType) {
    const ok = pType && (pType.includes(wantedType) || wantedType.includes(pType));
    add('type', ok ? 1 : 0, ok ? 'نوع ملک با ترجیح مشتری هم‌خوان است' : null, ok ? null : 'نوع ملک با ترجیح مشتری تفاوت دارد');
  }

  // اتاق خواب
  const beds = num(customer.bedrooms);
  if (beds !== null && beds > 0) {
    const actual = num(property.bedrooms);
    const ok = actual !== null && actual >= beds;
    add('bedrooms', ok ? 1 : 0, ok ? 'تعداد اتاق موردنیاز تأمین می‌شود' : null, ok ? null : 'تعداد اتاق کمتر از نیاز مشتری است');
  }

  // متراژ
  const minArea = num(customer.min_area);
  const maxArea = num(customer.max_area);
  const area = num(property.area);
  if (minArea !== null || maxArea !== null) {
    const ok = area !== null && (minArea === null || area >= minArea) && (maxArea === null || area <= maxArea);
    add('area', ok ? 1 : 0, ok ? 'متراژ در محدودهٔ درخواستی است' : null, ok ? null : 'متراژ با محدودهٔ درخواستی تطبیق ندارد');
  }

  // امکانات
  const features = toArray(customer.features).map(normalizeFa).filter(Boolean);
  if (features.length) {
    const pFeatures = toArray(property.features).map(normalizeFa);
    const matched = features.filter((f) => pFeatures.some((pf) => pf.includes(f) || f.includes(pf)));
    const ratio = matched.length / features.length;
    if (matched.length) reasons.push(`امکانات هم‌خوان: ${matched.join('، ')}`);
    const missing = features.filter((f) => !matched.includes(f));
    if (missing.length) misses.push(`امکانات ثبت‌نشده یا نامنطبق: ${missing.join('، ')}`);
    add('features', ratio, null, null);
  }

  const scorePercent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  return {
    property,
    score: scorePercent,
    rawScore: Math.round(score * 10) / 10,
    maxScore: Math.round(maxScore * 10) / 10,
    known,
    reasons,
    misses,
    breakdown,
  };
}

export function rankPropertiesForCustomer(customer, properties, rules = {}) {
  return properties
    .map((property) => matchPropertyToCustomer(customer, property, rules))
    .sort((a, b) => b.score - a.score || (b.rawScore || 0) - (a.rawScore || 0));
}
