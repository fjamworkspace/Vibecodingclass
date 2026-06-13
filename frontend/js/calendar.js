// calendar.js

async function loadEvents() {
  const container = document.getElementById('eventsList');
  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

  const result = await api.getEvents();

  if (!result?.success) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-times-circle"></i><p>خطا در بارگذاری</p></div>';
    return;
  }

  const events = result.data.events;

  if (events.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar-alt"></i>
        <p>هیچ رویداد پیش‌رویی وجود ندارد</p>
        <button class="btn btn-primary" onclick="openAddModal()">
          <i class="fas fa-plus"></i> افزودن رویداد
        </button>
      </div>`;
    return;
  }

  container.innerHTML = `<div class="events-list">${events.map(eventItem).join('')}</div>`;
}

function eventItem(ev) {
  const d   = new Date(ev.event_date);
  const day = d.getDate();
  const mon = MONTHS_FA[d.getMonth()];

  return `
    <div class="event-item">
      <div class="event-date-badge">
        <div class="event-date-day">${day}</div>
        <div class="event-date-month">${mon.slice(0, 3)}</div>
      </div>
      <div class="event-info">
        <div class="event-title">${ev.title}</div>
        ${ev.estimated_amount
          ? `<div class="event-amount"><i class="fas fa-coins"></i> ${formatCurrency(ev.estimated_amount)}</div>`
          : ''}
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px">
          ${formatDate(ev.event_date)}
          ${ev.source === 'ical' ? '<span class="badge badge-info" style="font-size:10px;padding:2px 6px">iCal</span>' : ''}
        </div>
      </div>
      <button class="event-delete" onclick="deleteEvent(${ev.id},'${ev.title}')" title="حذف">
        <i class="fas fa-trash"></i>
      </button>
    </div>
  `;
}

/* ── Add event modal ── */
function eventFormHTML() {
  return `
    <div class="form-group">
      <label class="form-label">عنوان رویداد *</label>
      <input type="text" class="form-control" id="evTitle" placeholder="مثلاً: پرداخت اجاره">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">تاریخ *</label>
        <input type="date" class="form-control" id="evDate">
      </div>
      <div class="form-group">
        <label class="form-label">مبلغ تخمینی (اختیاری)</label>
        <input type="number" class="form-control" id="evAmount" min="1" placeholder="تومان">
      </div>
    </div>
  `;
}

function openAddModal() {
  openModal('افزودن رویداد مالی', eventFormHTML(), saveEvent, 'ثبت رویداد');
}

async function saveEvent() {
  const title            = document.getElementById('evTitle').value.trim();
  const event_date       = document.getElementById('evDate').value;
  const estimated_amount = Number(document.getElementById('evAmount').value) || undefined;

  if (!title || !event_date) {
    return showToast('عنوان و تاریخ الزامی هستند', 'error');
  }

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ذخیره...'; }

  const body = { title, event_date };
  if (estimated_amount && estimated_amount > 0) body.estimated_amount = estimated_amount;

  const result = await api.createEvent(body);

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> ثبت'; }
    return showToast(result?.message || 'خطا در ذخیره', 'error');
  }

  closeModal();
  showToast('رویداد ثبت شد', 'success');
  loadEvents();
}

function deleteEvent(id, title) {
  confirmDelete(`آیا از حذف رویداد "${title}" مطمئن هستید؟`, async () => {
    const result = await api.deleteEvent(id);
    if (result?.success) {
      showToast('رویداد حذف شد', 'success');
      loadEvents();
    } else {
      showToast(result?.message || 'خطا در حذف', 'error');
    }
  });
}

/* ── iCal Sync ── */
function openSyncModal() {
  const bodyHTML = `
    <div class="alert alert-warning">
      <i class="fas fa-info-circle"></i>
      <div>لینک iCal تقویم خود را وارد کنید. رویدادهای ۳۰ روز آینده بارگذاری می‌شوند.</div>
    </div>
    <div class="form-group">
      <label class="form-label">لینک iCal *</label>
      <input type="url" class="form-control" id="icalUrl" placeholder="https://calendar.google.com/calendar/ical/...">
    </div>
  `;
  openModal('همگام‌سازی تقویم iCal', bodyHTML, doSync, 'همگام‌سازی');
}

async function doSync() {
  const url = document.getElementById('icalUrl').value.trim();
  if (!url) return showToast('لینک iCal الزامی است', 'error');

  const btn = document.getElementById('modalSaveBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال همگام‌سازی...'; }

  const result = await api.syncCalendar(url);

  if (!result?.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-sync-alt"></i> همگام‌سازی'; }
    return showToast(result?.message || 'خطا در همگام‌سازی', 'error');
  }

  closeModal();
  const events = result.data.events;
  showToast(`${events.length} رویداد پیدا شد`, 'success');

  const syncCard = document.getElementById('syncCard');
  const syncRes  = document.getElementById('syncResults');

  if (events.length === 0) {
    syncRes.innerHTML = '<div class="empty-state"><i class="fas fa-calendar-check"></i><p>رویداد پیش‌رویی یافت نشد</p></div>';
  } else {
    syncRes.innerHTML = `<div class="events-list">${events.map(ev => {
      const d = new Date(ev.event_date);
      return `
        <div class="event-item">
          <div class="event-date-badge">
            <div class="event-date-day">${d.getDate()}</div>
            <div class="event-date-month">${MONTHS_FA[d.getMonth()].slice(0,3)}</div>
          </div>
          <div class="event-info">
            <div class="event-title">${ev.title}</div>
            <div style="font-size:11px;color:var(--text-muted)">${formatDate(ev.event_date)}</div>
          </div>
          <span class="badge badge-info" style="font-size:11px">iCal</span>
        </div>`;
    }).join('')}</div>`;
  }

  syncCard.style.display = 'block';
}

// Init
initPage('calendar', 'تقویم مالی');
loadEvents();
