/* ============================================================
   MILLHOUSE BUILT — Invoice Tracking
   Vendor invoices, payables aging, draw tracking.
   localStorage key: mhb_invoices
   ============================================================ */

/* ================================================================
   LOCAL DATA LAYER
   ================================================================ */

const InvoiceDB = {
  _key: 'mhb_invoices',

  _load() {
    try {
      const v = localStorage.getItem(this._key);
      return v ? JSON.parse(v) : [];
    } catch { return []; }
  },

  _save(list) {
    localStorage.setItem(this._key, JSON.stringify(list));
  },

  list(projectId) {
    const all = this._load();
    return projectId ? all.filter(i => i.projectId === projectId) : all;
  },

  get(id) {
    return this._load().find(i => i.id === id) || null;
  },

  add(inv) {
    const list = this._load();
    inv.id        = inv.id        || uid();
    inv.createdAt = inv.createdAt || now();
    inv.updatedAt = now();
    list.push(inv);
    this._save(list);
    return inv;
  },

  update(id, patch) {
    const list = this._load();
    const idx  = list.findIndex(i => i.id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...patch, updatedAt: now() };
    this._save(list);
    return list[idx];
  },

  delete(id) {
    this._save(this._load().filter(i => i.id !== id));
  },
};

/* ================================================================
   MODULE STATE
   ================================================================ */

let _invProjectFilter = '';
let _invStatusFilter  = '';

/* ================================================================
   MAIN RENDER
   ================================================================ */

