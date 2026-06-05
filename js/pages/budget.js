/* ============================================================
   Budget & Financials Page
   ============================================================ */

function renderBudget() {
  const projects = DB.projects.list().filter(p => p.status !== 'cancelled');
  const allCOs   = DB.changeOrders.listAll();

  const totalContract  = projects.reduce((s,p) => s + (p.contractAmount||0), 0);
  const totalBudget    = projects.reduce((s,p) => s + (p.budgetTotal||0), 0);
  const totalSpent     = projects.reduce((s,p) => s + (p.budgetSpent||0), 0);
  const approvedCOs    = allCOs.filter(c=>c.status==='approved').reduce((s,c)=>s+(c.amount||0),0);
  const pendingCOs     = allCOs.filter(c=>c.status==='pending').reduce((s,c)=>s+(c.amount||0),0);
  const grossProfit    = totalContract + approvedCOs - totalBudget;
  const grossMarginPct = totalContract > 0 ? Math.round((grossProfit / (totalContract + approvedCOs)) * 100) : 0;

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Budget & Financials</h1>
        <p class="page-subtitle">Company-wide financial summary across all active projects</p>
      </div>
    </div>

    <!-- Summary stats -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Total Under Contract</div>
        <div class="stat-value">${fmt$(totalContract, true)}</div>
        <div class="stat-delta">+${fmt$(approvedCOs, true)} in COs</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Budget</div>
        <div class="stat-value">${fmt$(totalBudget, true)}</div>
        <div class="stat-delta">${fmt$(totalSpent, true)} spent</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Gross Profit (est.)</div>
        <div class="stat-value" style="color:${grossProfit < 0 ? 'var(--danger)' : 'var(--success)'};">${fmt$(grossProfit, true)}</div>
        <div class="stat-delta ${grossMarginPct >= 15 ? 'up' : grossMarginPct < 10 ? 'down' : ''}">${grossMarginPct}% margin</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Pending COs</div>
        <div class="stat-value" style="color:var(--warning);">${fmt$(pendingCOs, true)}</div>
        <div class="stat-delta">${allCOs.filter(c=>c.status==='pending').length} awaiting approval</div>
      </div>
    </div>

    <!-- Per-project breakdown -->
    <div class="section-label">Project Financials</div>
    <div class="table-wrap mb-24">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Contract</th>
            <th>Approved COs</th>
            <th>Revised Contract</th>
            <th>Budget</th>
            <th>Spent</th>
            <th>Remaining</th>
            <th>Margin</th>
          </tr>
        </thead>
        <tbody>
          ${projects.map(p => {
            const projectCOs = allCOs.filter(c => c.projectId === p.id && c.status === 'approved');
            const coTotal = projectCOs.reduce((s,c) => s + (c.amount||0), 0);
            const revised = (p.contractAmount||0) + coTotal;
            const remaining = (p.budgetTotal||0) - (p.budgetSpent||0);
            const margin  = revised > 0 ? Math.round(((revised - (p.budgetTotal||0)) / revised) * 100) : 0;
            const health  = budgetHealth(p.budgetSpent, p.budgetTotal);
            return `<tr onclick="App.openProject('${p.id}')" style="cursor:pointer;">
              <td>
                <div style="font-weight:500;">${esc(p.name)}</div>
                <div class="text-small td-muted">${statusBadge(p.status)}</div>
              </td>
              <td class="td-mono">${fmt$(p.contractAmount)}</td>
              <td class="td-mono" style="color:${coTotal > 0 ? 'var(--success)' : 'var(--stone)'};">${coTotal > 0 ? '+' : ''}${fmt$(coTotal)}</td>
              <td class="td-mono" style="font-weight:500;">${fmt$(revised)}</td>
              <td class="td-mono">${fmt$(p.budgetTotal)}</td>
              <td>
                <div class="td-mono">${fmt$(p.budgetSpent)}</div>
                <div class="progress-wrap" style="margin-top:4px;"><div class="progress-bar ${health.cls}" style="width:${health.pct}%"></div></div>
              </td>
              <td class="td-mono" style="color:${remaining < 0 ? 'var(--danger)' : 'var(--success)'};">${fmt$(remaining)}</td>
              <td style="font-weight:500;color:${margin >= 15 ? 'var(--success)' : margin < 10 ? 'var(--danger)' : 'var(--warning)'};">${margin}%</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>

    <!-- Change Orders -->
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <span class="card-title">All Change Orders</span>
          <span class="badge badge-yellow">${allCOs.filter(c=>c.status==='pending').length} pending</span>
        </div>
        <div style="overflow-x:auto;">
          ${allCOs.length === 0
            ? `<div class="empty-state" style="padding:30px;"><p>No change orders across any project.</p></div>`
            : `<table>
                <thead><tr><th>Project</th><th>CO #</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  ${allCOs.sort((a,b) => b.createdAt?.localeCompare(a.createdAt||'')).map(c => {
                    const proj = DB.projects.get(c.projectId);
                    return `<tr onclick="App.openProject('${c.projectId}')" style="cursor:pointer;">
                      <td class="text-small">${proj ? esc(proj.name.split('—')[0].trim()) : '—'}</td>
                      <td>CO-${String(c.number||1).padStart(3,'0')}</td>
                      <td class="td-mono">${fmt$(c.amount)}</td>
                      <td>${statusBadge(c.status)}</td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>`
          }
        </div>
      </div>

      <!-- Draw Schedule Tool -->
      <div class="card">
        <div class="card-header"><span class="card-title">Draw Schedule Builder</span></div>
        <div class="card-body">
          <div class="form-group">
            <label>Select Project</label>
            <select id="draw-project">
              <option value="">Pick a project…</option>
              ${projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Draw Structure</label>
            <select id="draw-structure">
              <option value="5draw">5-Draw Standard</option>
              <option value="6draw">6-Draw</option>
              <option value="10draw">10-Draw (Draw per Phase)</option>
            </select>
          </div>
          <button class="btn btn-primary w-full" onclick="generateDrawSchedule()">Generate Draw Schedule</button>
          <div id="draw-output" style="margin-top:16px;"></div>
        </div>
      </div>
    </div>
  `;
  document.getElementById('page-content').innerHTML = html;
}

function generateDrawSchedule() {
  const projId = document.getElementById('draw-project').value;
  const structure = document.getElementById('draw-structure').value;
  if (!projId) { toast('Select a project', 'error'); return; }

  const p = DB.projects.get(projId);
  const allCOs = DB.changeOrders.list(projId).filter(c=>c.status==='approved');
  const coTotal = allCOs.reduce((s,c)=>s+(c.amount||0),0);
  const total = (p.contractAmount||0) + coTotal;

  const schedules = {
    '5draw': [
      { label: 'Draw 1 — Foundation Complete',    pct: 15 },
      { label: 'Draw 2 — Framing & Roof Complete',pct: 25 },
      { label: 'Draw 3 — MEP Rough-In',            pct: 25 },
      { label: 'Draw 4 — Drywall & Finishes',      pct: 25 },
      { label: 'Draw 5 — Substantial Completion',  pct: 10 },
    ],
    '6draw': [
      { label: 'Draw 1 — Permit & Mobilization',   pct: 10 },
      { label: 'Draw 2 — Foundation',              pct: 15 },
      { label: 'Draw 3 — Framing & Roof',          pct: 20 },
      { label: 'Draw 4 — MEP Rough-In',            pct: 20 },
      { label: 'Draw 5 — Drywall & Finishes',      pct: 25 },
      { label: 'Draw 6 — Final / CO',              pct: 10 },
    ],
    '10draw': PHASES.map((ph, i) => ({ label: `Draw ${i+1} — ${ph.label}`, pct: 10 })),
  };

  const draws = schedules[structure] || schedules['5draw'];
  let running = 0;

  const rows = draws.map((d, i) => {
    const amt = Math.round(total * d.pct / 100);
    running += amt;
    return `<tr>
      <td>Draw ${i+1}</td>
      <td>${esc(d.label.replace(/^Draw \d+ — /, ''))}</td>
      <td style="text-align:right;">${d.pct}%</td>
      <td style="text-align:right;font-weight:500;">${fmt$(amt)}</td>
      <td style="text-align:right;color:var(--stone);">${fmt$(running)}</td>
    </tr>`;
  }).join('');

  document.getElementById('draw-output').innerHTML = `
    <div style="font-size:.78rem;color:var(--stone);margin-bottom:10px;">${esc(p.name)} · ${fmt$(total)} total contract</div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>#</th><th>Milestone</th><th>%</th><th style="text-align:right;">Amount</th><th style="text-align:right;">Running Total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}
