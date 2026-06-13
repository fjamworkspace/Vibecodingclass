// api.js — HTTP helpers for all API calls

const API_BASE = '/api';

/* ── Token & user helpers ── */
function getToken()      { return localStorage.getItem('pfm_token'); }
function setToken(t)     { localStorage.setItem('pfm_token', t); }
function getUser()       {
  try { return JSON.parse(localStorage.getItem('pfm_user') || 'null'); } catch { return null; }
}
function setUser(u)      { localStorage.setItem('pfm_user', JSON.stringify(u)); }
function clearAuth()     { localStorage.removeItem('pfm_token'); localStorage.removeItem('pfm_user'); }

/* ── Core request ── */
async function apiRequest(method, endpoint, data = null, isFormData = false) {
  const token = getToken();
  const headers = {};

  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData && data) headers['Content-Type'] = 'application/json';

  const opts = { method, headers };
  if (data) opts.body = isFormData ? data : JSON.stringify(data);

  let result;
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, opts);
    result = await res.json();

    if (res.status === 401) {
      clearAuth();
      window.location.href = '/';
      return null;
    }
  } catch {
    return { success: false, message: 'خطا در ارتباط با سرور' };
  }
  return result;
}

/* ── API object ── */
const api = {
  // Auth
  login:    (d) => apiRequest('POST', '/auth/login', d),
  register: (d) => apiRequest('POST', '/auth/register', d),
  profile:  ()  => apiRequest('GET',  '/auth/profile'),

  // Transactions
  getTransactions(params = {}) {
    const p = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    );
    const qs = new URLSearchParams(p).toString();
    return apiRequest('GET', `/transactions${qs ? '?' + qs : ''}`);
  },
  getTransaction:    (id)           => apiRequest('GET',    `/transactions/${id}`),
  createTransaction: (d, fd = false) => apiRequest('POST',   '/transactions', d, fd),
  updateTransaction: (id, d, fd = false) => apiRequest('PUT', `/transactions/${id}`, d, fd),
  deleteTransaction: (id)           => apiRequest('DELETE', `/transactions/${id}`),

  // Budgets
  getBudgets(month = null) {
    return apiRequest('GET', `/budgets${month ? '?month=' + month : ''}`);
  },
  createBudget: (d)      => apiRequest('POST',   '/budgets', d),
  updateBudget: (id, d)  => apiRequest('PUT',    `/budgets/${id}`, d),
  deleteBudget: (id)     => apiRequest('DELETE', `/budgets/${id}`),

  // Goals
  getGoals:    ()             => apiRequest('GET',    '/goals'),
  createGoal:  (d)            => apiRequest('POST',   '/goals', d),
  updateGoal:  (id, d)        => apiRequest('PUT',    `/goals/${id}`, d),
  depositGoal: (id, amount)   => apiRequest('PATCH',  `/goals/${id}/deposit`, { amount }),
  deleteGoal:  (id)           => apiRequest('DELETE', `/goals/${id}`),

  // Calendar
  getEvents:    ()      => apiRequest('GET',    '/calendar/events'),
  createEvent:  (d)     => apiRequest('POST',   '/calendar/events', d),
  deleteEvent:  (id)    => apiRequest('DELETE', `/calendar/${id}`),
  syncCalendar: (url)   => apiRequest('GET',    `/calendar/sync?ical_url=${encodeURIComponent(url)}`),

  // Reports
  getDashboard:     ()      => apiRequest('GET', '/reports/dashboard'),
  getMonthlyReport: (month) => apiRequest('GET', `/reports/monthly${month ? '?month=' + month : ''}`),
  getBalance:       ()      => apiRequest('GET', '/reports/balance'),
  getCategoryReport:(month) => apiRequest('GET', `/reports/by-category${month ? '?month=' + month : ''}`),
};
