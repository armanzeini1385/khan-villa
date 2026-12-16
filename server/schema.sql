PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'sales'
);

CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  unit_id INTEGER REFERENCES units(id),
  supervisor_id INTEGER REFERENCES staff(id),
  phone TEXT,
  email TEXT,
  hire_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  employment_status TEXT NOT NULL DEFAULT 'active',
  is_demo INTEGER NOT NULL DEFAULT 1,
  demo_tag TEXT NOT NULL DEFAULT 'DEMO',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  company TEXT,
  customer_type TEXT NOT NULL DEFAULT 'person',
  phone TEXT,
  national_id TEXT,
  request_type TEXT NOT NULL,
  property_type TEXT,
  budget_min_irr INTEGER,
  budget_max_irr INTEGER,
  deposit_budget_irr INTEGER,
  rent_budget_irr INTEGER,
  min_area INTEGER,
  max_area INTEGER,
  bedrooms INTEGER,
  preferred_regions TEXT NOT NULL DEFAULT '[]',
  features TEXT NOT NULL DEFAULT '[]',
  stage TEXT NOT NULL DEFAULT 'new',
  status TEXT NOT NULL DEFAULT 'active',
  owner_staff_id INTEGER NOT NULL REFERENCES staff(id),
  source TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  last_contact_at TEXT,
  next_followup_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  demo_tag TEXT NOT NULL DEFAULT 'DEMO',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stage_history (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  from_stage TEXT,
  to_stage TEXT NOT NULL,
  changed_by INTEGER REFERENCES staff(id),
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT,
  property_type TEXT NOT NULL,
  deal_type TEXT NOT NULL,
  region TEXT NOT NULL,
  address TEXT,
  area INTEGER,
  bedrooms INTEGER,
  bathrooms INTEGER,
  floor INTEGER,
  total_floors INTEGER,
  build_year INTEGER,
  price_irr INTEGER,
  deposit_irr INTEGER,
  monthly_rent_irr INTEGER,
  features TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending_approval',
  assigned_staff_id INTEGER REFERENCES staff(id),
  reviewer_id INTEGER REFERENCES staff(id),
  valid_until TEXT,
  description TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  demo_tag TEXT NOT NULL DEFAULT 'DEMO',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  staff_id INTEGER REFERENCES staff(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  happened_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1,
  demo_tag TEXT NOT NULL DEFAULT 'DEMO'
);

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  property_id INTEGER NOT NULL REFERENCES properties(id),
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  result TEXT,
  notes TEXT,
  created_by INTEGER REFERENCES staff(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  assignee_id INTEGER NOT NULL REFERENCES staff(id),
  created_by INTEGER REFERENCES staff(id),
  due_at TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'open',
  category TEXT NOT NULL DEFAULT 'followup',
  completed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  property_id INTEGER REFERENCES properties(id),
  owner_staff_id INTEGER NOT NULL REFERENCES staff(id),
  stage TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  value_irr INTEGER,
  loss_reason TEXT,
  opened_at TEXT NOT NULL,
  expected_close_at TEXT,
  closed_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contracts (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  deal_id INTEGER REFERENCES deals(id),
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  property_id INTEGER NOT NULL REFERENCES properties(id),
  contract_type TEXT NOT NULL,
  total_amount_irr INTEGER NOT NULL DEFAULT 0,
  deposit_irr INTEGER NOT NULL DEFAULT 0,
  monthly_rent_irr INTEGER NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'pending_approval',
  commission_sale_bps INTEGER NOT NULL DEFAULT 50,
  commission_rent_bps INTEGER NOT NULL DEFAULT 5000,
  commission_split TEXT NOT NULL DEFAULT '{"advisor":60,"supervisor":25,"contract_manager":15}',
  created_by INTEGER REFERENCES staff(id),
  approved_by INTEGER REFERENCES staff(id),
  approved_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commissions (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  contract_id INTEGER NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  role_type TEXT NOT NULL,
  basis_amount_irr INTEGER NOT NULL,
  rate_bps INTEGER NOT NULL,
  amount_irr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  paid_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  contract_id INTEGER REFERENCES contracts(id),
  kind TEXT NOT NULL,
  direction TEXT NOT NULL,
  amount_irr INTEGER NOT NULL,
  description TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted',
  reversal_of_id INTEGER REFERENCES ledger_entries(id),
  created_by INTEGER REFERENCES staff(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settlements (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  contract_id INTEGER NOT NULL REFERENCES contracts(id),
  staff_id INTEGER NOT NULL REFERENCES staff(id),
  amount_irr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  method TEXT NOT NULL DEFAULT 'شبیه‌سازی داخلی',
  reference_mock TEXT,
  paid_at TEXT,
  created_by INTEGER REFERENCES staff(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY,
  channel TEXT NOT NULL,
  recipient TEXT,
  template TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'simulated',
  related_type TEXT,
  related_id INTEGER,
  dedupe_key TEXT UNIQUE,
  created_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  staff_id INTEGER REFERENCES staff(id),
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id INTEGER,
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS matching_rules (
  id INTEGER PRIMARY KEY,
  version TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  weights TEXT NOT NULL,
  budget_lower_pct REAL NOT NULL DEFAULT 10,
  budget_upper_pct REAL NOT NULL DEFAULT 10,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pipeline_stages (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'open',
  active INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_customers_owner ON customers(owner_staff_id);
CREATE INDEX IF NOT EXISTS idx_customers_stage ON customers(stage);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);
CREATE INDEX IF NOT EXISTS idx_activities_customer ON activities(customer_id);
CREATE INDEX IF NOT EXISTS idx_visits_staff_start ON visits(staff_id, start_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id, status);
CREATE INDEX IF NOT EXISTS idx_deals_customer ON deals(customer_id);
CREATE INDEX IF NOT EXISTS idx_commissions_contract ON commissions(contract_id);
CREATE INDEX IF NOT EXISTS idx_ledger_contract ON ledger_entries(contract_id);
