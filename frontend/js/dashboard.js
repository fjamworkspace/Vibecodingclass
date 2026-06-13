// dashboard.js

let barChart = null;
let doughnutChart = null;

async function loadDashboard() {
  if (!initPage('dashboard', 'داشبورد')) return;

  const [dashRes, monthlyRes] = await Promise.all([
    api.getDashboard(),
    api.getMonthlyReport(),
  ]);

  if (!dashRes?.success) {
    showToast('خطا در بارگذاری داشبورد', 'error');
    return;
  }

  const d = dashRes.data;
  const m = monthlyRes?.data;

  renderStats(d);
  renderWarnings(d.exceeded_budgets);
  renderCharts(m);
  renderGoals(d.active_goals);
  renderEvents(d.upcoming_events);
}

function renderStats(d) {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <!-- Stats -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon primary"><i class="fas fa-landmark"></i></div>
        <div class="stat-info">
          <div class="stat-label">موجودی کل</div>
          <div class="stat-value">${formatCurrency(d.total_balance)}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon success"><i class="fas fa-arrow-up"></i></div>
        <div class="stat-info">
          <div class="stat-label">درآمد این ماه</div>
          <div class="stat-value">${formatCurrency(d.income_this_month)}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon danger"><i class="fas fa-arrow-down"></i></div>
        <div class="stat-info">
          <div class="stat-label">هزینه این ماه</div>
          <div class="stat-value">${formatCurrency(d.expenses_this_month)}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon warning"><i class="fas fa-tag"></i></div>
        <div class="stat-info">
          <div class="stat-label">بیشترین هزینه</div>
          <div class="stat-value">${CATEGORIES[d.top_spending_category] || '---'}</div>
        </div>
      </div>
    </div>

    <!-- Warnings -->
    <div id="warningsContainer"></div>

    <!-- Charts -->
    <div class="charts-grid">
      <div class="card">
        <div class="card-header">
          <span class="card-title"><i class="fas fa-chart-bar"></i> درآمد و هزینه ماه جاری</span>
        </div>
        <div class="chart-container"><canvas id="barChart"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header">
          <span class="card-title"><i class="fas fa-chart-pie"></i> تفکیک هزینه‌ها</span>
        </div>
        <div class="chart-container"><canvas id="doughnutChart"></canvas></div>
      </div>
    </div>

    <!-- Bottom grid -->
    <div class="grid-2">
      <!-- Active goals -->
      <div class="card">
        <div class="card-header">
          <span class="card-title"><i class="fas fa-bullseye"></i> اهداف پس‌انداز فعال</span>
          <a href="/goals.html" class="btn btn-ghost btn-sm">همه اهداف</a>
        </div>
        <div id="goalsList"></div>
      </div>

      <!-- Upcoming events -->
      <div class="card">
        <div class="card-header">
          <span class="card-title"><i class="fas fa-calendar-alt"></i> رویدادهای پیش‌رو</span>
          <a href="/calendar.html" class="btn btn-ghost btn-sm">مشاهده تقویم</a>
        </div>
        <div id="eventsList"></div>
      </div>
    </div>
  `;
}

function renderWarnings(exceeded) {
  const container = document.getElementById('warningsContainer');
  if (!exceeded || exceeded.length === 0) return;

  container.innerHTML = exceeded.map(b => `
    <div class="alert alert-warning">
      <i class="fas fa-exclamation-triangle"></i>
      <div>
        <strong>${CATEGORIES[b.category] || b.category}</strong> — ${b.warning}<br>
        <small>سقف: ${formatCurrency(b.limit_amount)} | هزینه: ${formatCurrency(b.spent)} | اضافه: ${formatCurrency(b.exceeded_by)}</small>
      </div>
    </div>
  `).join('');
}

function renderCharts(m) {
  if (!m) return;

  // Bar chart — income vs expenses
  const barCtx = document.getElementById('barChart');
  if (barCtx) {
    if (barChart) barChart.destroy();
    barChart = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: ['درآمد', 'هزینه'],
        datasets: [{
          data: [m.income, m.expenses],
          backgroundColor: ['rgba(16,185,129,0.8)', 'rgba(239,68,68,0.8)'],
          borderRadius: 8,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: v => v.toLocaleString('fa-IR') }
          }
        }
      }
    });
  }

  // Doughnut chart — by category
  const dCtx = document.getElementById('doughnutChart');
  if (dCtx && m.by_category) {
    const cats = Object.entries(m.by_category).filter(([, v]) => v > 0);
    const catColors = {
      food:      '#F59E0B',
      transport: '#3B82F6',
      fun:       '#EC4899',
      other:     '#6B7280',
    };

    if (doughnutChart) doughnutChart.destroy();
    if (cats.length === 0) {
      dCtx.parentElement.innerHTML = '<div class="empty-state"><i class="fas fa-chart-pie"></i><p>هنوز هزینه‌ای ثبت نشده</p></div>';
    } else {
      doughnutChart = new Chart(dCtx, {
        type: 'doughnut',
        data: {
          labels: cats.map(([k]) => CATEGORIES[k] || k),
          datasets: [{
            data: cats.map(([, v]) => v),
            backgroundColor: cats.map(([k]) => catColors[k] || '#94A3B8'),
            borderWidth: 3,
            borderColor: '#fff',
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { font: { family: 'Vazirmatn' }, padding: 14, boxWidth: 12 }
            },
            tooltip: {
              callbacks: {
                label: ctx => ` ${ctx.label}: ${ctx.raw.toLocaleString('fa-IR')} تومان`
              }
            }
          }
        }
      });
    }
  }
}

function renderGoals(goals) {
  const container = document.getElementById('goalsList');
  if (!container) return;

  if (!goals || goals.length === 0) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-bullseye"></i><p>هدفی ثبت نشده</p></div>';
    return;
  }

  container.innerHTML = goals.map(g => {
    const pct = g.progress_percent;
    const barColor = pct >= 100 ? 'success' : pct >= 60 ? 'warning' : 'primary';
    return `
      <div style="padding:12px 0; border-bottom:1px solid var(--border-color);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-weight:600;font-size:14px;">${g.title}</span>
          <span style="font-size:12px;color:var(--text-muted);">${pct}٪</span>
        </div>
        <div class="progress-wrap">
          <div class="progress-fill ${barColor}" style="width:${Math.min(pct, 100)}%"></div>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:5px;">
          ${formatCurrency(g.current_amount)} از ${formatCurrency(g.target_amount)}
        </div>
      </div>
    `;
  }).join('');
}

function renderEvents(events) {
  const container = document.getElementById('eventsList');
  if (!container) return;

  if (!events || events.length === 0) {
    container.innerHTML = '<div class="empty-state"><i class="fas fa-calendar-alt"></i><p>رویدادی پیش‌رو نیست</p></div>';
    return;
  }

  container.innerHTML = `<div class="events-list">${events.map(ev => {
    const d = new Date(ev.event_date);
    const day = d.getDate();
    const mon = ['فرو','ارد','خرد','تیر','مرد','شهر','مهر','آبا','آذر','دی','بهم','اسف'][d.getMonth()];
    return `
      <div class="event-item">
        <div class="event-date-badge">
          <div class="event-date-day">${day}</div>
          <div class="event-date-month">${mon}</div>
        </div>
        <div class="event-info">
          <div class="event-title">${ev.title}</div>
          ${ev.estimated_amount ? `<div class="event-amount"><i class="fas fa-coins"></i> ${formatCurrency(ev.estimated_amount)}</div>` : ''}
        </div>
      </div>
    `;
  }).join('')}</div>`;
}

loadDashboard();