function renderInvoices(projectId) {
  if (projectId && projectId !== _invProjectFilter) _invProjectFilter = projectId;
  const projects = DB.projects.list().filter(p => p.status !== 'cancelled');
  const all      = InvoiceDB.list();

  // Apply filters
  let invoices = all;
  if (_invProjectFilter) invoices = invoices.filter(i => i.projectId === _invProjectFilter);
  if (_invStatusFilter)  invoices = invoices.filter(i => i.status === _invStatusFilter);

  // Stats (always from full list, not filtered)
  const totalInvoiced    = all.reduce((s, i) => s + (i.amount || 0), 0);
  const totalPaid        = all.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount || 0), 0);
  const totalOutstanding = all.filter(i => ['received','approved'].includes(i.status)).reduce((s, i) => s + (i.amount || 0), 0);
  const today            = new Date(); today.setHours(0,0,0,0);
  const overdueList      = all.filter(i => ['received','approved'].includes(i.status) && i.dueDate && new Date(i.dueDate + 'T00:00:00') < today);
  const overdueCount     = overdueList.length;

  const projectOptions = projects.map(p =>
    `<option value="${p.id}" ${_invProjectFilter === p.id ? 'selected' : ''}>${esc(p.name)}</option>`
  ).join('');

  const statusOptions = [
    ['received','Received'],
    ['approved','Approved'],
    ['paid','Paid'],
    ['disputed','Disputed'],
    ['voided','Voided'],
  ].map(([v,l]) => `<option value="${v}" ${_invStatusFilter === v ? 'selected' : ''}>${l}</option>`).join('');

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Invoices & Payables</h1>
        <p class="page-subtitle">${all.length} invoice${all.length !== 1 ? 's' : ''} · ${fmt$(totalOutstanding, true)} outstanding</p>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <select id="inv-proj-filter" onchange="setInvFilter('project', this.value)" style="min-width:180px;">
          <option value="">All Projects</option>
          ${projectOptions}
        </select>
        <select id="inv-status-filter" onchange="setInvFilter('status', this.value)" style="min-width:140px;">
          <option value="">All Statuses</option>
          ${statusOptions}
        </select>
        <button class="btn btn-primary" onclick="openInvoiceModal(null)">+ Log Invoice</button>
      </div>
    </div>

    <!-- Summary Stats -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Total Invoiced</div>
        <div class="stat-value">${fmt$(totalInvoiced, true)}</div>
        <div class="stat-delta">${all.length} invoice${all.length !== 1 ? 's' : ''} logged</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Total Paid</div>
        <div class="stat-value" style="color:var(--success);">${fmt$(totalPaid, true)}</div>
        <div class="stat-delta">${all.filter(i => i.status === 'paid').length} paid</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Outstanding</div>
        <div class="stat-value" style="color:${totalOutstanding > 0 ? 'var(--warning)' : 'var(--stone)'};">${fmt$(totalOutstanding, true)}</div>
        <div class="stat-delta">${all.filter(i => ['received','approved'].includes(i.status)).length} unpaid</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Overdue</div>
        <div class="stat-value" style="color:${overdueCount > 0 ? 'var(--danger)' : 'var(--stone)'};">${overdueCount}</div>
        <div class="stat-delta">${overdueCount > 0 ? fmt$(overdueList.reduce((s,i) => s+(i.amount||0), 0), true) + ' overdue' : 'None overdue'}</div>
      </div>
    </div>

    ${_invProjectFilter ? renderProjectSubtotals(_invProjectFilter, invoices) : ''}

    <!-- Invoice Table -->
    <div class="section-label" style="margin-bottom:12px;">
      ${invoices.length} invoice${invoices.length !== 1 ? 's' : ''}
      ${_invProjectFilter || _invStatusFilter ? '<span style="font-weight:400;color:var(--stone);"> · filtered</span>' : ''}
    </div>
    ${invoices.length === 0
      ? `<div class="card"><div class="empty-state">
          <div class="empty-state-title">No invoices</div>
          <p>${_invProjectFilter || _invStatusFilter ? 'No invoices match the current filters.' : 'Log your first vendor invoice to get started.'}</p>
          ${!_invProjectFilter && !_invStatusFilter ? `<button class="btn btn-primary" onclick="openInvoiceModal(null)">Log Invoice</button>` : ''}
        </div></div>`
      : renderInvoiceTable(invoices, today)
    }

    <!-- Aged Payables -->
    ${renderAgedPayables(all, today)}
  `;

  document.getElementById('page-content').innerHTML = html;
}

/* ================================================================
   INVOICE TABLE
   ================================================================ */

function renderInvoiceTable(invoices, today) {
  const sorted = [...invoices].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const rows = sorted.map(inv => {
    const project  = DB.projects.get(inv.projectId);
    const isOverdue = ['received','approved'].includes(inv.status) && inv.dueDate && new Date(inv.dueDate + 'T00:00:00') < today;
    const isPaid    = inv.status === 'paid';
    const isVoided  = inv.status === 'voided';
    const isDisputed = inv.status === 'disputed';

    let rowStyle = '';
    if (isOverdue)  rowStyle = 'background:var(--danger-bg);';
    else if (isPaid)    rowStyle = 'opacity:.65;';
    else if (isDisputed) rowStyle = 'background:var(--warning-bg);';

    return `<tr style="${rowStyle}">
      <td>
        <div style="font-weight:500;color:var(--brown);font-size:.83rem;">${project ? esc(project.name.split('—')[0].trim()) : '<span class="td-muted">—</span>'}</div>
        ${inv.drawNumber ? `<div class="text-small td-muted">Draw ${esc(String(inv.drawNumber))}</div>` : ''}
      </td>
      <td style="font-weight:500;font-size:.83rem;">${esc(inv.vendor || '—')}</td>
      <td class="td-mono td-muted" style="font-size:.78rem;">${inv.invoiceNumber ? esc(inv.invoiceNumber) : '—'}</td>
      <td class="td-muted" style="font-size:.78rem;">${inv.date ? fmtDateShort(inv.date) : '—'}</td>
      <td style="font-size:.78rem;${isOverdue ? 'color:var(--danger);font-weight:600;' : 'color:var(--stone);'}">
        ${inv.dueDate ? fmtDateShort(inv.dueDate) : '—'}
        ${isOverdue ? '<br><span style="font-size:.68rem;">OVERDUE</span>' : ''}
      </td>
      <td class="td-muted" style="font-size:.78rem;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(inv.description||'')}">
        ${inv.description ? esc(inv.description) : '—'}
      </td>
      <td class="td-mono" style="font-weight:600;${isPaid ? 'color:var(--stone);' : isOverdue ? 'color:var(--danger);' : 'color:var(--brown);'}">
        ${fmt$(inv.amount || 0)}
      </td>
      <td>${invStatusBadge(inv.status)}</td>
      <td class="td-muted" style="font-size:.78rem;">${inv.drawNumber ? `D${esc(String(inv.drawNumber))}` : '—'}</td>
      <td>
        <div style="display:flex;gap:4px;justify-content:flex-end;flex-wrap:nowrap;">
          ${!isPaid && !isVoided
            ? `<button class="btn btn-primary btn-sm" onclick="markInvoicePaid('${inv.id}')">Paid</button>`
            : ''}
          <button class="btn btn-secondary btn-sm" onclick="openInvoiceModal('${inv.id}')">Edit</button>
          <button class="btn-icon" title="Delete" onclick="deleteInvoice('${inv.id}')" style="color:var(--danger);">
            <svg viewBox="0 0 20 20" width="14" height="14"><path d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" fill-rule="evenodd"/></svg>
          </button>
        </div>
      </td>
    </tr>`;
  }).join('');

  return `
    <div class="table-wrap mb-24" style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Vendor</th>
            <th>Invoice #</th>
            <th>Date</th>
            <th>Due Date</th>
            <th>Description</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Draw</th>
            <th style="width:140px;"></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

