// budgets.js

let editingBudgetId = null;

async function loadBudgets() {
  const month = document.getElementById('filterMonth')?.value || '';
  const container = document.getElementById('budgetsContainer');
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

  const result = await api.getBudgets(month || null);

  if (!result?.success) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-times-circle"></i><p>خطا در بارگذاری</p></div>';
    return;
  }

  const budgets = result.data.budgets;

  if (budgets.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-wallet"></i>
        <p>هنوز بودجه‌ای تعریف نشده</p>
        <button class="btn btn-primary" onclick="openAddModal()">
          <i class="fas fa-plus"></i> افزودن بودجه
        </button>
      </div>`;
    return;
  }

  container.innerHTML = `<div class="budgets-grid">${budgets.map(budgetCard).join('')}</div>`;
}

function budgetCard(b) {
  const pct      = b.limit_amount > 0 ? Math.min(100, Math.round((b.spent / b.limit_amount) * 100)) : 0;
  const barColor = b.status === 'exceeded' ? 'danger' : pct >= 75 ? 'warning' : 'success';
  const catInfo  = CATEGORY_COLORS[b.category] || CATEGORY_COLORS.other;
  const catIcon  = CATEGORY_ICONS[b.category]  || CATEGORY_ICONS.other;
  const catLabel = CATEGORIES[b.category]       || b.category;

  return `
    <div class="budget-card ${b.status === 'exceeded' ? 'exceeded' : ''}">
      <div class="budget-header">
        <div class="budget-cat-info">
          <div class="budget-icon" style="background:${catInfo.bg};color:${catInfo.color}">
            <i class="${catIcon}"></i>
          </div>
          <div>
            <div class="budget-cat-name">${catLabel}</div>
            <div class="budget-month">${b.month}</div>
          </div>
        </div>
        <div class="budget-actions">
          <button class="btn btn-ghost btn-icon-only btn-sm" onclick="openEditModal(${b.id})" title="ویرایش">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon-only btn-sm" onclick="deleteBudget(${b.id},'${catLabel}')" title="حذف">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>

      <div class="budget-amounts">
        <span class="budget-limit-text">سقف: ${formatCurrency(b.limit_amount)}</span>
        <span class="budget-spent-text">هزینه: ${formatCurrency(b.spent)}</span>
      </div>

      <div class="progress-wrap">
        <div class="progress-fill ${barColor}" style="width:${pct}%"></div>
      </div>

      <div class="budget-footer">
        ${b.status === 'exceeded'
          ? `<span class="budget-exceeded-txt"><i class="fas fa-exclamation-triangle"></i> اضافه: ${formatCurrency(b.exceeded_by)}</span>`
          : `<span class="budget-remaining">باقی‌مانده: ${formatCurrency(b.remaining)}</span>`}
        <span style="font-size:12px;color:var(--text-muted)">${pct}٪</span>
      </div>

      ${b.status === 'exceeded'
        ? `<div class="alert alert-danger" style="margin-top:10px;padding:8px 12px;font-size:13px">
             <i class="fas fa-exclamation-triangle"></i> ${b.warning}
           </div>` : ''}
    </div>
  `;
}

/* ── Modal forms ── */
function budgetFormHTML(b = null) {
  return `
    <div class="form-group">
      <label class="form-label">دسته‌بندی *</label>
      <select class="form-control" id="bCategory" required>
        ${categoryOptions(b?.category)}
      </select>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">سقف بودجه (تومان) *</label>
        <input type="number" class="form-control" id="bLimit" value="${b?.limit_amount || ''}" min="1" placeholder="مثلاً: 2000000">
      </div>
      <div class="form-group">
        <label class="form-label">ماه *</label>
        <input type="month" class="form-control" id="bMonth" value="${b?.month || getCurrentMonthStr()}">
      </div>
    </div>
  `;
}

function openAddModal() {
  editingBudgetId = null;
  openModal('افزودن بودجه جدید', budgetFormHTML(), saveBudget, 'ثبت بودجه');
}

function openEditModal(id) {
  const cards = document.querySelectorAll('.budget-card');
  let found;
  // Find budget data from DOM (simple approach — re-fetch if needed)
  api.getBudgets().then(res => {
    if (!res?.success) return;
    found = res.data.budgets.find(b => b.id === id);
    if (!found) return;
    editingBudgetId = id;
    openModal('ویرایش بودجه', budgetFormHTML(found), saveBudget, 'ذخیره تغییرات');
  });
}

async function saveBudget() {
  const category     = document.getElementById('bCategory').value;
  const limit_amount = Number(document.getElementById('bLimit').value);
  const month        = document.getElementById('bMonth').value;

  if (!category || !limit_amount || limit_amount <= 0 || !month) {
    return showToast('همه فیلدهای الزامی را پر کنید', 'error');
  }

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ذخیره...'; }

  const result = editingBudgetId
    ? await api.updateBudget(editingBudgetId, { category, limit_amount, month })
    : await api.createBudget({ category, limit_amount, month });

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> ذخیره'; }
    return showToast(result?.message || 'خطا در ذخیره', 'error');
  }

  closeModal();
  showToast(editingBudgetId ? 'بودجه ویرایش شد' : 'بودجه ثبت شد', 'success');
  loadBudgets();
}

function deleteBudget(id, catName) {
  confirmDelete(`آیا از حذف بودجه "${catName}" مطمئن هستید؟`, async () => {
    const result = await api.deleteBudget(id);
    if (result?.success) {
      showToast('بودجه حذف شد', 'success');
      loadBudgets();
    } else {
      showToast(result?.message || 'خطا در حذف', 'error');
    }
  });
}

// Init
initPage('budgets', 'بودجه‌ها');
// Set default month filter to current month
const monthInput = document.getElementById('filterMonth');
if (monthInput) monthInput.value = getCurrentMonthStr();
loadBudgets();
