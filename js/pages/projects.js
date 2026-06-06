/* ============================================================
   Projects Page
   ============================================================ */

let currentProjectId = null;
let projectTab = 'overview';

function renderProjects(openId = null) {
  if (openId) {
    currentProjectId = openId;
    renderProjectDetail(openId);
    return;
  }

  const projects = DB.projects.list();
  const clients  = DB.clients.list();

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Projects</h1>
        <p class="page-subtitle">${projects.length} total · ${projects.filter(p=>p.status==='active').length} active</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-secondary" onclick="openNewProjectModal()">
          <svg viewBox="0 0 20 20"><path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"/></svg>
          New Project
        </button>
      </div>
    </div>

    <div style="margin-bottom:20px;">
      <input type="text" id="project-search" placeholder="Search projects…" style="max-width:320px;" oninput="filterProjects(this.value)">
    </div>

    <div id="projects-list">
      ${renderProjectsList(projects, clients)}
    </div>
  `;
  document.getElementById('page-content').innerHTML = html;
}

function renderProjectsList(projects, clients) {
  if (projects.length === 0) {
    return `<div class="empty-state">
      <div class="empty-state-title">No projects yet</div>
      <p>Start by creating your first build.</p>
      <button class="btn btn-primary" onclick="openNewProjectModal()">New Project</button>
    </div>`;
  }
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Client</th>
            <th>Phase</th>
            <th>Contract</th>
            <th>Budget Used</th>
            <th>Est. Complete</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${projects.map(p => {
            const client = clients.find(c => c.id === p.clientId);
            const health = budgetHealth(p.budgetSpent, p.budgetTotal);
            return `<tr onclick="App.openProject('${p.id}')" style="cursor:pointer;">
              <td>
                <div style="font-weight:500;color:var(--brown);">${esc(p.name)}</div>
                <div class="text-small text-muted">${fmtSqft(p.sqft)}</div>
              </td>
              <td class="td-muted">${client ? esc(client.name) : '—'}</td>
              <td>
                <span class="badge badge-stone">${phaseLabel(p.phase)}</span>
              </td>
              <td class="td-mono">${fmt$(p.contractAmount)}</td>
              <td>
                <div class="flex-center gap-8">
                  <div class="progress-wrap" style="width:80px;"><div class="progress-bar ${health.cls}" style="width:${health.pct}%"></div></div>
                  <span class="text-small td-muted">${Math.round(health.pct)}%</span>
                </div>
              </td>
              <td class="td-muted">${fmtDate(p.estCompleteDate)}</td>
              <td>${statusBadge(p.status)}</td>
              <td onclick="event.stopPropagation()">
                <button class="btn-icon" onclick="openEditProjectModal('${p.id}')">
                  <svg viewBox="0 0 20 20"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg>
                </button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function filterProjects(q) {
  const all = DB.projects.list();
  const clients = DB.clients.list();
  const filtered = q
    ? all.filter(p => p.name.toLowerCase().includes(q.toLowerCase()) ||
                      (p.address || '').toLowerCase().includes(q.toLowerCase()))
    : all;
  document.getElementById('projects-list').innerHTML = renderProjectsList(filtered, clients);
}

// --- Project Detail ---
function renderProjectDetail(id) {
  const p = DB.projects.get(id);
  if (!p) { renderProjects(); return; }
  const client = p.clientId ? DB.clients.get(p.clientId) : null;

  const html = `
    <div class="page-header">
      <div>
        <div style="margin-bottom:6px;">
          <button class="btn btn-ghost btn-sm" onclick="renderProjects()" style="min-height:44px;padding:0 12px;font-size:.78rem;">
            ← All Projects
          </button>
        </div>
        <h1 class="page-title">${esc(p.name)}</h1>
        <p class="page-subtitle">${client ? esc(client.name) + ' · ' : ''}${esc(p.address || '')} · ${fmtSqft(p.sqft)} · ${specLabel(p.specLevel)}</p>
      </div>
      <div class="page-actions">
        ${statusBadge(p.status)}
        <button class="btn btn-secondary" onclick="openEditProjectModal('${p.id}')">Edit</button>
      </div>
    </div>

    <!-- Phase Track -->
    <div class="card mb-24">
      <div class="card-body" id="phase-track-wrap" style="padding:16px 20px;"></div>
    </div>

    <!-- Tabs -->
    <div class="tab-bar">
      <button class="tab-btn ${projectTab==='overview'?'active':''}"  onclick="setProjectTab('overview','${id}')">Overview</button>
      <button class="tab-btn ${projectTab==='tasks'?'active':''}"     onclick="setProjectTab('tasks','${id}')">Tasks</button>
      <button class="tab-btn ${projectTab==='logs'?'active':''}"      onclick="setProjectTab('logs','${id}')">Daily Logs</button>
      <button class="tab-btn ${projectTab==='selections'?'active':''}" onclick="setProjectTab('selections','${id}')">Selections</button>
      <button class="tab-btn ${projectTab==='changes'?'active':''}"   onclick="setProjectTab('changes','${id}')">Change Orders</button>
      <button class="tab-btn ${projectTab==='budget'?'active':''}"    onclick="setProjectTab('budget','${id}')">Budget</button>
    </div>

    <div id="project-tab-content"></div>
  `;
  document.getElementById('page-content').innerHTML = html;
  renderPhaseTrack(p.phase, document.getElementById('phase-track-wrap'));
  renderProjectTab(id, projectTab);
}

function setProjectTab(tab, id) {
  projectTab = tab;
  $$('.tab-btn').forEach(b => b.classList.toggle('active', b.textContent.toLowerCase().replace(' ','_') === tab || b.getAttribute('onclick').includes(`'${tab}'`)));
  renderProjectTab(id, tab);
}

function renderProjectTab(id, tab) {
  const container = document.getElementById('project-tab-content');
  if (!container) return;
  switch(tab) {
    case 'overview':   container.innerHTML = renderProjectOverview(id); break;
    case 'tasks':      container.innerHTML = renderProjectTasks(id); break;
    case 'logs':       container.innerHTML = renderProjectLogs(id); break;
    case 'selections': container.innerHTML = renderProjectSelections(id); break;
    case 'changes':    container.innerHTML = renderProjectChanges(id); break;
    case 'budget':     container.innerHTML = renderProjectBudget(id); break;
  }
}

// --- Overview Tab ---
function renderProjectOverview(id) {
  const p = DB.projects.get(id);
  const client = p.clientId ? DB.clients.get(p.clientId) : null;
  const cos = DB.changeOrders.list(id);
  const approvedCOs = cos.filter(c => c.status === 'approved').reduce((s, c) => s + (c.amount||0), 0);
  const health = budgetHealth(p.budgetSpent, p.budgetTotal);

  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><span class="card-title">Project Details</span></div>
        <div class="card-body">
          <table style="width:100%;font-size:.82rem;">
            <tr><td class="td-muted" style="padding:6px 0;width:130px;">Address</td><td>${esc(p.address||'—')}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Sq. Footage</td><td>${fmtSqft(p.sqft)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Spec Level</td><td>${specLabel(p.specLevel)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Stories</td><td>${p.stories || 1}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Start Date</td><td>${fmtDate(p.startDate)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Est. Complete</td><td>${fmtDate(p.estCompleteDate)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Contract</td><td style="font-weight:500;">${fmt$(p.contractAmount)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Approved COs</td><td>${fmt$(approvedCOs)}</td></tr>
          </table>
          ${p.notes ? `<div class="divider"></div><div class="text-small text-muted">${esc(p.notes)}</div>` : ''}
        </div>
      </div>

      <div>
        <div class="card mb-16">
          <div class="card-header">
            <span class="card-title">Budget Health</span>
            <button class="btn btn-ghost btn-sm" onclick="App.nav('invoices',{projectId:'${p.id}'})">Invoices →</button>
          </div>
          <div class="card-body">
            <div class="flex-between mb-8">
              <span class="text-small text-muted">Spent</span>
              <span style="font-weight:500;font-size:.88rem;">${fmt$(p.budgetSpent)} / ${fmt$(p.budgetTotal)}</span>
            </div>
            <div class="progress-wrap" style="height:10px;margin-bottom:8px;">
              <div class="progress-bar ${health.cls}" style="width:${health.pct}%"></div>
            </div>
            <div class="flex-between">
              <span class="text-small text-muted">${Math.round(health.pct)}% used</span>
              <span class="text-small text-muted">${fmt$(p.budgetTotal - p.budgetSpent)} remaining</span>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">Client</span>
            ${client ? `<button class="btn btn-ghost btn-sm" onclick="App.nav('clients');setTimeout(()=>openClientPortal('${p.clientId}'),50)">View Portal</button>` : ''}
          </div>
          <div class="card-body">
            ${client ? `
              <div style="font-weight:500;margin-bottom:4px;">${esc(client.name)}</div>
              <div class="text-small text-muted mb-8">${esc(client.email||'')}</div>
              <div class="text-small text-muted">${esc(client.phone||'')}</div>
              ${client.notes ? `<div class="divider"></div><div class="text-small text-muted">${esc(client.notes)}</div>` : ''}
            ` : '<div class="text-muted text-small">No client linked.</div>'}
          </div>
        </div>
      </div>
    </div>
  `;
}

// --- Tasks Tab ---
function renderProjectTasks(id) {
  const tasks = DB.tasks.list(id);
  const open   = tasks.filter(t => !t.done);
  const done   = tasks.filter(t => t.done);

  return `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Tasks (${open.length} open)</span>
        <button class="btn btn-primary btn-sm" onclick="openAddTaskModal('${id}')">+ Add Task</button>
      </div>
      <div class="card-body" style="padding:0;">
        ${tasks.length === 0
          ? `<div class="empty-state" style="padding:40px;"><div class="empty-state-title">No tasks yet</div><p>Add tasks to track work on this project.</p></div>`
          : `
            ${open.map(t => taskRow(t, id)).join('')}
            ${done.length > 0 ? `
              <div style="padding:10px 20px;background:var(--cream-dark);font-size:.72rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--stone);">
                Completed (${done.length})
              </div>
              ${done.map(t => taskRow(t, id)).join('')}
            ` : ''}
          `
        }
      </div>
    </div>
  `;
}

function taskRow(t, projectId) {
  return `
    <div class="checklist-item" style="padding:12px 20px;">
      <input type="checkbox" class="checklist-cb" ${t.done ? 'checked' : ''}
        onchange="toggleTaskInProject('${t.id}', this.checked, '${projectId}')">
      <div class="flex-1">
        <div class="checklist-text ${t.done ? 'done' : ''}">${esc(t.text)}</div>
        ${t.due ? `<div class="text-small text-muted mt-4">Due ${fmtDate(t.due)}</div>` : ''}
      </div>
      <button class="btn-icon" style="border:none;" onclick="deleteTaskInProject('${t.id}','${projectId}')">
        <svg viewBox="0 0 20 20" style="width:13px;height:13px;"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
      </button>
    </div>`;
}

function toggleTaskInProject(taskId, done, projectId) {
  DB.tasks.update(taskId, { done });
  renderProjectTab(projectId, 'tasks');
}

function deleteTaskInProject(taskId, projectId) {
  DB.tasks.delete(taskId);
  renderProjectTab(projectId, 'tasks');
  toast('Task removed');
}

function openAddTaskModal(projectId) {
  openModal('Add Task', `
    <div class="form-group"><label>Task Description</label><input type="text" id="task-text" placeholder="e.g. Order roofing materials"></div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Due Date</label><input type="date" id="task-due"></div>
      <div class="form-group"><label>Phase</label>
        <select id="task-phase">
          ${PHASES.map(p => `<option value="${p.key}">${p.label}</option>`).join('')}
        </select>
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveNewTask('${projectId}')">Add Task</button>
  `);
}

function saveNewTask(projectId) {
  const text = document.getElementById('task-text').value.trim();
  if (!text) { toast('Enter a task description', 'error'); return; }
  DB.tasks.add({
    projectId,
    text,
    due: document.getElementById('task-due').value,
    phase: document.getElementById('task-phase').value,
    done: false,
  });
  DB.activity.add({ text: `Task added: "${text}"`, projectId });
  closeModal();
  renderProjectTab(projectId, 'tasks');
  toast('Task added');
}

// --- Daily Logs Tab ---
function renderProjectLogs(id) {
  const logs = DB.dailyLogs.list(id).sort((a,b) => b.date.localeCompare(a.date));

  return `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Daily Logs</span>
        <button class="btn btn-primary btn-sm" onclick="openAddLogModal('${id}')">+ Add Log</button>
      </div>
      <div class="card-body" style="padding:0;">
        ${logs.length === 0
          ? `<div class="empty-state" style="padding:40px;"><div class="empty-state-title">No logs yet</div><p>Document daily site progress here.</p></div>`
          : logs.map(l => `
              <div style="padding:16px 20px;border-bottom:1px solid var(--cream-dark);">
                <div class="flex-between mb-8">
                  <div style="font-weight:600;font-size:.9rem;color:var(--brown);">${fmtDate(l.date)}</div>
                  <div class="text-small text-muted">${esc(l.weather||'')}</div>
                </div>
                ${l.crew ? `<div class="text-small text-muted mb-8">Crew: ${esc(l.crew)}</div>` : ''}
                ${l.progress ? `<div style="font-size:.85rem;color:var(--brown);margin-bottom:8px;">${esc(l.progress)}</div>` : ''}
                ${l.issues ? `<div style="font-size:.82rem;color:var(--warning);background:var(--warning-bg);padding:8px 12px;border-radius:var(--radius-sm);">⚠ ${esc(l.issues)}</div>` : ''}
                <div class="mt-8">
                  <button class="btn btn-ghost btn-sm" style="font-size:.72rem;padding:4px 8px;color:var(--danger);" onclick="deleteLog('${l.id}','${id}')">Delete</button>
                </div>
              </div>`).join('')
        }
      </div>
    </div>`;
}

function openAddLogModal(projectId) {
  const today = new Date().toISOString().split('T')[0];
  openModal('Add Daily Log', `
    <div class="form-row form-row-2">
      <div class="form-group"><label>Date</label><input type="date" id="log-date" value="${today}"></div>
      <div class="form-group"><label>Weather</label><input type="text" id="log-weather" placeholder="e.g. Clear, 98°F"></div>
    </div>
    <div class="form-group"><label>Crew on Site</label><input type="text" id="log-crew" placeholder="e.g. 8 framers, 2 laborers"></div>
    <div class="form-group"><label>Progress Notes</label><textarea id="log-progress" rows="4" placeholder="What was accomplished today?"></textarea></div>
    <div class="form-group"><label>Issues / Delays</label><textarea id="log-issues" rows="2" placeholder="Any problems, material delays, RFIs…"></textarea></div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveLog('${projectId}')">Save Log</button>
  `);
}

function saveLog(projectId) {
  const date = document.getElementById('log-date').value;
  if (!date) { toast('Select a date', 'error'); return; }
  DB.dailyLogs.add({
    projectId,
    date,
    weather:  document.getElementById('log-weather').value,
    crew:     document.getElementById('log-crew').value,
    progress: document.getElementById('log-progress').value,
    issues:   document.getElementById('log-issues').value,
  });
  DB.activity.add({ text: `Daily log added for ${fmtDate(date)}`, projectId });
  closeModal();
  renderProjectTab(projectId, 'logs');
  toast('Log saved');
}

function deleteLog(logId, projectId) {
  DB.dailyLogs.delete(logId);
  renderProjectTab(projectId, 'logs');
  toast('Log deleted');
}

// --- Selections Tab ---
function renderProjectSelections(id) {
  const selections = DB.selections.list(id);
  const categories = [...new Set(selections.map(s => s.category))];
  const pending = selections.filter(s => s.status === 'pending').length;

  return `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Selections Board</span>
        <div class="flex-center gap-8">
          ${pending > 0 ? `<span class="badge badge-yellow">${pending} pending</span>` : ''}
          <button class="btn btn-primary btn-sm" onclick="openAddSelectionModal('${id}')">+ Add Item</button>
        </div>
      </div>
      <div class="card-body" style="padding:0 20px;">
        ${categories.length === 0
          ? `<div class="empty-state" style="padding:40px 0;"><div class="empty-state-title">No selections yet</div><p>Track client selections for finishes, fixtures, and materials.</p></div>`
          : categories.map(cat => {
              const items = selections.filter(s => s.category === cat);
              return `
                <div class="selection-category" style="padding-top:16px;">
                  <div class="selection-category-title">${esc(cat)}</div>
                  ${items.map(s => `
                    <div class="selection-item">
                      <div class="selection-name">${esc(s.item)}</div>
                      <div class="selection-value text-muted">${esc(s.value||'—')}</div>
                      <div class="selection-status">${statusBadge(s.status)}</div>
                      <button class="btn-icon" style="border:none;" onclick="cycleSelectionStatus('${s.id}','${id}')">
                        <svg viewBox="0 0 20 20" style="width:13px;height:13px;"><path fill-rule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clip-rule="evenodd"/></svg>
                      </button>
                    </div>`).join('')}
                </div>`;
            }).join('')
        }
      </div>
    </div>`;
}

function cycleSelectionStatus(selId, projectId) {
  const s = DB.selections.list(projectId).find(x => x.id === selId);
  if (!s) return;
  const next = { pending: 'confirmed', confirmed: 'pending' }[s.status] || 'pending';
  DB.selections.update(selId, { status: next });
  renderProjectTab(projectId, 'selections');
}

function openAddSelectionModal(projectId) {
  openModal('Add Selection', `
    <div class="form-group"><label>Category</label>
      <select id="sel-cat">
        <option value="Flooring">Flooring</option>
        <option value="Tile">Tile</option>
        <option value="Cabinets">Cabinets</option>
        <option value="Countertops">Countertops</option>
        <option value="Plumbing">Plumbing Fixtures</option>
        <option value="Lighting">Lighting</option>
        <option value="Hardware">Hardware</option>
        <option value="Paint">Paint</option>
        <option value="Appliances">Appliances</option>
        <option value="Doors">Interior Doors</option>
        <option value="Exterior">Exterior</option>
        <option value="Other">Other</option>
      </select>
    </div>
    <div class="form-group"><label>Item Name</label><input type="text" id="sel-item" placeholder="e.g. Kitchen countertop"></div>
    <div class="form-group"><label>Selection / Description</label><input type="text" id="sel-value" placeholder="e.g. Calacatta Borghini, 3cm slab"></div>
    <div class="form-group"><label>Status</label>
      <select id="sel-status">
        <option value="pending">Pending</option>
        <option value="confirmed">Confirmed</option>
      </select>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveSelection('${projectId}')">Add Item</button>
  `);
}

function saveSelection(projectId) {
  const item = document.getElementById('sel-item').value.trim();
  if (!item) { toast('Enter item name', 'error'); return; }
  DB.selections.add({
    projectId,
    category: document.getElementById('sel-cat').value,
    item,
    value: document.getElementById('sel-value').value,
    status: document.getElementById('sel-status').value,
  });
  closeModal();
  renderProjectTab(projectId, 'selections');
  toast('Selection added');
}

// --- Change Orders Tab ---
function renderProjectChanges(id) {
  const cos = DB.changeOrders.list(id);
  const approvedTotal = cos.filter(c => c.status === 'approved').reduce((s,c) => s + (c.amount||0), 0);

  return `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Change Orders</span>
        <div class="flex-center gap-8">
          ${approvedTotal > 0 ? `<span class="text-small text-muted">+${fmt$(approvedTotal)} approved</span>` : ''}
          <button class="btn btn-primary btn-sm" onclick="openAddCOModal('${id}')">+ New CO</button>
        </div>
      </div>
      <div style="overflow-x:auto;">
        ${cos.length === 0
          ? `<div class="empty-state" style="padding:40px;"><div class="empty-state-title">No change orders</div><p>Track additions or changes to the original scope.</p></div>`
          : `<table>
              <thead><tr><th>CO #</th><th>Date</th><th>Description</th><th>Amount</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${cos.map(c => `
                  <tr>
                    <td style="font-weight:500;">CO-${String(c.number).padStart(3,'0')}</td>
                    <td class="td-muted">${fmtDate(c.date)}</td>
                    <td>${esc(c.description)}</td>
                    <td class="td-mono" style="font-weight:500;">${fmt$(c.amount)}</td>
                    <td>${statusBadge(c.status)}</td>
                    <td>
                      <div class="flex-center gap-8">
                        ${c.status === 'pending' ? `
                          <button class="btn btn-sm btn-secondary" onclick="approveCO('${c.id}','${id}')">Approve</button>
                          <button class="btn btn-sm btn-ghost" style="color:var(--danger);" onclick="rejectCO('${c.id}','${id}')">Reject</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>`
        }
      </div>
    </div>`;
}

function openAddCOModal(projectId) {
  const cos = DB.changeOrders.list(projectId);
  const nextNum = (cos.length > 0 ? Math.max(...cos.map(c => c.number || 0)) : 0) + 1;
  const today = new Date().toISOString().split('T')[0];

  openModal('New Change Order', `
    <div class="form-row form-row-2">
      <div class="form-group"><label>CO Number</label><input type="number" id="co-num" value="${nextNum}"></div>
      <div class="form-group"><label>Date</label><input type="date" id="co-date" value="${today}"></div>
    </div>
    <div class="form-group"><label>Description</label><textarea id="co-desc" rows="3" placeholder="Describe the change in scope…"></textarea></div>
    <div class="form-group"><label>Amount ($)</label><input type="number" id="co-amount" placeholder="0.00" step="100"></div>
    <div class="form-group"><label>Status</label>
      <select id="co-status"><option value="pending">Pending</option><option value="approved">Approved</option></select>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveCO('${projectId}')">Save Change Order</button>
  `);
}

function saveCO(projectId) {
  const desc = document.getElementById('co-desc').value.trim();
  if (!desc) { toast('Enter a description', 'error'); return; }
  const co = DB.changeOrders.add({
    projectId,
    number: parseInt(document.getElementById('co-num').value) || 1,
    date: document.getElementById('co-date').value,
    description: desc,
    amount: parseFloat(document.getElementById('co-amount').value) || 0,
    status: document.getElementById('co-status').value,
  });
  DB.activity.add({ text: `Change order #${co.number} added: ${desc.slice(0,40)}`, projectId });
  closeModal();
  renderProjectTab(projectId, 'changes');
  toast('Change order saved');
}

function approveCO(coId, projectId) {
  DB.changeOrders.update(coId, { status: 'approved' });
  renderProjectTab(projectId, 'changes');
  toast('Change order approved');
}

function rejectCO(coId, projectId) {
  DB.changeOrders.update(coId, { status: 'rejected' });
  renderProjectTab(projectId, 'changes');
  toast('Change order rejected');
}

// --- Budget Tab (within project) ---
function renderProjectBudget(id) {
  const p = DB.projects.get(id);
  const cos = DB.changeOrders.list(id);
  const approvedCOs = cos.filter(c => c.status === 'approved').reduce((s,c) => s + (c.amount||0), 0);
  const revisedContract = (p.contractAmount||0) + approvedCOs;

  const cats = EstimatorEngine.CATEGORIES;
  // Build budget allocation using awarded bids + invoices (real data preferred)
  const awardedBids   = DB.bidPackages.list(id).filter(bp => bp.status === 'awarded');
  const projectInvs   = typeof InvoiceDB !== 'undefined' ? InvoiceDB.list(id) : [];
  const paidInvTotal  = projectInvs.filter(i => i.status === 'paid').reduce((s,i) => s + (i.amount||0), 0);

  const catHtml = cats.map(c => {
    // Budget = project total × base weight (estimated allocation)
    const budget = Math.round((p.budgetTotal||0) * c.baseWeight);
    // Find an awarded bid for this category if one exists
    const matchedBid = awardedBids.find(bp => {
      const trade = (bp.trade||'').toLowerCase();
      return trade.includes(c.key) || (c.label||'').toLowerCase().includes(trade.split(' ')[0]);
    });
    const bidAmount = matchedBid ? (matchedBid.acceptedAmount || 0) : 0;
    // Show bid amount if we have it, otherwise proportional budget note
    const displayBudget = bidAmount || budget;
    const pct = displayBudget ? Math.min(((bidAmount ? 0 : 0) / displayBudget) * 100, 100) : 0;
    return `
      <div class="budget-bar-row">
        <div class="budget-bar-label">${c.label}</div>
        <div class="budget-bar-track"><div class="budget-bar-fill" style="width:${pct}%"></div></div>
        <div class="budget-bar-numbers">${bidAmount ? fmt$(bidAmount, true) : '<span style="color:var(--stone-light);font-size:.7rem;">~' + fmt$(budget, true) + '</span>'}</div>
      </div>`;
  }).join('');

  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><span class="card-title">Contract Summary</span></div>
        <div class="card-body">
          <table style="width:100%;font-size:.82rem;">
            <tr><td class="td-muted" style="padding:6px 0;">Original Contract</td><td style="text-align:right;font-weight:500;">${fmt$(p.contractAmount)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Approved Change Orders</td><td style="text-align:right;color:var(--success);font-weight:500;">+${fmt$(approvedCOs)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;border-top:1px solid var(--sand);padding-top:12px;">Revised Contract</td><td style="text-align:right;font-size:1rem;font-weight:600;border-top:1px solid var(--sand);padding-top:12px;">${fmt$(revisedContract)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;padding-top:16px;">Total Budget</td><td style="text-align:right;font-weight:500;padding-top:16px;">${fmt$(p.budgetTotal)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Budget Spent</td><td style="text-align:right;font-weight:500;">${fmt$(p.budgetSpent)}</td></tr>
            <tr><td class="td-muted" style="padding:6px 0;">Remaining</td><td style="text-align:right;font-weight:600;color:${(p.budgetTotal-p.budgetSpent) < 0 ? 'var(--danger)' : 'var(--success)'};">${fmt$(p.budgetTotal - p.budgetSpent)}</td></tr>
          </table>
          <div class="divider"></div>
          <div class="flex-between">
            <span class="text-small text-muted">Gross Margin (est.)</span>
            <span style="font-weight:500;color:var(--success);">${fmt$(revisedContract - p.budgetTotal)} (${p.budgetTotal ? Math.round(((revisedContract - p.budgetTotal)/revisedContract)*100) : 0}%)</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Update Budget</span></div>
        <div class="card-body">
          <div class="form-group">
            <label>Budget Total ($)</label>
            <input type="number" id="upd-budget-total" value="${p.budgetTotal||''}" placeholder="0">
          </div>
          <div class="form-group">
            <label>Budget Spent To Date ($)</label>
            <input type="number" id="upd-budget-spent" value="${p.budgetSpent||''}" placeholder="0">
          </div>
          <div class="form-group">
            <label>Contract Amount ($)</label>
            <input type="number" id="upd-contract" value="${p.contractAmount||''}" placeholder="0">
          </div>
          <button class="btn btn-primary w-full" onclick="updateProjectBudget('${id}')">Update</button>
        </div>
      </div>
    </div>

    <div class="card mt-16">
      <div class="card-header">
        <span class="card-title">Budget by Trade</span>
        <span class="text-small text-muted">Bold = awarded bid · Light = estimated allocation</span>
      </div>
      <div class="card-body">${catHtml}</div>
    </div>
  `;
}

function updateProjectBudget(id) {
  DB.projects.update(id, {
    budgetTotal:    parseFloat(document.getElementById('upd-budget-total').value) || 0,
    budgetSpent:    parseFloat(document.getElementById('upd-budget-spent').value) || 0,
    contractAmount: parseFloat(document.getElementById('upd-contract').value) || 0,
  });
  renderProjectTab(id, 'budget');
  toast('Budget updated');
}

// --- New / Edit Project Modal ---
function openNewProjectModal() {
  showProjectModal(null);
}

function openEditProjectModal(id) {
  showProjectModal(DB.projects.get(id));
}

function showProjectModal(p) {
  const clients = DB.clients.list();
  const isEdit  = !!p;
  const today   = new Date().toISOString().split('T')[0];

  openModal(isEdit ? 'Edit Project' : 'New Project', `
    <div class="form-group"><label>Project Name</label>
      <input type="text" id="pm-name" value="${p ? esc(p.name) : ''}" placeholder="e.g. Anderson — Gilbert Residence">
    </div>
    <div class="form-group"><label>Client</label>
      <select id="pm-client">
        <option value="">No client</option>
        ${clients.map(c => `<option value="${c.id}" ${p && p.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-group"><label>Address</label>
      <input type="text" id="pm-address" value="${p ? esc(p.address||'') : ''}" placeholder="Full address or lot description">
    </div>
    <div class="form-row form-row-3">
      <div class="form-group"><label>Sq. Footage</label><input type="number" id="pm-sqft" value="${p ? p.sqft||'' : ''}" placeholder="0"></div>
      <div class="form-group"><label>Spec Level</label>
        <select id="pm-spec">
          ${['budget','standard','premium','luxury'].map(s => `<option value="${s}" ${p && p.specLevel===s ? 'selected' : ''}>${specLabel(s)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>Stories</label>
        <select id="pm-stories">
          <option value="1" ${!p || p.stories==1 ? 'selected' : ''}>1 Story</option>
          <option value="2" ${p && p.stories==2 ? 'selected' : ''}>2 Story</option>
        </select>
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Contract Amount ($)</label><input type="number" id="pm-contract" value="${p ? p.contractAmount||'' : ''}" placeholder="0"></div>
      <div class="form-group"><label>Budget Total ($)</label><input type="number" id="pm-budget" value="${p ? p.budgetTotal||'' : ''}" placeholder="0"></div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Start Date</label><input type="date" id="pm-start" value="${p ? p.startDate||'' : today}"></div>
      <div class="form-group"><label>Est. Complete</label><input type="date" id="pm-end" value="${p ? p.estCompleteDate||'' : ''}"></div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Current Phase</label>
        <select id="pm-phase">
          ${PHASES.map(ph => `<option value="${ph.key}" ${p && p.phase===ph.key ? 'selected' : ''}>${ph.label}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>Status</label>
        <select id="pm-status">
          ${['active','pending','complete','on_hold','cancelled'].map(s => `<option value="${s}" ${p && p.status===s ? 'selected' : ''}>${statusBadge(s).replace(/<[^>]+>/g,'')}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group"><label>Notes</label><textarea id="pm-notes" rows="3" placeholder="Internal notes about this project…">${p ? esc(p.notes||'') : ''}</textarea></div>
  `, `
    ${isEdit ? `<button class="btn btn-ghost" style="color:var(--danger);margin-right:auto;" onclick="deleteProject('${p.id}')">Delete</button>` : ''}
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveProject(${isEdit ? `'${p.id}'` : 'null'})">${isEdit ? 'Save Changes' : 'Create Project'}</button>
  `);
}

function saveProject(id) {
  const data = {
    name:           document.getElementById('pm-name').value.trim(),
    clientId:       document.getElementById('pm-client').value,
    address:        document.getElementById('pm-address').value.trim(),
    sqft:           parseFloat(document.getElementById('pm-sqft').value) || 0,
    specLevel:      document.getElementById('pm-spec').value,
    stories:        parseInt(document.getElementById('pm-stories').value) || 1,
    contractAmount: parseFloat(document.getElementById('pm-contract').value) || 0,
    budgetTotal:    parseFloat(document.getElementById('pm-budget').value) || 0,
    startDate:      document.getElementById('pm-start').value,
    estCompleteDate:document.getElementById('pm-end').value,
    phase:          document.getElementById('pm-phase').value,
    status:         document.getElementById('pm-status').value,
    notes:          document.getElementById('pm-notes').value,
  };
  if (!data.name) { toast('Enter a project name', 'error'); return; }

  if (id) {
    DB.projects.update(id, data);
    DB.activity.add({ text: `Project updated: ${data.name}`, projectId: id });
    toast('Project saved');
    closeModal();
    renderProjectDetail(id);
  } else {
    const proj = DB.projects.add(data);
    DB.activity.add({ text: `New project created: ${data.name}`, projectId: proj.id });
    toast('Project created');
    closeModal();
    renderProjectDetail(proj.id);
  }
}

function deleteProject(id) {
  const p = DB.projects.get(id);
  confirmAction(`Delete "${p.name}"? This cannot be undone.`, () => {
    DB.projects.delete(id);
    toast('Project deleted');
    renderProjects();
  });
}