/* ================================================================
   PROJECT SUBTOTALS
   ================================================================ */

function renderProjectSubtotals(projectId, invoices) {
  const project = DB.projects.get(projectId);
  if (!project) return '';

  const totalAmt   = invoices.reduce((s, i) => s + (i.amount || 0), 0);
  const paidAmt    = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount || 0), 0);
  const unpaidAmt  = invoices.filter(i => ['received','approved'].includes(i.status)).reduce((s, i) => s + (i.amount || 0), 0);
  const approvedAmt = invoices.filter(i => i.status === 'approved').reduce((s, i) => s + (i.amount || 0), 0);

  // Group by draw number
  const byDraw = {};
  invoices.forEach(i => {
    const k = i.drawNumber ? `Draw ${i.drawNumber}` : 'Unassigned';
    if (!byDraw[k]) byDraw[k] = { total: 0, paid: 0, count: 0 };
    byDraw[k].total += (i.amount || 0);
    if (i.status === 'paid') byDraw[k].paid += (i.amount || 0);
    byDraw[k].count++;
  });

  const drawRows = Object.entries(byDraw).sort(([a],[b]) => a.localeCompare(b, undefined, {numeric:true})).map(([draw, data]) => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--cream-dark);font-size:.82rem;">
      <span style="color:var(--brown);font-weight:500;">${esc(draw)}</span>
      <span style="display:flex;gap:20px;align-items:center;">
        <span class="td-muted">${data.count} inv.</span>
        <span style="font-weight:600;color:var(--brown);">${fmt$(data.total)}</span>
        <span style="color:var(--success);">${fmt$(data.paid)} paid</span>
      </span>
    </div>`).join('');

  return `
    <div class="card mb-20">
      <div class="card-header">
        <span class="card-title">${esc(project.name)} — Summary</span>
      </div>
      <div class="card-body">
        <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:16px;">
          <div>
            <div class="stat-label">Total Invoiced</div>
            <div style="font-size:1.1rem;font-weight:700;color:var(--brown);">${fmt$(totalAmt)}</div>
          </div>
          <div>
            <div class="stat-label">Paid</div>
            <div style="font-size:1.1rem;font-weight:700;color:var(--success);">${fmt$(paidAmt)}</div>
          </div>
          <div>
            <div class="stat-label">Outstanding</div>
            <div style="font-size:1.1rem;font-weight:700;color:${unpaidAmt > 0 ? 'var(--warning)' : 'var(--stone)'};">${fmt$(unpaidAmt)}</div>
          </div>
          <div>
            <div class="stat-label">Approved to Pay</div>
            <div style="font-size:1.1rem;font-weight:700;color:var(--brown);">${fmt$(approvedAmt)}</div>
          </div>
        </div>
        ${drawRows ? `<div class="section-label" style="margin-bottom:8px;">By Draw</div>${drawRows}` : ''}
      </div>
    </div>
  `;
}

/* ================================================================
   AGED PAYABLES
   ================================================================ */

function renderAgedPayables(all, today) {
  const unpaid = all.filter(i => ['received','approved'].includes(i.status) && i.dueDate);

  const buckets = {
    current:  { label: 'Current (0–30 days)',   items: [], color: 'var(--success)' },
    b3160:    { label: '31–60 Days',             items: [], color: 'var(--warning)' },
    b6190:    { label: '61–90 Days',             items: [], color: '#e07b00' },
    b90plus:  { label: '90+ Days Overdue',       items: [], color: 'var(--danger)'  },
    noduedate:{ label: 'No Due Date',            items: [], color: 'var(--stone)'   },
  };

  const noDue = all.filter(i => ['received','approved'].includes(i.status) && !i.dueDate);
  buckets.noduedate.items = noDue;

  unpaid.forEach(inv => {
    const due  = new Date(inv.dueDate + 'T00:00:00');
    const diff = Math.floor((today - due) / 86400000); // positive = overdue
    if (diff <= 0 && diff >= -30)  buckets.current.items.push(inv);
    else if (diff > 0 && diff <= 30)  buckets.current.items.push(inv); // 0-30 days overdue still in current bucket
    else if (diff > 30 && diff <= 60)  buckets.b3160.items.push(inv);
    else if (diff > 60 && diff <= 90)  buckets.b6190.items.push(inv);
    else if (diff > 90)                buckets.b90plus.items.push(inv);
    else                               buckets.current.items.push(inv); // future invoices
  });

  // Rebuild buckets correctly: current = not yet overdue (due today or future), aged = past due
  const bucketsClean = {
    current:   { label: 'Current (due in future)',   items: [], color: 'var(--success)' },
    b0030:     { label: '1–30 Days Overdue',          items: [], color: 'var(--warning)' },
    b3160:     { label: '31–60 Days Overdue',         items: [], color: '#e07b00' },
    b6190:     { label: '61–90 Days Overdue',         items: [], color: '#c0530a' },
    b90plus:   { label: '90+ Days Overdue',           items: [], color: 'var(--danger)' },
    noduedate: { label: 'No Due Date',                items: noDue, color: 'var(--stone)' },
  };

  unpaid.forEach(inv => {
    const due  = new Date(inv.dueDate + 'T00:00:00');
    const diff = Math.floor((today - due) / 86400000);
    if (diff < 0)                         bucketsClean.current.items.push(inv);
    else if (diff === 0 || diff <= 30)    bucketsClean.b0030.items.push(inv);
    else if (diff <= 60)                  bucketsClean.b3160.items.push(inv);
    else if (diff <= 90)                  bucketsClean.b6190.items.push(inv);
    else                                  bucketsClean.b90plus.items.push(inv);
  });

  const hasAny = Object.values(bucketsClean).some(b => b.items.length > 0);
  if (!hasAny) return '';

  const bucketCards = Object.values(bucketsClean).filter(b => b.items.length > 0).map(bucket => {
    const total = bucket.items.reduce((s, i) => s + (i.amount || 0), 0);
    const rows  = bucket.items.map(inv => {
      const project = DB.projects.get(inv.projectId);
      return `
        <tr>
          <td style="font-size:.78rem;font-weight:500;color:var(--brown);">${project ? esc(project.name.split('—')[0].trim()) : '—'}</td>
          <td style="font-size:.78rem;">${esc(inv.vendor || '—')}</td>
          <td style="font-size:.78rem;" class="td-muted">${inv.invoiceNumber ? esc(inv.invoiceNumber) : '—'}</td>
          <td style="font-size:.78rem;" class="td-muted">${inv.dueDate ? fmtDateShort(inv.dueDate) : '—'}</td>
          <td class="td-mono" style="font-size:.78rem;font-weight:600;">${fmt$(inv.amount || 0)}</td>
          <td>${invStatusBadge(inv.status)}</td>
          <td>
            <button class="btn btn-primary btn-sm" onclick="markInvoicePaid('${inv.id}')">Mark Paid</button>
          </td>
        </tr>`;
    }).join('');

    return `
      <div class="card mb-12">
        <div class="card-header" style="border-left:3px solid ${bucket.color};padding-left:14px;">
          <span class="card-title" style="color:${bucket.color};">${bucket.label}</span>
          <span style="font-weight:700;color:${bucket.color};font-size:.88rem;">${fmt$(total)}</span>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr><th>Project</th><th>Vendor</th><th>Invoice #</th><th>Due Date</th><th>Amount</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  }).join('');

  return `
    <div class="section-label" style="margin:28px 0 12px;">Aged Payables</div>
    ${bucketCards}
  `;
}

