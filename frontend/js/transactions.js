// transactions.js

let currentPage = 1;
let totalPages  = 1;
let searchTimer = null;
let editingId   = null;

/* ── Amount input helpers ── */
function getRawAmount(str) {
  // Convert Persian/Arabic digits to Latin, then strip non-digits
  return String(str)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776)
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632)
    .replace(/[^0-9]/g, '');
}

function formatAmountInput(val) {
  const raw = getRawAmount(String(val));
  if (!raw) return '';
  return Number(raw).toLocaleString('en-US');
}

function setupAmountInput(inputId = 'txAmount') {
  const input = document.getElementById(inputId);
  if (!input) return;

  // Block any key that is not a digit, navigation, or clipboard shortcut
  input.addEventListener('keydown', (e) => {
    const nav = [
      'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Home', 'End',
    ];
    if (nav.includes(e.key)) return;
    if ((e.ctrlKey || e.metaKey) && 'acvxz'.includes(e.key.toLowerCase())) return;
    // Allow 0-9 and Persian digits
    if (/^[0-9۰-۹٠-٩]$/.test(e.key)) return;
    e.preventDefault();
  });

  // Reformat value after each input event (add thousand separators)
  input.addEventListener('input', () => {
    const raw = getRawAmount(input.value);
    if (!raw) { input.value = ''; return; }
    // Keep caret at end
    input.value = Number(raw).toLocaleString('en-US');
  });

  // Strip formatting when pasting, then reformat
  input.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text');
    const raw = getRawAmount(text);
    if (!raw) return;
    input.value = Number(raw).toLocaleString('en-US');
  });
}

function getFilters() {
  return {
    type:      document.getElementById('filterType')?.value     || '',
    category:  document.getElementById('filterCategory')?.value || '',
    from_date: document.getElementById('filterFrom')?.value     || '',
    to_date:   document.getElementById('filterTo')?.value       || '',
    search:    document.getElementById('filterSearch')?.value   || '',
    page:      currentPage,
    limit:     20,
  };
}

async function loadTransactions() {
  const tbody = document.getElementById('txBody');
  tbody.innerHTML = '<tr><td colspan="7"><div class="loading-spinner"><div class="spinner"></div></div></td></tr>';

  const result = await api.getTransactions(getFilters());

  if (!result?.success) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-times-circle"></i><p>خطا در بارگذاری</p></div></td></tr>';
    return;
  }

  const { transactions, pagination } = result.data;
  totalPages = pagination.total_pages || 1;

  if (transactions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-receipt"></i><p>تراکنشی یافت نشد</p></div></td></tr>';
    renderPagination();
    return;
  }

  tbody.innerHTML = transactions.map(t => `
    <tr>
      <td><strong>${t.title}</strong>${t.description ? `<br><small style="color:var(--text-muted)">${t.description}</small>` : ''}</td>
      <td>${typeBadge(t.type)}</td>
      <td>${categoryBadge(t.category)}</td>
      <td style="font-weight:700;color:${t.type === 'income' ? 'var(--color-success)' : 'var(--color-danger)'}">
        ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
      </td>
      <td>${formatDate(t.date)}</td>
      <td>
        ${t.receipt_url
          ? `<a href="${t.receipt_url}" target="_blank"><img src="${t.receipt_url}" class="receipt-thumb" alt="رسید"></a>`
          : '<span style="color:var(--text-muted);font-size:12px">ندارد</span>'}
      </td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-ghost btn-icon-only btn-sm" onclick="openEditModal(${t.id})" title="ویرایش">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon-only btn-sm" onclick="deleteTransaction(${t.id},'${t.title}')" title="حذف">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  renderPagination();
}

function renderPagination() {
  const container = document.getElementById('pagination');
  if (!container) return;
  if (totalPages <= 1) { container.innerHTML = ''; return; }

  let html = '';
  html += `<button class="pagination-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;
  for (let p = 1; p <= totalPages; p++) {
    html += `<button class="pagination-btn ${p === currentPage ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`;
  }
  html += `<button class="pagination-btn" onclick="goPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button>`;
  container.innerHTML = html;
}

function goPage(p) {
  if (p < 1 || p > totalPages) return;
  currentPage = p;
  loadTransactions();
}

function applyFilters() {
  currentPage = 1;
  loadTransactions();
}

function debounceSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyFilters, 450);
}

/* ── Add / Edit modal ── */
function txFormHTML(t = null) {
  return `
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">نوع تراکنش *</label>
        <select class="form-control" id="txType" required>
          <option value="expense" ${(!t || t.type === 'expense') ? 'selected' : ''}>هزینه</option>
          <option value="income"  ${t?.type === 'income' ? 'selected' : ''}>درآمد</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">دسته‌بندی *</label>
        <select class="form-control" id="txCategory" required>
          ${categoryOptions(t?.category)}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">عنوان *</label>
      <input type="text" class="form-control" id="txTitle" value="${t?.title || ''}" placeholder="مثلاً: خرید مواد غذایی" required>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">مبلغ *</label>
        <div class="amount-input-wrap">
          <input type="text" inputmode="numeric" class="form-control amount-input"
                 id="txAmount"
                 value="${t?.amount ? formatAmountInput(t.amount) : ''}"
                 placeholder="0"
                 autocomplete="off">
          <span class="amount-unit">تومان</span>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">تاریخ</label>
        <input type="datetime-local" class="form-control" id="txDate" value="${t?.date ? t.date.slice(0, 16) : ''}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">توضیحات</label>
      <textarea class="form-control" id="txDesc" rows="2" placeholder="توضیحات اضافی...">${t?.description || ''}</textarea>
    </div>
    <div class="form-group">
      <label class="form-label">تصویر رسید</label>
      <input type="file" class="form-control" id="txReceipt" accept="image/jpg,image/jpeg,image/png,image/webp">
      <small style="color:var(--text-muted);font-size:12px">فقط jpg, jpeg, png, webp — حداکثر ۵ مگابایت</small>
    </div>
  `;
}

function openAddModal() {
  editingId = null;
  openModal('افزودن تراکنش جدید', txFormHTML(), saveTx, 'ثبت تراکنش');
  setupAmountInput('txAmount');
}

async function openEditModal(id) {
  const result = await api.getTransaction(id);
  if (!result?.success) return showToast('خطا در بارگذاری تراکنش', 'error');

  editingId = id;
  openModal('ویرایش تراکنش', txFormHTML(result.data.transaction), saveTx, 'ذخیره تغییرات');
  setupAmountInput('txAmount');
}

async function saveTx() {
  const title    = document.getElementById('txTitle').value.trim();
  const amount   = Number(getRawAmount(document.getElementById('txAmount').value));
  const type     = document.getElementById('txType').value;
  const category = document.getElementById('txCategory').value;
  const desc     = document.getElementById('txDesc').value.trim();
  const date     = document.getElementById('txDate').value;
  const receipt  = document.getElementById('txReceipt').files[0];

  if (!title || !amount || amount <= 0) {
    return showToast('عنوان و مبلغ الزامی هستند', 'error');
  }

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال ذخیره...'; }

  let result;
  if (receipt) {
    const fd = new FormData();
    fd.append('type', type);
    fd.append('title', title);
    fd.append('amount', amount);
    fd.append('category', category);
    if (desc)  fd.append('description', desc);
    if (date)  fd.append('date', new Date(date).toISOString());
    fd.append('receipt', receipt);
    result = editingId
      ? await api.updateTransaction(editingId, fd, true)
      : await api.createTransaction(fd, true);
  } else {
    const body = { type, title, amount, category };
    if (desc) body.description = desc;
    if (date) body.date = new Date(date).toISOString();
    result = editingId
      ? await api.updateTransaction(editingId, body)
      : await api.createTransaction(body);
  }

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> ذخیره'; }
    return showToast(result?.message || 'خطا در ذخیره', 'error');
  }

  closeModal();
  showToast(editingId ? 'تراکنش ویرایش شد' : 'تراکنش ثبت شد', 'success');
  loadTransactions();
}

function deleteTransaction(id, title) {
  confirmDelete(`آیا از حذف "${title}" مطمئن هستید؟`, async () => {
    const result = await api.deleteTransaction(id);
    if (result?.success) {
      showToast('تراکنش حذف شد', 'success');
      loadTransactions();
    } else {
      showToast(result?.message || 'خطا در حذف', 'error');
    }
  });
}

// Init
initPage('transactions', 'تراکنش‌ها');
loadTransactions();
