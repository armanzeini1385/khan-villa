import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasPerm, customerScope, visitsScope, tasksScope, canManageCustomer, canViewCustomer, canManageProperty,
  assignableStaff, menuFor, canUseSalesWorkspace,
} from '../server/permissions.mjs';

const fakeDb = {
  prepare(sql) {
    return {
      get(id) {
        if (sql.includes('supervisor_id FROM staff') && id === 101) return { supervisor_id: 50 };
        if (sql.includes('supervisor_id FROM staff') && id === 102) return { supervisor_id: 51 };
        if (sql.includes('FROM staff WHERE id')) {
          if (id === 201) return { id: 201, role: 'advisor', unit_id: 1, supervisor_id: 50, is_active: 1 };
          if (id === 202) return { id: 202, role: 'advisor', unit_id: 1, supervisor_id: 51, is_active: 1 };
          if (id === 50) return { id: 50, role: 'supervisor', unit_id: 1, supervisor_id: null, is_active: 1 };
          if (id === 203) return { id: 203, role: 'advisor', unit_id: 2, supervisor_id: 51, is_active: 0 };
          if (id === 1) return { id: 1, role: 'executive_manager', unit_id: 4, supervisor_id: null, is_active: 1 };
        }
        return undefined;
      },
    };
  },
};

const advisorA = { id: 201, role: 'advisor' };
const advisorB = { id: 202, role: 'advisor' };
const supervisor = { id: 50, role: 'supervisor' };
const salesManager = { id: 10, role: 'sales_manager' };
const exec = { id: 1, role: 'executive_manager' };
const finance = { id: 4, role: 'finance_manager' };
const admin = { id: 2, role: 'system_admin' };

test('مشاور فقط داده‌های خودش را می‌بیند', () => {
  const scope = customerScope(advisorA);
  assert.deepEqual(scope, { sql: 'c.owner_staff_id = ?', params: [201] });
  assert.equal(canUseSalesWorkspace(advisorA), true);
  assert.equal(canViewCustomer(advisorA, { owner_staff_id: 201 }), true);
  assert.equal(canViewCustomer(advisorA, { owner_staff_id: 202 }, fakeDb), false);
});

test('سرپرست داده‌های خودش و اعضای تیمش را می‌بیند نه تیم دیگر', () => {
  const scope = customerScope(supervisor);
  assert.equal(scope.params.length, 2);
  assert.equal(canViewCustomer(supervisor, { owner_staff_id: 50 }), true);
  assert.equal(canViewCustomer(supervisor, { owner_staff_id: 101 }, fakeDb), true);
  assert.equal(canViewCustomer(supervisor, { owner_staff_id: 102 }, fakeDb), false);
  assert.equal(canViewCustomer(supervisor, { owner_staff_id: 102 }), false);
  assert.equal(canManageCustomer(supervisor, { owner_staff_id: 101 }, fakeDb), true);
  assert.equal(canManageCustomer(supervisor, { owner_staff_id: 102 }, fakeDb), false);
});

test('نقش‌های فروش و مدیریت به همهٔ مشتریان دسترسی دارند', () => {
  for (const user of [salesManager, exec]) {
    assert.deepEqual(customerScope(user), { sql: '1=1', params: [] });
    assert.equal(canViewCustomer(user, { owner_staff_id: 999 }), true);
    assert.equal(canManageCustomer(user, { owner_staff_id: 999 }, fakeDb), true);
  }
});

test('نقش مالی و مدیر سامانه به دادهٔ فروش دسترسی ندارند', () => {
  assert.equal(customerScope(finance), null);
  assert.equal(customerScope(admin), null);
  assert.equal(canUseSalesWorkspace(finance), false);
  assert.equal(canUseSalesWorkspace(admin), false);
  assert.equal(hasPerm(finance, 'finance.view'), true);
  assert.equal(hasPerm(admin, 'settings.manage'), true);
  assert.equal(hasPerm(admin, 'dashboard.view'), true);
  assert.equal(hasPerm(advisorA, 'finance.view'), false);
  assert.equal(hasPerm(advisorA, 'commissions.pay'), false);
  assert.equal(hasPerm(salesManager, 'finance.view'), false);
  assert.equal(hasPerm(salesManager, 'commissions.pay'), false);
});

test('محدودهٔ بازدید و وظایف بر اساس نقش است', () => {
  assert.deepEqual(visitsScope(advisorA), { sql: 'v.staff_id = ?', params: [201] });
  assert.equal(tasksScope(advisorA, 't').sql, 't.assignee_id = ?');
  assert.equal(tasksScope(salesManager, 't').sql, '1=1');
  assert.ok(visitsScope(supervisor).sql.includes('supervisor_id = ?'));
  assert.equal(visitsScope(supervisor).params[0], 50);
});

test('تخصیص کارمند فقط در محدودهٔ مجاز نقش انجام می‌شود', () => {
  assert.equal(assignableStaff(advisorA, fakeDb, 202), false);
  assert.equal(assignableStaff(advisorA, fakeDb, 201), true);
  assert.equal(assignableStaff(supervisor, fakeDb, 201), true);
  assert.equal(assignableStaff(supervisor, fakeDb, 202), false);
  assert.equal(assignableStaff(salesManager, fakeDb, 202), true);
  assert.equal(assignableStaff(salesManager, fakeDb, 50), true);
  assert.equal(assignableStaff(salesManager, fakeDb, 203), false, 'کارمند غیرفعال قابل تخصیص نیست');
  assert.equal(assignableStaff(exec, fakeDb, 201), true);
  assert.equal(assignableStaff(finance, fakeDb, 201), false);
  assert.equal(assignableStaff(advisorA, fakeDb, 1), false);
});

test('ویرایش فایل: مشاور فقط فایل خودش، مدیران همه', () => {
  assert.equal(canManageProperty(advisorA, { assigned_staff_id: 201 }), true);
  assert.equal(canManageProperty(advisorA, { assigned_staff_id: 202 }), false);
  assert.equal(canManageProperty(supervisor, { assigned_staff_id: 202 }), false);
  assert.equal(canManageProperty(salesManager, { assigned_staff_id: 202 }), true);
  assert.equal(canManageProperty(finance, { assigned_staff_id: 201 }), false);
});

test('منوی هر نقش با مجوزهایش هم‌خوان است', () => {
  const advisorMenu = menuFor(advisorA).map((m) => m.key);
  assert.ok(advisorMenu.includes('customers'));
  assert.ok(!advisorMenu.includes('finance'));
  assert.ok(!advisorMenu.includes('staff'));
  assert.ok(!advisorMenu.includes('settings'));
  const financeMenu = menuFor(finance).map((m) => m.key);
  assert.ok(financeMenu.includes('finance'));
  assert.ok(!financeMenu.includes('customers'));
  assert.ok(!financeMenu.includes('pipeline'));
  const adminMenu = menuFor(admin).map((m) => m.key);
  assert.ok(adminMenu.includes('settings'));
  assert.ok(adminMenu.includes('staff'));
  assert.ok(!adminMenu.includes('customers'));
});
