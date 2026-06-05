/* ============================================================
   Clients Page
   ============================================================ */

let clientPortalId = null;

function renderClients(portalId = null) {
  if (portalId) {
    renderClientPortal(portalId);
    return;
  }

  const clients  = DB.clients.list();
  const projects = DB.projects.list();

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Clients</h1>
        <p class="page-subtitle">${clients.length} client${clients.length !== 1 ? 's' : ''}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="openClientModal(null)">+ New Client</button>
      </div>
    </div>

    <div id="clients-list">
      ${renderClientsList(clients, projects)}
    </div>
  `;
  document.getElementById('page-content').innerHTML = html;
}

function renderClientsList(clients, projects) {
  if (clients.length === 0) {
    return `<div class="empty-state">
      <div class="empty-state-title">No clients yet</div>
      <p>Add clients and link them to projects.</p>
      <button class="btn btn-primary" onclick="openClientModal(null)">Add Client</button>
    </div>`;
  }

  return `
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px;">
      ${clients.map(c => {
        const clientProjects = projects.filter(p => p.clientId === c.id);
        return `
          <div class="card" style="cursor:pointer;" onclick="openClientModal('${c.id}')">
            <div class="card-body">
              <div class="flex-between mb-8">
                <div style="width:40px;height:40px;background:var(--sand);border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--font-serif);font-size:1.1rem;color:var(--brown);">
                  ${(c.name||'?').charAt(0)}
                </div>
                <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openClientPortal('${c.id}')">
                  Client Portal
                </button>
              </div>
              <div style="font-weight:600;color:var(--brown);margin-bottom:4px;">${esc(c.name)}</div>
              <div class="text-small text-muted mb-4">${esc(c.email||'')}</div>
              <div class="text-small text-muted mb-12">${esc(c.phone||'')}</div>
              ${clientProjects.length > 0
                ? clientProjects.map(p => `
                    <div style="padding:6px 10px;background:var(--cream-dark);border-radius:var(--radius-sm);font-size:.78rem;color:var(--brown);margin-bottom:4px;display:flex;align-items:center;justify-content:space-between;">
                      <span>${esc(p.name)}</span>
                      ${statusBadge(p.status)}
                    </div>`).join('')
                : `<div class="text-small text-muted">No projects linked</div>`
              }
            </div>
          </div>`;
      }).join('')}
    </div>
  `;
}

function openClientModal(id) {
  const c = id ? DB.clients.get(id) : null;
  const isEdit = !!c;

  openModal(isEdit ? 'Edit Client' : 'New Client', `
    <div class="form-group"><label>Full Name / Family Name</label>
      <input type="text" id="cl-name" value="${c ? esc(c.name) : ''}" placeholder="e.g. The Andersen Family">
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Email</label><input type="email" id="cl-email" value="${c ? esc(c.email||'') : ''}" placeholder="email@example.com"></div>
      <div class="form-group"><label>Phone</label><input type="tel" id="cl-phone" value="${c ? esc(c.phone||'') : ''}" placeholder="480.555.0000"></div>
    </div>
    <div class="form-group"><label>Address</label>
      <input type="text" id="cl-address" value="${c ? esc(c.address||'') : ''}" placeholder="Current address">
    </div>
    <div class="form-group"><label>Notes</label>
      <textarea id="cl-notes" rows="3" placeholder="Preferences, communication notes, anything useful…">${c ? esc(c.notes||'') : ''}</textarea>
    </div>
  `, `
    ${isEdit ? `<button class="btn btn-ghost" style="color:var(--danger);margin-right:auto;" onclick="deleteClient('${c.id}')">Delete</button>` : ''}
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveClient(${isEdit ? `'${c.id}'` : 'null'})">${isEdit ? 'Save' : 'Add Client'}</button>
  `);
}

function saveClient(id) {
  const name = document.getElementById('cl-name').value.trim();
  if (!name) { toast('Enter client name', 'error'); return; }
  const data = {
    name,
    email:   document.getElementById('cl-email').value.trim(),
    phone:   document.getElementById('cl-phone').value.trim(),
    address: document.getElementById('cl-address').value.trim(),
    notes:   document.getElementById('cl-notes').value.trim(),
  };
  if (id) {
    DB.clients.update(id, data);
    toast('Client updated');
  } else {
    DB.clients.add(data);
    toast('Client added');
  }
  closeModal();
  renderClients();
}

function deleteClient(id) {
  const c = DB.clients.get(id);
  confirmAction(`Remove "${c.name}"? Their projects will remain but client link will be cleared.`, () => {
    DB.clients.delete(id);
    toast('Client removed');
    closeModal();
    renderClients();
  });
}

// --- Client Portal ---
function openClientPortal(clientId) {
  clientPortalId = clientId;
  renderClientPortal(clientId);
}

function renderClientPortal(clientId) {
  const client   = DB.clients.get(clientId);
  if (!client) { renderClients(); return; }
  const projects = DB.projects.list().filter(p => p.clientId === clientId);

  const html = `
    <div class="page-header">
      <div>
        <button class="btn btn-ghost btn-sm" onclick="renderClients()" style="padding:4px 8px;font-size:.75rem;margin-bottom:6px;">← All Clients</button>
        <h1 class="page-title">Client Portal</h1>
        <p class="page-subtitle">${esc(client.name)}</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-secondary" onclick="printClientPortal()">Print / Share</button>
        <button class="btn btn-ghost btn-sm" onclick="openClientModal('${clientId}')">Edit</button>
      </div>
    </div>

    <!-- Contact bar -->
    <div class="card mb-24" style="padding:16px 20px;">
      <div style="display:flex;gap:24px;flex-wrap:wrap;font-size:.82rem;">
        ${client.email ? `<span>✉ ${esc(client.email)}</span>` : ''}
        ${client.phone ? `<span>☏ ${esc(client.phone)}</span>` : ''}
        ${client.address ? `<span>📍 ${esc(client.address)}</span>` : ''}
      </div>
    </div>

    ${projects.length === 0
      ? `<div class="empty-state"><div class="empty-state-title">No projects linked</div></div>`
      : projects.map(p => renderPortalProject(p)).join('')
    }
  `;
  document.getElementById('page-content').innerHTML = html;
}

function renderPortalProject(p) {
  const selections = DB.selections.list(p.id);
  const logs       = DB.dailyLogs.list(p.id).sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
  const cos        = DB.changeOrders.list(p.id);
  const phasePctVal = phasePct(p.phase);
  const approvedCOs = cos.filter(c=>c.status==='approved').reduce((s,c)=>s+(c.amount||0),0);

  const phaseTrackId = `portal-phase-${p.id}`;

  setTimeout(() => {
    const el = document.getElementById(phaseTrackId);
    if (el) renderPhaseTrack(p.phase, el);
  }, 0);

  return `
    <div class="card mb-24">
      <div class="card-header" style="background:var(--brown);border-radius:var(--radius) var(--radius) 0 0;">
        <span class="card-title" style="color:var(--cream);">${esc(p.name)}</span>
        <span class="badge" style="background:rgba(255,255,255,.15);color:var(--cream);">${phaseLabel(p.phase)}</span>
      </div>

      <div class="card-body">
        <!-- Phase progress -->
        <div class="section-label">Build Progress</div>
        <div id="${phaseTrackId}" style="overflow-x:auto;padding-bottom:8px;"></div>

        <div class="divider"></div>

        <div class="grid-2" style="margin-bottom:16px;">
          <div>
            <div class="stat-label">Contract Amount</div>
            <div style="font-family:var(--font-serif);font-size:1.4rem;color:var(--brown);">${fmt$(p.contractAmount)}</div>
            ${approvedCOs > 0 ? `<div class="text-small text-muted">+${fmt$(approvedCOs)} in change orders</div>` : ''}
          </div>
          <div>
            <div class="stat-label">Est. Completion</div>
            <div style="font-family:var(--font-serif);font-size:1.4rem;color:var(--brown);">${fmtDate(p.estCompleteDate)}</div>
            <div class="text-small text-muted">Started ${fmtDate(p.startDate)}</div>
          </div>
        </div>

        ${logs.length > 0 ? `
          <div class="section-label">Recent Site Updates</div>
          ${logs.map(l => `
            <div style="padding:12px 0;border-bottom:1px solid var(--cream-dark);">
              <div class="flex-between mb-4">
                <strong style="font-size:.85rem;">${fmtDate(l.date)}</strong>
                ${l.weather ? `<span class="text-small text-muted">${esc(l.weather)}</span>` : ''}
              </div>
              ${l.progress ? `<div style="font-size:.85rem;color:var(--brown);">${esc(l.progress)}</div>` : ''}
              ${l.issues ? `<div style="font-size:.78rem;color:var(--warning);margin-top:6px;">Note: ${esc(l.issues)}</div>` : ''}
            </div>`).join('')}
        ` : ''}

        ${selections.length > 0 ? `
          <div class="section-label mt-16">Selections Status</div>
          <div class="flex-between mb-12">
            <span class="text-small text-muted">${selections.filter(s=>s.status==='confirmed').length} confirmed · ${selections.filter(s=>s.status==='pending').length} pending</span>
            <div class="progress-wrap" style="width:120px;"><div class="progress-bar" style="width:${Math.round(selections.filter(s=>s.status==='confirmed').length/selections.length*100)}%"></div></div>
          </div>
          ${[...new Set(selections.map(s=>s.category))].map(cat => `
            <div style="margin-bottom:10px;">
              <div class="text-small text-muted mb-4" style="font-weight:600;">${esc(cat)}</div>
              ${selections.filter(s=>s.category===cat).map(s => `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--cream-dark);font-size:.82rem;">
                  <span style="color:var(--brown);">${esc(s.item)}</span>
                  <div class="flex-center gap-8">
                    <span class="text-muted">${esc(s.value||'—')}</span>
                    ${statusBadge(s.status)}
                  </div>
                </div>`).join('')}
            </div>`).join('')}
        ` : ''}

        ${cos.length > 0 ? `
          <div class="section-label mt-16">Change Orders</div>
          ${cos.map(c => `
            <div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--cream-dark);font-size:.82rem;">
              <span style="color:var(--brown);">CO-${String(c.number||1).padStart(3,'0')} — ${esc(c.description)}</span>
              <div class="flex-center gap-8">
                <span style="font-weight:500;">${fmt$(c.amount)}</span>
                ${statusBadge(c.status)}
              </div>
            </div>`).join('')}
        ` : ''}
      </div>
    </div>
  `;
}

function printClientPortal() {
  window.print();
}