/* ================================================================
   STATUS BADGE
   ================================================================ */

function invStatusBadge(status) {
  const map = {
    received: `<span class="badge badge-stone">Received</span>`,
    approved: `<span class="badge badge-green">Approved</span>`,
    paid:     `<span class="badge" style="background:var(--cream-dark);color:var(--stone);">Paid</span>`,
    disputed: `<span class="badge badge-yellow">Disputed</span>`,
    voided:   `<span class="badge" style="background:var(--cream-dark);color:var(--stone-light);text-decoration:line-through;">Voided</span>`,
  };
  return map[status] || `<span class="badge badge-stone">${esc(status||'—')}</span>`;
}

/* ================================================================
   FILTER HANDLERS
   ================================================================ */

function setInvFilter(type, value) {
  if (type === 'project') _invProjectFilter = value;
  if (type === 'status')  _invStatusFilter  = value;
  renderInvoices();
}

/* ================================================================
   LOG / EDIT INVOICE MODAL
   ================================================================ */

function openInvoiceModal(id) {
  const inv      = id ? InvoiceDB.get(id) : null;
  const isEdit   = !!inv;
  const projects = DB.projects.list().filter(p => p.status !== 'cancelled');
  const today    = new Date().toISOString().slice(0, 10);

  const projectOptions = projects.map(p =>
    `<option value="${p.id}" ${inv && inv.projectId === p.id ? 'selected' : _invProjectFilter === p.id && !inv ? 'selected' : ''}>${esc(p.name)}</option>`
  ).join('');

  const statusOptions = [
    ['received','Received — logged, awaiting approval'],
    ['approved','Approved — approved to pay'],
    ['paid','Paid'],
    ['disputed','Disputed — issue pending'],
    ['voided','Voided'],
  ].map(([v,l]) => `<option value="${v}" ${inv && inv.status === v ? 'selected' : !inv && v === 'received' ? 'selected' : ''}>${l}</option>`).join('');

  openModal(isEdit ? 'Edit Invoice' : 'Log Invoice', `
    <div class="form-group">
      <label>Project</label>
      <select id="inv-projectId">
        <option value="">— Select project —</option>
        ${projectOptions}
      </select>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Vendor / Payee</label>
        <input type="text" id="inv-vendor" value="${inv ? esc(inv.vendor || '') : ''}" placeholder="e.g. Desert Ridge Framing">
      </div>
      <div class="form-group">
        <label>Invoice #</label>
        <input type="text" id="inv-invoiceNumber" value="${inv ? esc(inv.invoiceNumber || '') : ''}" placeholder="INV-001">
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Invoice Date</label>
        <input type="date" id="inv-date" value="${inv ? (inv.date || '') : today}">
      </div>
      <div class="form-group">
        <label>Due Date</label>
        <input type="date" id="inv-dueDate" value="${inv ? (inv.dueDate || '') : ''}">
      </div>
    </div>
    <div class="form-group">
      <label>Description</label>
      <input type="text" id="inv-description" value="${inv ? esc(inv.description || '') : ''}" placeholder="Framing labor — North wall package">
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Amount</label>
        <input type="number" id="inv-amount" value="${inv ? (inv.amount || '') : ''}" placeholder="0.00" step="0.01">
      </div>
      <div class="form-group">
        <label>Draw #</label>
        <input type="number" id="inv-drawNumber" value="${inv ? (inv.drawNumber || '') : ''}" placeholder="e.g. 3" min="1">
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Status</label>
        <select id="inv-status">${statusOptions}</select>
      </div>
      <div class="form-group">
        <label>Payment Date <span class="td-muted" style="font-weight:400;">(if paid)</span></label>
        <input type="date" id="inv-paidDate" value="${inv ? (inv.paidDate || '') : ''}">
      </div>
    </div>
    <div class="form-group">
      <label>Notes</label>
      <textarea id="inv-notes" rows="2" placeholder="Payment method, check #, lien waiver received…">${inv ? esc(inv.notes || '') : ''}</textarea>
    </div>
  `, `
    ${isEdit ? `<button class="btn btn-ghost" style="color:var(--danger);margin-right:auto;" onclick="deleteInvoice('${inv.id}', true)">Delete</button>` : ''}
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveInvoice(${isEdit ? `'${inv.id}'` : 'null'})">${isEdit ? 'Save Changes' : 'Log Invoice'}</button>
  `);
}

