// goals.js

let editingGoalId = null;
let goalsCache = [];

async function loadGoals() {
  const container = document.getElementById('goalsContainer');
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

  const result = await api.getGoals();

  if (!result?.success) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-times-circle"></i><p>خطا در بارگذاری</p></div>';
    return;
  }

  goalsCache = result.data.goals;

  if (goalsCache.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-bullseye"></i>
        <p>هنوز هدفی تعریف نشده</p>
        <button class="btn btn-primary" onclick="openAddModal()">
          <i class="fas fa-plus"></i> افزودن هدف
        </button>
      </div>`;
    return;
  }

  container.innerHTML = `<div class="goals-grid">${goalsCache.map(goalCard).join('')}</div>`;
}

function goalCard(g) {
  const pct      = g.progress_percent;
  const icon     = GOAL_ICONS[g.goal_type]  || GOAL_ICONS.other;
  const typeLabel = GOAL_TYPES[g.goal_type] || g.goal_type;
  const barColor  = pct >= 100 ? 'success' : pct >= 70 ? 'warning' : 'primary';
  const isComplete = pct >= 100;

  return `
    <div class="goal-card" id="goal-${g.id}">
      <div class="goal-header">
        <div class="goal-icon" style="${isComplete ? 'background:var(--color-success-light);color:var(--color-success)' : ''}">
          <i class="${isComplete ? 'fas fa-check-circle' : icon}"></i>
        </div>
        <div class="goal-actions">
          <button class="btn btn-success btn-icon-only btn-sm" onclick="openDepositModal(${g.id})" title="افزودن مبلغ">
            <i class="fas fa-coins"></i>
          </button>
          <button class="btn btn-ghost btn-icon-only btn-sm" onclick="openEditModal(${g.id})" title="ویرایش">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon-only btn-sm" onclick="deleteGoal(${g.id},'${g.title}')" title="حذف">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>

      <div class="goal-title">${g.title}</div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px">
        <span class="badge badge-gray"><i class="${icon}"></i> ${typeLabel}</span>
        ${g.target_date ? `<span style="margin-right:6px"><i class="fas fa-calendar"></i> ${formatDate(g.target_date)}</span>` : ''}
      </div>

      <div class="goal-amounts">
        <span class="goal-current">${formatCurrency(g.current_amount)}</span>
        <span class="goal-target">از ${formatCurrency(g.target_amount)}</span>
      </div>

      <div class="goal-progress-label">
        <span>پیشرفت</span>
        <span>${pct}٪</span>
      </div>
      <div class="progress-wrap">
        <div class="progress-fill ${barColor}" style="width:${Math.min(pct, 100)}%"></div>
      </div>

      ${g.remaining > 0
        ? `<div style="font-size:12px;color:var(--text-muted);margin-top:6px">باقی‌مانده: ${formatCurrency(g.remaining)}</div>`
        : ''}

      <div class="goal-message">${g.motivational_message}</div>
    </div>
  `;
}

/* ── Modal: Add / Edit ── */
function goalFormHTML(g = null) {
  return `
    <div class="form-group">
      <label class="form-label">عنوان هدف *</label>
      <input type="text" class="form-control" id="gTitle" value="${g?.title || ''}" placeholder="مثلاً: خرید خانه">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">نوع هدف *</label>
        <select class="form-control" id="gType">
          ${goalTypeOptions(g?.goal_type)}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">مبلغ هدف (تومان) *</label>
        <input type="number" class="form-control" id="gTarget" value="${g?.target_amount || ''}" min="1" placeholder="مثلاً: 500000000">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">تاریخ هدف (اختیاری)</label>
      <input type="date" class="form-control" id="gDate" value="${g?.target_date ? g.target_date.slice(0,10) : ''}">
    </div>
  `;
}

function openAddModal() {
  editingGoalId = null;
  openModal('افزودن هدف پس‌انداز', goalFormHTML(), saveGoal, 'ثبت هدف');
}

function openEditModal(id) {
  const goal = goalsCache.find(g => g.id === id);
  if (!goal) return;
  editingGoalId = id;
  openModal('ویرایش هدف', goalFormHTML(goal), saveGoal, 'ذخیره تغییرات');
}

async function saveGoal() {
  const title         = document.getElementById('gTitle').value.trim();
  const goal_type     = document.getElementById('gType').value;
  const target_amount = Number(document.getElementById('gTarget').value);
  const target_date   = document.getElementById('gDate').value || null;

  if (!title || !goal_type || !target_amount || target_amount <= 0) {
    return showToast('فیلدهای الزامی را پر کنید', 'error');
  }

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ذخیره...'; }

  const body = { title, goal_type, target_amount };
  if (target_date) body.target_date = target_date;

  const result = editingGoalId
    ? await api.updateGoal(editingGoalId, body)
    : await api.createGoal(body);

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> ذخیره'; }
    return showToast(result?.message || 'خطا در ذخیره', 'error');
  }

  closeModal();
  showToast(editingGoalId ? 'هدف ویرایش شد' : 'هدف ثبت شد', 'success');
  loadGoals();
}

/* ── Modal: Deposit ── */
function openDepositModal(id) {
  const goal = goalsCache.find(g => g.id === id);
  if (!goal) return;

  const bodyHTML = `
    <div style="text-align:center;margin-bottom:20px">
      <div style="font-size:15px;font-weight:600">${goal.title}</div>
      <div style="font-size:13px;color:var(--text-muted);margin-top:4px">
        ${formatCurrency(goal.current_amount)} از ${formatCurrency(goal.target_amount)}
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">مبلغ واریز (تومان) *</label>
      <input type="number" class="form-control" id="depositAmount" min="1" placeholder="مثلاً: 500000">
    </div>
  `;

  openModal('واریز به هدف پس‌انداز', bodyHTML, () => doDeposit(id), 'واریز مبلغ');
}

async function doDeposit(id) {
  const amount = Number(document.getElementById('depositAmount').value);
  if (!amount || amount <= 0) return showToast('مبلغ واریز نامعتبر است', 'error');

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>...'; }

  const result = await api.depositGoal(id, amount);

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-coins"></i> واریز'; }
    return showToast(result?.message || 'خطا در واریز', 'error');
  }

  closeModal();
  showToast('مبلغ با موفقیت اضافه شد', 'success');
  loadGoals();
}

function deleteGoal(id, title) {
  confirmDelete(`آیا از حذف هدف "${title}" مطمئن هستید؟`, async () => {
    const result = await api.deleteGoal(id);
    if (result?.success) {
      showToast('هدف حذف شد', 'success');
      loadGoals();
    } else {
      showToast(result?.message || 'خطا در حذف', 'error');
    }
  });
}

// Init
initPage('goals', 'اهداف پس‌انداز');
loadGoals();
