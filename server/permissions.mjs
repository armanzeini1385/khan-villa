export const ROLE_META = {
  system_admin: { label: 'مدیر سامانه', short: 'مدیر سامانه', color: '#6B7C8C' },
  executive_manager: { label: 'مدیر مجموعه', short: 'مدیر مجموعه', color: '#2D8C98' },
  sales_manager: { label: 'مدیر فروش', short: 'مدیر فروش', color: '#527B45' },
  finance_manager: { label: 'مدیر مالی', short: 'مدیر مالی', color: '#7B6AA8' },
  contract_manager: { label: 'مسئول قراردادها', short: 'مسئول قرارداد', color: '#A06A42' },
  accountant: { label: 'حسابدار', short: 'حسابدار', color: '#8A7B45' },
  supervisor: { label: 'سرپرست تیم', short: 'سرپرست', color: '#4C6B8A' },
  advisor: { label: 'مشاور املاک', short: 'مشاور', color: '#5D7686' },
};

const P = {
  system_admin: ['dashboard.view', 'settings.manage', 'staff.view', 'staff.manage', 'audit.view', 'outbox.view'],
  executive_manager: [
    'dashboard.view', 'customers.view_all', 'customers.manage', 'properties.view', 'properties.manage_all', 'properties.approve',
    'pipeline.view', 'pipeline.manage', 'visits.view_all', 'visits.manage', 'tasks.view_all', 'tasks.manage',
    'staff.view', 'reports.view_all', 'contracts.view', 'finance.view', 'outbox.view', 'assistant.use', 'audit.view',
  ],
  sales_manager: [
    'dashboard.view', 'customers.view_all', 'customers.manage', 'properties.view', 'properties.manage_all', 'properties.approve',
    'pipeline.view', 'pipeline.manage', 'visits.view_all', 'visits.manage', 'tasks.view_all', 'tasks.manage',
    'staff.view', 'reports.view_all', 'outbox.view', 'assistant.use',
  ],
  finance_manager: [
    'dashboard.view', 'finance.view', 'finance.manage', 'contracts.view', 'contracts.manage', 'commissions.pay',
    'reports.finance', 'outbox.view', 'assistant.use', 'staff.view', 'audit.view',
  ],
  contract_manager: [
    'dashboard.view', 'contracts.view', 'contracts.manage', 'finance.view', 'reports.finance',
    'outbox.view', 'assistant.use', 'staff.view',
  ],
  accountant: [
    'dashboard.view', 'finance.view', 'finance.manage', 'contracts.view', 'commissions.pay',
    'outbox.view', 'assistant.use', 'staff.view',
  ],
  supervisor: [
    'dashboard.view', 'customers.view_team', 'customers.manage', 'properties.view', 'properties.manage_own',
    'pipeline.view', 'pipeline.manage', 'visits.view_team', 'visits.manage', 'tasks.view_team', 'tasks.manage',
    'staff.view', 'reports.view_team', 'assistant.use',
  ],
  advisor: [
    'dashboard.view', 'customers.view_own', 'customers.manage', 'properties.view', 'properties.manage_own',
    'pipeline.view', 'pipeline.manage', 'visits.view_own', 'visits.manage', 'tasks.view_own', 'tasks.manage',
    'assistant.use',
  ],
};

export function permsFor(role) {
  return P[role] || [];
}

export function hasPerm(user, perm) {
  return Boolean(user && (P[user.role] || []).includes(perm));
}

export function canUseSalesWorkspace(user) {
  return hasPerm(user, 'customers.view_all') || hasPerm(user, 'customers.view_team') || hasPerm(user, 'customers.view_own');
}

export function customerScope(user, alias = 'c') {
  if (hasPerm(user, 'customers.view_all')) return { sql: '1=1', params: [] };
  if (hasPerm(user, 'customers.view_team')) {
    return { sql: `(${alias}.owner_staff_id = ? OR ${alias}.owner_staff_id IN (SELECT id FROM staff WHERE supervisor_id = ?))`, params: [user.id, user.id] };
  }
  if (hasPerm(user, 'customers.view_own')) return { sql: `${alias}.owner_staff_id = ?`, params: [user.id] };
  return null;
}