/* ================================================================
   SAVE INVOICE
   ================================================================ */

function saveInvoice(id) {
  const projectId     = document.getElementById('inv-projectId')?.value;
  const vendor        = document.getElementById('inv-vendor')?.value?.trim();
  const invoiceNumber = document.getElementById('inv-invoiceNumber')?.value?.trim();
  const date          = document.getElementById('inv-date')?.value;
  const dueDate       = document.getElementById('inv-dueDate')?.value;
  const description   = document.getElementById('inv-description')?.value?.trim();
  const amount        = parseFloat(document.getElementById('inv-amount')?.value) || 0;
  const drawNumber    = parseInt(document.getElementById('inv-drawNumber')?.value) || null;
  const status        = document.getElementById('inv-status')?.value || 'received';
  const paidDate      = document.getElementById('inv-paidDate')?.value || '';
  const notes         = document.getElementById('inv-notes')?.value?.trim() || '';

  if (!projectId) { toast('Select a project', 'error'); return; }
  if (!vendor)    { toast('Enter a vendor name', 'error'); return; }
  if (!amount)    { toast('Enter an invoice amount', 'error'); return; }

  const payload = { projectId, vendor, invoiceNumber, date, dueDate, description, amount, drawNumber, status, paidDate, notes };
  const project = DB.projects.get(projectId);

  if (id) {
    InvoiceDB.update(id, payload);
    DB.activity.add({ text: `Invoice updated: ${vendor} ${fmt$(amount)}${invoiceNumber ? ' · ' + invoiceNumber : ''}`, projectId });
    toast('Invoice updated');
  } else {
    InvoiceDB.add(payload);
    DB.activity.add({ text: `Invoice logged: ${vendor} ${fmt$(amount)}${invoiceNumber ? ' · ' + invoiceNumber : ''}${project ? ' — ' + project.name.split('—')[0].trim() : ''}`, projectId });
    toast('Invoice logged');
  }

  closeModal();
  renderInvoices();
}

