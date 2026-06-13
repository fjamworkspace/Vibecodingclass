// utils.js — shared helpers for all authenticated pages

/* ── Constants ── */
const CATEGORIES = {
  food:      'خوراک',
  transport: 'حمل‌ونقل',
  fun:       'تفریح',
  other:     'سایر',
};

const CATEGORY_ICONS = {
  food:      'fas fa-utensils',
  transport: 'fas fa-car',
  fun:       'fas fa-gamepad',
  other:     'fas fa-tag',
};

const CATEGORY_COLORS = {
  food:      { bg: '#FEF3C7', color: '#D97706' },
  transport: { bg: '#DBEAFE', color: '#2563EB' },
  fun:       { bg: '#FCE7F3', color: '#DB2777' },
  other:     { bg: '#F3F4F6', color: '#6B7280' },
};

const GOAL_TYPES = {
  house:      'خانه',
  wedding:    'ازدواج',
  retirement: 'بازنشستگی',
  kids:       'فرزند',
  other:      'سایر',
};

const GOAL_ICONS = {
  house:      'fas fa-home',
  wedding:    'fas fa-heart',
  retirement: 'fas fa-umbrella-beach',
  kids:       'fas fa-child',
  other:      'fas fa-star',
};

const MONTHS_FA = [
  'ژانویه','فوریه','مارس','آوریل','مه','ژوئن',
  'ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر',
];

/* ── Formatting ── */
function formatCurrency(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '---';
  return Number(amount).toLocaleString('fa-IR') + ' تومان';
}

function formatDate(dateStr) {
  if (!dateStr) return '---';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '---';
  return `${d.getDate()} ${MONTHS_FA[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDateShort(dateStr) {
  if (!dateStr) return '---';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '---';
  return `${d.getDate()} ${MONTHS_FA[d.getMonth()]}`;
}

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/* ── Auth guards ── */
function checkAuth() {
  if (!getToken()) {
    window.location.href = '/';
    return false;
  }
  return true;
}

function logout() {
  clearAuth();
  window.location.href = '/';
}

/* ── UI helpers ── */
function loadUserInfo() {
  const user = getUser();
  const nameEl  = document.getElementById('userName');
  const emailEl = document.getElementById('userEmail');
  if (nameEl)  nameEl.textContent  = user?.name  || 'کاربر';
  if (emailEl) emailEl.textContent = user?.email || '';
}

function setActivePage(page) {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
}

function setCurrentDate() {
  const el = document.getElementById('currentDate');
  if (el) el.textContent = formatDate(new Date().toISOString());
}

/* ── Toast ── */
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = {
    success: 'fas fa-check-circle',
    error:   'fas fa-times-circle',
    warning: 'fas fa-exclamation-triangle',
    info:    'fas fa-info-circle',
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="toast-icon ${icons[type] || icons.info}"></i>
    <span class="toast-message">${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-20px)';
    setTimeout(() => toast.remove(), 320);
  }, 3500);
}

/* ── Modal ── */
function openModal(title, bodyHTML, onSave = null, saveText = 'ذخیره') {
  const overlay = document.getElementById('modalOverlay');
  overlay.querySelector('.modal-title').textContent = title;
  overlay.querySelector('.modal-body').innerHTML = bodyHTML;

  const footer = overlay.querySelector('.modal-footer');
  footer.innerHTML = '';

  if (onSave) {
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-primary';
    saveBtn.id = 'modalSaveBtn';
    saveBtn.innerHTML = `<i class="fas fa-save"></i> ${saveText}`;
    saveBtn.onclick = onSave;
    footer.appendChild(saveBtn);
  }

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn btn-ghost';
  cancelBtn.innerHTML = '<i class="fas fa-times"></i> انصراف';
  cancelBtn.onclick = closeModal;
  footer.appendChild(cancelBtn);

  overlay.classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

/* ── Confirm delete ── */
function confirmDelete(message, onConfirm) {
  const overlay = document.getElementById('confirmOverlay');
  overlay.querySelector('.confirm-message').textContent = message;
  overlay.classList.add('open');

  document.getElementById('confirmBtn').onclick = () => {
    overlay.classList.remove('open');
    onConfirm();
  };
  document.getElementById('cancelConfirmBtn').onclick = () => {
    overlay.classList.remove('open');
  };
}

/* ── Mobile sidebar ── */
function setupMobileMenu() {
  const btn     = document.getElementById('mobileMenuBtn');
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (!btn || !sidebar) return;

  btn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    if (overlay) overlay.classList.toggle('open');
  });

  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('open');
    });
  }
}

/* ── Common page init ── */
function initPage(pageName, pageTitle) {
  if (!checkAuth()) return false;
  loadUserInfo();
  setActivePage(pageName);
  setCurrentDate();
  setupMobileMenu();

  const titleEl = document.querySelector('.page-title');
  if (titleEl && pageTitle) titleEl.textContent = pageTitle;

  // close modal on overlay click
  const overlay = document.getElementById('modalOverlay');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  return true;
}

/* ── Category / goal badge HTML ── */
function categoryBadge(cat) {
  const c = CATEGORY_COLORS[cat] || CATEGORY_COLORS.other;
  const icon = CATEGORY_ICONS[cat] || CATEGORY_ICONS.other;
  const label = CATEGORIES[cat] || cat;
  return `<span class="badge" style="background:${c.bg};color:${c.color}">
    <i class="${icon}"></i> ${label}</span>`;
}

function typeBadge(type) {
  if (type === 'income') return '<span class="badge badge-success"><i class="fas fa-arrow-up"></i> درآمد</span>';
  return '<span class="badge badge-danger"><i class="fas fa-arrow-down"></i> هزینه</span>';
}

/* ── Category select options HTML ── */
function categoryOptions(selected = '') {
  return Object.entries(CATEGORIES).map(([v, l]) =>
    `<option value="${v}" ${selected === v ? 'selected' : ''}>${l}</option>`
  ).join('');
}

function goalTypeOptions(selected = '') {
  return Object.entries(GOAL_TYPES).map(([v, l]) =>
    `<option value="${v}" ${selected === v ? 'selected' : ''}>${l}</option>`
  ).join('');
}
