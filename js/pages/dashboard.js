/* ============================================================
   Dashboard Page
   ============================================================ */

function renderDashboard() {
  const projects  = DB.projects.list().filter(p => p.status !== 'cancelled');
  const active    = projects.filter(p => p.status === 'active');
  const allTasks  = DB.tasks.listAll();
  const openTasks = allTasks.filter(t => !t.done);
  const activity  = DB.activity.list().slice(0, 10);

  // Financials
  const totalContracted = active.reduce((s, p) => s + (p.contractAmount || 0), 0);
  const totalSpent      = active.reduce((s, p) => s + (p.budgetSpent || 0), 0);
  const totalBudget     = active.reduce((s, p) => s + (p.budgetTotal || 0), 0);

  // Task urgency
  const todayStart = new Date(); todayStart.setHours(0,0,0,0);
  const weekEnd    = new Date(todayStart); weekEnd.setDate(weekEnd.getDate() + 7);

  function urgency(t) {
    if (!t.due) return 'upcoming';
    const d = new Date(t.due + 'T00:00:00');
    if (d < todayStart) return 'overdue';
    if (d <= weekEnd)   return 'week';
    return 'upcoming';
  }
  const byDue = (a, b) => {
    if (!a.due && !b.due) return 0;
    if (!a.due) return 1; if (!b.due) return -1;
    return new Date(a.due) - new Date(b.due);
  };

  const overdue  = openTasks.filter(t => urgency(t) === 'overdue').sort(byDue);
  const thisWeek = openTasks.filter(t => urgency(t) === 'week').sort(byDue);
  const upcoming = openTasks.filter(t => urgency(t) === 'upcoming').sort(byDue);

  // Bid alerts
  const allPkgs = DB.bidPackages.list();
  const noBidCount = allPkgs.filter(bp => {
    const received = DB.bids.list(bp.id).filter(b => b.status === 'submitted' || b.status === 'accepted').length;
    return received === 0 && bp.status !== 'awarded';
  }).length;

  // COI alerts — active subs missing COI or expiring within 30 days
  const allSubs    = DB.subs.list();
  const coiAlerts  = allSubs.filter(s => {
    const isActive = (s.activeProjects || []).length > 0;
    if (!isActive) return false;
    if (!s.coiExpiry) return true;
    const exp  = new Date(s.coiExpiry + 'T00:00:00');
    const soon = new Date(todayStart); soon.setDate(soon.getDate() + 30);
    return exp < soon;
  }).length;

  // --- Alert bar ---
  const alerts = [];
  if (overdue.length > 0)  alerts.push(`<div class="dash-alert dash-alert-red" onclick="document.getElementById('task-anchor').scrollIntoView({behavior:'smooth'})">
    <span class="dash-alert-dot" style="background:#ef4444;"></span>
    <strong>${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}</strong>
  </div>`);
  if (noBidCount > 0) alerts.push(`<div class="dash-alert dash-alert-amber" onclick="App.nav('bids')" style="cursor:pointer;">
    <span class="dash-alert-dot" style="background:#f59e0b;"></span>
    <strong>${noBidCount} trade${noBidCount > 1 ? 's' : ''} need${noBidCount === 1 ? 's' : ''} bids</strong>
    <span style="opacity:.6;font-size:.72rem;margin-left:4px;">→ Bidding</span>
  </div>`);
  if (coiAlerts > 0) alerts.push(`<div class="dash-alert dash-alert-amber" onclick="App.nav('subs')" style="cursor:pointer;">
    <span class="dash-alert-dot" style="background:#f59e0b;"></span>
    <strong>${coiAlerts} sub${coiAlerts > 1 ? 's' : ''} with missing/expiring COI</strong>
    <span style="opacity:.6;font-size:.72rem;margin-left:4px;">→ Subs</span>
  </div>`);

  // --- Task row renderer ---
  function taskRow(t) {
    const proj  = t.projectId ? DB.projects.get(t.projectId) : null;
    const urg   = urgency(t);
    const dateColor  = urg === 'overdue' ? 'var(--danger)' : urg === 'week' ? '#b45309' : 'var(--stone)';
    const dateBold   = urg === 'overdue' ? 'font-weight:600;' : '';
    const projColor  = proj?.color || 'var(--sand-dark)';
    return `
      <div class="checklist-item dash-task-row" style="padding:11px 20px;border-bottom:1px solid var(--cream-dark);">
        <input type="checkbox" class="checklist-cb" ${t.done ? 'checked' : ''}
          onchange="toggleTask('${t.id}', this.checked)">
        <div style="width:8px;height:8px;border-radius:50%;background:${projColor};flex-shrink:0;margin-top:5px;"></div>
        <div class="flex-1" style="cursor:pointer;" ${proj ? `onclick="App.openProject('${proj.id}')"` : ''}>
          <div class="checklist-text">${esc(t.text)}</div>
          <div class="text-small text-muted mt-2">
            ${proj ? esc(proj.name) : 'General'}${t.phase ? ' · ' + phaseLabel(t.phase) : ''}
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;min-width:60px;">
          <div class="text-small" style="color:${dateColor};${dateBold}">${fmtDateShort(t.due) || '—'}</div>
          ${urg === 'overdue' ? '<div style="font-size:.62rem;color:var(--danger);text-transform:uppercase;letter-spacing:.05em;">Overdue</div>' : ''}
        </div>
      </div>`;
  }

  function taskBucket(label, tasks, color, icon) {
    if (tasks.length === 0) return '';
    return `
      <div style="padding:7px 20px 5px;background:${color}12;border-bottom:1px solid var(--cream-dark);">
        <span style="font-size:.67rem;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:${color};">${icon} ${label} (${tasks.length})</span>
      </div>
      ${tasks.map(taskRow).join('')}`;
  }

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${greeting()}, Hunter.</h1>
        <p class="page-subtitle">${new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' })}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-secondary" onclick="openQuickAddTaskModal()">+ Task</button>
        <button class="btn btn-primary" onclick="App.nav('projects');setTimeout(openNewProjectModal,50)">+ Project</button>
      </div>
    </div>

    <!-- Stats Row -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Active Builds</div>
        <div class="stat-value">${active.length}</div>
        <div class="stat-delta">${projects.length} total</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Contracted</div>
        <div class="stat-value">${fmt$(totalContracted, true)}</div>
        <div class="stat-delta">across active builds</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Spent</div>
        <div class="stat-value">${fmt$(totalSpent, true)}</div>
        <div class="stat-delta">${totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0}% of budget</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Open Tasks</div>
        <div class="stat-value" style="${overdue.length > 0 ? 'color:var(--danger);' : ''}">${openTasks.length}</div>
        <div class="stat-delta" style="${overdue.length > 0 ? 'color:var(--danger);' : ''}">
          ${overdue.length > 0 ? overdue.length + ' overdue' : thisWeek.length + ' due this week'}
        </div>
      </div>
    </div>

    <!-- Alert Bar -->
    ${alerts.length > 0 ? `<div style="display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;">${alerts.join('')}</div>` : ''}

    <!-- TASK COMMAND CENTER -->
    <div class="card mb-24" id="task-anchor">
      <div class="card-header">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="card-title">Tasks</span>
          ${overdue.length > 0 ? `<span class="badge badge-red">${overdue.length} overdue</span>` : ''}
          ${thisWeek.length > 0 && overdue.length === 0 ? `<span class="badge badge-yellow">${thisWeek.length} this week</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="text-small text-muted">${openTasks.length} open</span>
          <button class="btn btn-primary btn-sm" onclick="openQuickAddTaskModal()">+ Add</button>
        </div>
      </div>
      <div style="max-height:540px;overflow-y:auto;">
        ${openTasks.length === 0
          ? `<div class="empty-state" style="padding:48px;"><div class="empty-state-title">All clear.</div><p>No open tasks across any project.</p></div>`
          : `${taskBucket('Overdue', overdue, '#dc2626', '🔴')}
             ${taskBucket('Due This Week', thisWeek, '#d97706', '⚡')}
             ${taskBucket('Upcoming', upcoming, 'var(--stone)', '📋')}`
        }
      </div>
      ${openTasks.length > 0 ? `
        <div style="padding:10px 20px;border-top:1px solid var(--cream-dark);display:flex;justify-content:flex-end;">
          <button class="btn btn-ghost btn-sm" onclick="App.nav('projects')">View all by project →</button>
        </div>` : ''}
    </div>

    <!-- Active Builds + Activity -->
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:20px;align-items:start;">
      <div>
        <div class="section-label">Active Builds</div>
        <div class="grid-2">
          ${active.length === 0
            ? `<div class="card"><div class="empty-state"><div class="empty-state-title">No active projects</div>
               <button class="btn btn-primary" onclick="App.nav('projects');setTimeout(openNewProjectModal,50)">New Project</button>
               </div></div>`
            : active.map(p => projectSummaryCard(p)).join('')
          }
        </div>
      </div>

      <div class="card" style="min-width:0;">
        <div class="card-header"><span class="card-title">Activity</span></div>
        <div class="card-body" style="padding:12px 20px;">
          ${activity.length === 0
            ? `<div class="empty-state" style="padding:20px 0;"><p>No activity yet.</p></div>`
            : activity.map(a => `
                <div class="activity-item">
                  <div class="activity-dot"></div>
                  <div>
                    <div class="activity-text">${esc(a.text)}</div>
                    <div class="activity-time">${fmtTimeAgo(a.time)}</div>
                  </div>
                </div>`).join('')
          }
        </div>
      </div>
    </div>
  `;

  document.getElementById('page-content').innerHTML = html;
}

/* ----------------------------------------------------------------
   Project summary card (used on dashboard)
---------------------------------------------------------------- */
function projectSummaryCard(p) {
  const client     = p.clientId ? DB.clients.get(p.clientId) : null;
  const health     = budgetHealth(p.budgetSpent, p.budgetTotal);
  const phasePctVal = phasePct(p.phase);
  const openTasks  = DB.tasks.list(p.id).filter(t => !t.done).length;

  // Bid status for this project
  const pkgs       = DB.bidPackages.list(p.id);
  const noBids     = pkgs.filter(bp => {
    const r = DB.bids.list(bp.id).filter(b => b.status === 'submitted' || b.status === 'accepted').length;
    return r === 0 && bp.status !== 'awarded';
  }).length;

  return `
    <div class="project-card" onclick="App.openProject('${p.id}')">
      <div class="flex-between mb-8">
        ${statusBadge(p.status)}
        <span class="text-small text-muted">${phaseLabel(p.phase)}</span>
      </div>
      <div class="project-card-name">${esc(p.name)}</div>
      <div class="project-card-meta">${client ? esc(client.name) + ' · ' : ''}${esc(p.address || '')}</div>

      <div class="section-label" style="margin-bottom:6px;margin-top:12px;">Phase Progress</div>
      <div class="progress-wrap"><div class="progress-bar" style="width:${phasePctVal}%"></div></div>
      <div class="flex-between mt-4 mb-8">
        <span class="text-small text-muted">${phaseLabel(p.phase)}</span>
        <span class="text-small text-muted">${phasePctVal}%</span>
      </div>

      <div class="project-card-stats">
        <div>
          <div class="project-card-stat-label">Contract</div>
          <div class="project-card-stat-val">${fmt$(p.contractAmount, true)}</div>
        </div>
        <div>
          <div class="project-card-stat-label">Budget Used</div>
          <div class="project-card-stat-val" style="color:${health.pct > 90 ? 'var(--danger)' : 'var(--brown)'};">
            ${Math.round(health.pct)}%
          </div>
        </div>
        <div>
          <div class="project-card-stat-label">Tasks</div>
          <div class="project-card-stat-val">${openTasks}</div>
        </div>
        <div>
          <div class="project-card-stat-label">Bids Needed</div>
          <div class="project-card-stat-val" style="color:${noBids > 0 ? '#dc2626' : 'var(--brown)'};">
            ${pkgs.length === 0 ? '—' : noBids > 0 ? noBids : '✓'}
          </div>
        </div>
      </div>
    </div>`;
}

/* ----------------------------------------------------------------
   Toggle task (shared — used by dashboard and project pages)
---------------------------------------------------------------- */
function toggleTask(id, done) {
  DB.tasks.update(id, { done });
  if (App.currentPage === 'dashboard') renderDashboard();
}

/* ----------------------------------------------------------------
   Quick-add task modal (dashboard)
---------------------------------------------------------------- */
function openQuickAddTaskModal() {
  const projs = DB.projects.list().filter(p => p.status === 'active');
  openModal('Add Task', `
    <div class="form-group">
      <label>Task</label>
      <input type="text" id="qt-text" placeholder="What needs to happen?" autofocus>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Project</label>
        <select id="qt-project">
          <option value="">— General —</option>
          ${projs.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Due Date</label>
        <input type="date" id="qt-due" value="${new Date().toISOString().slice(0,10)}">
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveQuickTask()">Add Task</button>
  `);
}

function saveQuickTask() {
  const text = document.getElementById('qt-text')?.value?.trim();
  if (!text) { toast('Enter a task', 'error'); return; }
  const projectId = document.getElementById('qt-project')?.value || null;
  const due       = document.getElementById('qt-due')?.value   || null;
  DB.tasks.add({ text, projectId, due, done: false });
  DB.activity.add({ text: `Task added: ${text}` });
  closeModal();
  renderDashboard();
  toast('Task added');
}

/* ----------------------------------------------------------------
   Helpers
---------------------------------------------------------------- */
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