/* ================================================================
   MARK PAID QUICK ACTION
   ================================================================ */

function markInvoicePaid(id) {
  const inv = InvoiceDB.get(id);
  if (!inv) return;

  const today = new Date().toISOString().slice(0, 10);
  InvoiceDB.update(id, { status: 'paid', paidDate: today });
  DB.activity.add({
    text: `Invoice paid: ${inv.vendor} ${fmt$(inv.amount || 0)}${inv.invoiceNumber ? ' · ' + inv.invoiceNumber : ''}`,
    projectId: inv.projectId,
  });
  toast(`Marked paid — ${inv.vendor}`);
  renderInvoices();
}

/* ================================================================
   DELETE INVOICE
   ================================================================ */

function deleteInvoice(id, fromModal) {
  const inv = InvoiceDB.get(id);
  if (!inv) return;

  confirmAction(
    `Delete invoice from ${inv.vendor}${inv.invoiceNumber ? ' (' + inv.invoiceNumber + ')' : ''}? This cannot be undone.`,
    () => {
      InvoiceDB.delete(id);
      DB.activity.add({ text: `Invoice deleted: ${inv.vendor} ${fmt$(inv.amount || 0)}`, projectId: inv.projectId });
      toast('Invoice deleted');
      if (fromModal) closeModal();
      renderInvoices();
    }
  );
}
