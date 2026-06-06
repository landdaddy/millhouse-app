/* ============================================================
   Schedule Page
   ============================================================ */

function renderSchedule() {
  const projects = DB.projects.list().filter(p => p.status === 'active' || p.status === 'pending');

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Schedule</h1>
        <p class="page-subtitle">Build timeline across all active projects</p>
      </div>
    </div>

    ${projects.length === 0
      ? `<div class="empty-state"><div class="empty-state-title">No active projects</div><p>Create a project to see the schedule.</p></div>`
      : `
        <!-- Timeline overview -->
        <div class="card mb-24">
          <div class="card-header"><span class="card-title">Project Timeline</span></div>
          <div class="card-body" style="overflow-x:auto;">
            ${renderGanttChart(projects)}
          </div>
        </div>

        <!-- Per-project phase schedule -->
        ${projects.map(p => renderProjectScheduleCard(p)).join('')}
      `
    }
  `;
  document.getElementById('page-content').innerHTML = html;
}

function renderGanttChart(projects) {
  if (projects.length === 0) return '';

  // Find date range
  const allDates = projects.flatMap(p => [p.startDate, p.estCompleteDate].filter(Boolean));
  if (allDates.length === 0) return '<p class="text-muted">No dates set.</p>';

  const minDate = new Date(allDates.reduce((a,b) => a < b ? a : b));
  const maxDate = new Date(allDates.reduce((a,b) => a > b ? a : b));
  const totalDays = Math.max((maxDate - minDate) / 86400000, 1);

  const today = new Date();
  const todayPct = Math.max(0, Math.min(100, ((today - minDate) / (maxDate - minDate)) * 100));

  const rows = projects.map(p => {
    if (!p.startDate || !p.estCompleteDate) return '';
    const start = new Date(p.startDate + 'T00:00:00');
    const end   = new Date(p.estCompleteDate + 'T00:00:00');
    const left  = Math.max(0, ((start - minDate) / (maxDate - minDate)) * 100);
    const width = Math.max(2, ((end - start) / (maxDate - minDate)) * 100);
    const curPct = phasePct(p.phase);
    const isDelayed = end < today && p.phase !== 'complete';

    return `
      <div class="gantt-row" style="margin-bottom:6px;">
        <div class="gantt-label">${esc(p.name.split('—')[0].trim())}</div>
        <div class="gantt-track" style="position:relative;">
          <div class="gantt-bar ${isDelayed ? 'delayed' : ''}" style="left:${left}%;width:${width}%;"></div>
          <div style="position:absolute;left:${left + width * curPct/100}%;top:0;bottom:0;width:2px;background:rgba(0,0,0,.3);"></div>
        </div>
        <div style="min-width:120px;font-size:.72rem;color:var(--stone);padding-left:10px;">
          ${fmtDateShort(p.startDate)} – ${fmtDateShort(p.estCompleteDate)}
        </div>
      </div>`;
  }).join('');

  // Month labels
  const months = [];
  const cur = new Date(minDate);
  cur.setDate(1);
  while (cur <= maxDate) {
    const pct = ((cur - minDate) / (maxDate - minDate)) * 100;
    months.push({ label: cur.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), pct });
    cur.setMonth(cur.getMonth() + 1);
  }

  return `
    <div style="margin-bottom:8px;position:relative;margin-left:180px;margin-right:130px;">
      <div style="position:relative;height:20px;">
        ${months.map(m => `<div style="position:absolute;left:${m.pct}%;font-size:.68rem;color:var(--stone);transform:translateX(-50%);">${m.label}</div>`).join('')}
        <div style="position:absolute;left:${todayPct}%;top:0;bottom:-200px;width:1px;background:var(--danger);opacity:.4;z-index:1;"></div>
      </div>
    </div>
    <div class="gantt-container" style="margin-top:4px;">
      ${rows}
    </div>
    <div style="margin-top:8px;font-size:.72rem;color:var(--stone);margin-left:180px;">
      <span style="display:inline-block;width:10px;height:10px;background:var(--gold);border-radius:2px;margin-right:4px;"></span>On track
      <span style="display:inline-block;width:10px;height:10px;background:var(--danger);border-radius:2px;margin:0 4px 0 12px;"></span>Delayed
    </div>
  `;
}

function renderProjectScheduleCard(p) {
  const tasks = DB.tasks.list(p.id).filter(t => !t.done && t.due).sort((a,b) => a.due.localeCompare(b.due));
  const curIdx = phaseIndex(p.phase);
  const phasePctVal = phasePct(p.phase);

  return `
    <div class="card mb-16">
      <div class="card-header">
        <div>
          <div class="card-title">${esc(p.name)}</div>
          <div class="text-small text-muted">${fmtDate(p.startDate)} → ${fmtDate(p.estCompleteDate)}</div>
        </div>
        <div class="flex-center gap-8">
          <span class="text-small text-muted">${phasePctVal}% complete</span>
          <button class="btn btn-secondary btn-sm" onclick="openAdvancePhaseModal('${p.id}')">Advance Phase</button>
        </div>
      </div>
      <div class="card-body">
        <!-- Phase track compact -->
        <div style="overflow-x:auto;margin-bottom:16px;" id="sched-phase-${p.id}"></div>

        <!-- Upcoming tasks for this project -->
        ${tasks.length > 0 ? `
          <div class="section-label">Open Tasks</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;">
            ${tasks.slice(0, 8).map(t => {
              const overdue = new Date(t.due) < new Date();
              return `
                <div style="padding:10px 12px;background:${overdue ? 'var(--danger-bg)' : 'var(--cream-dark)'};border-radius:var(--radius-sm);">
                  <div style="font-size:.8rem;font-weight:500;color:${overdue ? 'var(--danger)' : 'var(--brown)'};">${esc(t.text)}</div>
                  <div class="text-small" style="margin-top:4px;color:${overdue ? 'var(--danger)' : 'var(--stone)'};">Due ${fmtDate(t.due)}</div>
                </div>`;
            }).join('')}
          </div>
        ` : '<div class="text-small text-muted">No open tasks with due dates.</div>'}
      </div>
    </div>
  `;
}

// Run after render to populate phase tracks
function initSchedulePhases() {
  DB.projects.list().filter(p => p.status === 'active' || p.status === 'pending').forEach(p => {
    const el = document.getElementById(`sched-phase-${p.id}`);
    if (el) renderPhaseTrack(p.phase, el);
  });
}

function openAdvancePhaseModal(projectId) {
  const p = DB.projects.get(projectId);
  const curIdx = phaseIndex(p.phase);
  const nextPhase = PHASES[curIdx + 1];

  if (!nextPhase) {
    toast('Project is already at final phase', 'error');
    return;
  }

  openModal('Advance Phase', `
    <p style="font-size:.85rem;color:var(--stone);margin-bottom:16px;">Mark the current phase complete and advance to the next.</p>
    <div style="padding:14px;background:var(--cream-dark);border-radius:var(--radius-sm);margin-bottom:16px;">
      <div style="font-size:.75rem;color:var(--stone);margin-bottom:4px;">Current</div>
      <div style="font-weight:500;color:var(--brown);">${phaseLabel(p.phase)}</div>
    </div>
    <div style="text-align:center;font-size:1.2rem;color:var(--stone);margin-bottom:16px;">↓</div>
    <div style="padding:14px;background:var(--success-bg);border-radius:var(--radius-sm);">
      <div style="font-size:.75rem;color:var(--success);margin-bottom:4px;">Next Phase</div>
      <div style="font-weight:500;color:var(--success);">${nextPhase.label}</div>
    </div>
    <div class="form-group mt-16">
      <label>Completion Note (optional)</label>
      <textarea id="phase-note" rows="2" placeholder="Any notes about this phase completion…"></textarea>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="advancePhase('${projectId}', '${nextPhase.key}')">Advance to ${nextPhase.label}</button>
  `);
}

function advancePhase(projectId, nextPhaseKey) {
  const p = DB.projects.get(projectId);
  const note = document.getElementById('phase-note')?.value?.trim();
  DB.projects.update(projectId, { phase: nextPhaseKey });
  DB.activity.add({
    text: `Phase advanced: ${phaseLabel(p.phase)} → ${phaseLabel(nextPhaseKey)}${note ? ': ' + note : ''}`,
    projectId,
  });
  closeModal();
  toast(`Advanced to ${phaseLabel(nextPhaseKey)}`);
  renderSchedule();
  requestAnimationFrame(initSchedulePhases);
}