export function ownerScope(user, column, viewAllPerm, viewTeamPerm) {
  if (hasPerm(user, viewAllPerm)) return { sql: '1=1', params: [] };
  if (hasPerm(user, viewTeamPerm)) {
    return { sql: `(${column} = ? OR ${column} IN (SELECT id FROM staff WHERE supervisor_id = ?))`, params: [user.id, user.id] };
  }
  return { sql: `${column} = ?`, params: [user.id] };
}

export function visitsScope(user, alias = 'v') {
  return ownerScope(user, `${alias}.staff_id`, 'visits.view_all', 'visits.view_team');
}

export function tasksScope(user, alias = 't') {
  return ownerScope(user, `${alias}.assignee_id`, 'tasks.view_all', 'tasks.view_team');
}

export function staffScopeIds(user) {
  if (hasPerm(user, 'tasks.view_all')) return null;
  if (hasPerm(user, 'tasks.view_team')) return { self: user.id, supervisor: true };
  return { self: user.id, supervisor: false };
}

export function canViewCustomer(user, customer, db) {
  if (!customer) return false;
  if (hasPerm(user, 'customers.view_all')) return true;
  if (customer.owner_staff_id === user.id) return true;
  if (hasPerm(user, 'customers.view_team') && db) {
    const owner = db.prepare('SELECT supervisor_id FROM staff WHERE id = ?').get(customer.owner_staff_id);
    return owner?.supervisor_id === user.id;
  }
  return false;
}

export function canManageCustomer(user, customer, db) {
  if (!hasPerm(user, 'customers.manage')) return false;
  if (hasPerm(user, 'customers.view_all')) return true;
  if (!customer) return true;
  if (customer.owner_staff_id === user.id) return true;
  if (hasPerm(user, 'customers.view_team')) {
    const owner = db.prepare('SELECT supervisor_id FROM staff WHERE id = ?').get(customer.owner_staff_id);
    return owner?.supervisor_id === user.id;
  }
  return false;
}

export function canManageProperty(user, property) {
  if (hasPerm(user, 'properties.manage_all')) return true;
  if (!hasPerm(user, 'properties.manage_own')) return false;
  return property?.assigned_staff_id === user.id;
}

export function assignableStaff(user, db, targetId) {
  if (!targetId) return false;
  const target = db.prepare('SELECT id, role, unit_id, supervisor_id, is_active FROM staff WHERE id = ?').get(targetId);
  if (!target || !target.is_active) return false;
  if (target.id === user.id) return true;
  if (user.role === 'sales_manager' || user.role === 'executive_manager') return ['advisor', 'supervisor'].includes(target.role);
  if (user.role === 'supervisor') return target.supervisor_id === user.id;
  return false;
}

export function menuFor(user) {
  const items = [];
  const add = (key, label) => items.push({ key, label });
  add('dashboard', 'داشبورد');
  if (canUseSalesWorkspace(user)) {
    add('customers', 'مشتریان و سرنخ‌ها');
    add('properties', 'فایل‌های ملکی');
    add('pipeline', 'تطبیق و قیف فروش');
    add('visits', 'جلسات و بازدیدها');
    add('tasks', 'وظایف و پیگیری‌ها');
  }
  if (hasPerm(user, 'staff.view')) add('staff', 'کارکنان و ساختار');
  if (hasPerm(user, 'contracts.view') || hasPerm(user, 'finance.view')) add('finance', 'مالی و قراردادها');
  if (hasPerm(user, 'reports.view_all') || hasPerm(user, 'reports.view_team') || hasPerm(user, 'reports.finance') || hasPerm(user, 'customers.view_own')) add('reports', 'گزارش‌ها');
  if (hasPerm(user, 'assistant.use') || hasPerm(user, 'outbox.view')) add('assistant', 'دستیار و خودکارسازی');
  if (hasPerm(user, 'settings.manage') || hasPerm(user, 'audit.view')) add('settings', 'تنظیمات محیط نمایشی');
  return items;
}
