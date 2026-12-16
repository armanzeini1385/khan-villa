import test from 'node:test';
import assert from 'node:assert/strict';
import { matchPropertyToCustomer, rankPropertiesForCustomer, DEFAULT_WEIGHTS, normalizeFa } from '../server/matching.mjs';

function customer(overrides = {}) {
  return {
    request_type: 'buy',
    preferred_regions: JSON.stringify(['نخلستان']),
    budget_min_irr: 10_000_000_000,
    budget_max_irr: 15_000_000_000,
    property_type: 'آپارتمان',
    bedrooms: 2,
    min_area: 100,
    max_area: 160,
    features: JSON.stringify(['پارکینگ', 'آسانسور']),
    ...overrides,
  };
}

function property(overrides = {}) {
  return {
    deal_type: 'sale',
    region: 'نخلستان',
    price_irr: 12_000_000_000,
    property_type: 'آپارتمان',
    bedrooms: 3,
    area: 130,
    features: JSON.stringify(['پارکینگ', 'آسانسور', 'انباری']),
    ...overrides,
  };
}

test('تطبیق کامل خرید تمام معیارها امتیاز ۱۰۰ می‌دهد', () => {
  const result = matchPropertyToCustomer(customer(), property());
  assert.equal(result.score, 100);
  assert.equal(result.maxScore, 115);
  assert.equal(result.misses.length, 0);
  assert.ok(result.reasons.some((r) => r.includes('بودجهٔ خریدار')));
  assert.ok(result.breakdown.some((b) => b.key === 'budget' && b.ratio === 100));
});

test('نرمال‌سازی فارسی ی/ک و نیم‌فاصله', () => {
  assert.equal(normalizeFa('ساحل جنوبي'), normalizeFa('ساحل جنوبی'));
  assert.equal(normalizeFa('دفتركار'), normalizeFa('دفترکار'));
  assert.equal(normalizeFa('ساحل\u200cجنوبی'), normalizeFa('ساحل جنوبی'));
});

test('قیمت تا ۱۰٪ بالاتر از سقف بودجه امتیاز ۰٫۷ و نیاز به مذاکره دارد', () => {
  const max = 15_000_000_000;
  const edge = matchPropertyToCustomer(customer(), property({ price_irr: Math.round(max * 1.1) }));
  const budget = edge.breakdown.find((b) => b.key === 'budget');
  assert.equal(budget.ratio, 70);
  assert.ok(edge.misses.some((m) => m.includes('مذاکره')));
  const over = matchPropertyToCustomer(customer(), property({ price_irr: Math.round(max * 1.1) + 1 }));
  assert.equal(over.breakdown.find((b) => b.key === 'budget').ratio, 0);
  assert.ok(over.misses.some((m) => m.includes('بیش از')));
});

test('قیمت تا ۱۰٪ کمتر از کف بودجه امتیاز ۰٫۹ می‌گیرد', () => {
  const min = 10_000_000_000;
  const edge = matchPropertyToCustomer(customer(), property({ price_irr: Math.round(min * 0.9) }));
  assert.equal(edge.breakdown.find((b) => b.key === 'budget').ratio, 90);
  const below = matchPropertyToCustomer(customer(), property({ price_irr: Math.round(min * 0.9) - 1 }));
  assert.equal(below.breakdown.find((b) => b.key === 'budget').ratio, 0);
});

test('عدم تطابق نوع معامله امتیاز حیاتی را از دست می‌دهد', () => {
  const result = matchPropertyToCustomer(customer(), property({ deal_type: 'rent', price_irr: null }));
  assert.ok(result.misses.some((m) => m.includes('نوع معامله')));
  assert.equal(result.breakdown.find((b) => b.key === 'deal').ratio, 0);
});

test('بودجهٔ اجاره به دو بخش ودیعه و اجارهٔ ماهانه تقسیم می‌شود', () => {
  const c = customer({
    request_type: 'rent', budget_min_irr: null, budget_max_irr: null,
    deposit_budget_irr: 500_000_000, rent_budget_irr: 20_000_000,
  });
  const p = property({ deal_type: 'rent', price_irr: null, deposit_irr: 500_000_000, monthly_rent_irr: 20_000_000 });
  const exact = matchPropertyToCustomer(c, p);
  const budgetParts = exact.breakdown.filter((b) => b.key === 'budget');
  assert.equal(budgetParts.length, 2);
  assert.ok(budgetParts.every((b) => b.ratio === 100));

  const over = matchPropertyToCustomer(c, property({ deal_type: 'rent', price_irr: null, deposit_irr: 540_000_000, monthly_rent_irr: 20_000_000 }));
  const depositPart = over.breakdown.find((b) => b.key === 'budget' && b.label === 'ودیعه');
  assert.equal(depositPart.ratio, 70);
  assert.ok(over.misses.some((m) => m.includes('ودیعه')));

  const missing = matchPropertyToCustomer(c, property({ deal_type: 'rent', price_irr: null, deposit_irr: null, monthly_rent_irr: 20_000_000 }));
  assert.ok(missing.misses.some((m) => m.includes('ودیعهٔ فایل ثبت نشده')));
});

test('معیارهای نامشخص از مخرج امتیاز حذف می‌شوند', () => {
  const c = { request_type: 'buy', preferred_regions: '["نخلستان"]', budget_min_irr: 10_000_000_000, budget_max_irr: 15_000_000_000, features: '[]' };
  const result = matchPropertyToCustomer(c, property());
  assert.equal(result.maxScore, DEFAULT_WEIGHTS.deal + DEFAULT_WEIGHTS.region + DEFAULT_WEIGHTS.budget);
  assert.equal(result.score, 100);
});

test('رتبه‌بندی فایل‌ها بر اساس امتیاز نزولی است', () => {
  const c = customer();
  const list = [
    property({ title: 'ضعیف', region: 'بندر قدیم', price_irr: 40_000_000_000, bedrooms: 1, area: 60, features: '[]', property_type: 'مغازه' }),
    property({ title: 'کامل' }),
    property({ title: 'میانی', region: 'بندر قدیم' }),
  ];
  const ranked = rankPropertiesForCustomer(c, list);
  assert.equal(ranked[0].property.title, 'کامل');
  assert.ok(ranked[0].score >= ranked[1].score);
  assert.ok(ranked[1].score >= ranked[2].score);
  assert.equal(ranked[0].score, 100);
});
