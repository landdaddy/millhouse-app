/* ============================================================
   MILLHOUSE BUILT — Bidding Page
   Tracks all trades from the Millhouse estimate format.
   ============================================================ */

const BID_SECTIONS = [
  {
    key: 'preconstruction', label: 'Preconstruction',
    trades: [
      { key: 'architect',     label: 'Architect' },
      { key: 'permits',       label: 'Permit & Impact Fees' },
      { key: 'survey',        label: 'Land Survey' },
      { key: 'geotech',       label: 'Geotechnical / Soil Report' },
      { key: 'engineering',   label: 'Engineering' },
      { key: 'utility_design',label: 'Utility Design' },
      { key: 'title',         label: 'Title Report' },
    ]
  },
  {
    key: 'earthwork', label: 'Earthwork · Underground · Foundation',
    trades: [
      { key: 'earthwork',     label: 'Earthwork' },
      { key: 'trenching',     label: 'Trenching' },
      { key: 'pretreat',      label: 'Pre-Treatment (Termite)' },
      { key: 'foundation',    label: 'Foundation' },
      { key: 'water',         label: 'Water / Well Connection' },
      { key: 'traffic',       label: 'Traffic Control' },
    ]
  },
  {
    key: 'structure', label: 'Structure · Mechanical Systems',
    trades: [
      { key: 'framing',       label: 'Framing' },
      { key: 'hvac',          label: 'HVAC System' },
      { key: 'plumbing',      label: 'Plumbing System' },
      { key: 'electrical',    label: 'Electrical System' },
      { key: 'alarm',         label: 'Alarm / Security / Audio' },
      { key: 'vacuum',        label: 'Central Vacuum System' },
      { key: 'septic',        label: 'Septic System' },
    ]
  },
  {
    key: 'exterior', label: 'Exterior · Interior',
    trades: [
      { key: 'roofing',       label: 'Canopy / Roofing' },
      { key: 'cladding',      label: 'Exterior Cladding / Stucco' },
      { key: 'insulation',    label: 'Thermal Barrier / Insulation' },
      { key: 'drywall',       label: 'Drywall' },
      { key: 'doors',         label: 'Doors' },
      { key: 'windows',       label: 'Windows & Install' },
    ]
  },
  {
    key: 'finishes', label: 'Finishes',
    trades: [
      { key: 'paint',         label: 'Paint' },
      { key: 'cabinets',      label: 'Cabinetry & Install' },
      { key: 'flooring',      label: 'Flooring' },
      { key: 'finish_carp',   label: 'Finish Carpentry' },
      { key: 'tile',          label: 'Bathing Tile' },
      { key: 'glass',         label: 'Glass / Shower Enclosures' },
      { key: 'plumb_fix',     label: 'Plumbing Fixtures' },
      { key: 'elec_fix',      label: 'Electrical Fixtures' },
      { key: 'garage_doors',  label: 'Garage Doors' },
      { key: 'railing',       label: 'Railing' },
      { key: 'fireplace',     label: 'Fireplace' },
      { key: 'masonry',       label: 'Masonry' },
      { key: 'hardware',      label: 'Hardware (Doors / Cabinets / Wall)' },
      { key: 'final_clean',   label: 'Final Clean' },
    ]
  },
  {
    key: 'utilities', label: 'Utilities · Appliances',
    trades: [
      { key: 'appliances',    label: 'Appliances' },
      { key: 'power',         label: 'Power Connection' },
      { key: 'waste',         label: 'Waste Disposal / Sanitation' },
      { key: 'blower',        label: 'Blower Door & Duct Test' },
    ]
  },
  {
    key: 'outdoor', label: 'Outdoor',
    trades: [
      { key: 'landscape',     label: 'Landscape / Hardscape' },
      { key: 'pool',          label: 'Poolscape' },
      { key: 'fencing',       label: 'Fencing' },
    ]
  },
];

// Trade → typical sub trade match (for auto-suggestion)
const TRADE_TO_SUB = {
  framing: 'Framing', hvac: 'HVAC', plumbing: 'Plumbing', electrical: 'Electrical',
  roofing: 'Roofing', drywall: 'Drywall', insulation: 'Insulation', tile: 'Tile',
  flooring: 'Flooring', cabinets: 'Cabinets', paint: 'Painting', masonry: 'Masonry',
  glass: 'Glass', garage_doors: 'Garage Doors', finish_carp: 'Finish Carpentry',
  foundation: 'Foundation', earthwork: 'Concrete', concrete: 'Concrete', septic: 'Other',
  water: 'Other', pretreat: 'Other', landscape: 'Landscaping',
};

let bidsProjectId = null;

/* ================================================================
   PAGE RENDER
   ================================================================ */

function renderBids() {
  const projects = DB.projects.list().filter(p => p.status !== 'cancelled');
  if (!bidsProjectId || !projects.find(p => p.id === bidsProjectId)) {
    bidsProjectId = projects.length > 0 ? projects[0].id : null;
  }

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Bidding</h1>
        <p class="page-subtitle">Track sub bids for every trade across all projects</p>
      </div>
      <div class="page-actions"></div>
    </div>

    ${projects.length === 0
      ? `<div class="card"><div class="empty-state"><div class="empty-state-title">No projects</div><p>Create a project first.</p></div></div>`
      : `<div class="tab-bar">
          ${projects.map(p => `
            <button class="tab-btn ${bidsProjectId === p.id ? 'active' : ''}"
              onclick="setBidsProject('${p.id}')">
              <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.color||'var(--sand-dark)'};margin-right:6px;vertical-align:middle;"></span>
              ${esc(p.name)}
            </button>`).join('')}
        </div>
        <div id="bids-content" style="margin-top:20px;"></div>`
    }`;

  document.getElementById('page-content').innerHTML = html;
  if (bidsProjectId) renderBidsForProject(bidsProjectId);
}

function setBidsProject(id) {
  bidsProjectId = id;
  $$('.tab-btn').forEach(b => b.classList.toggle('active', (b.getAttribute('onclick')||'').includes(`'${id}'`)));
  renderBidsForProject(id);
}

/* ================================================================
   PROJECT BID BOARD
   ================================================================ */

function renderBidsForProject(projectId) {
  const container = document.getElementById('bids-content');
  if (!container) return;

  const project  = DB.projects.get(projectId);
  if (!project) return;

  const packages = DB.bidPackages.list(projectId);

  if (packages.length === 0) {
    container.innerHTML = `
      <div class="card">
        <div class="card-body" style="text-align:center;padding:60px 20px;">
          <div style="font-family:var(--font-serif);font-size:1.15rem;color:var(--brown);margin-bottom:8px;">
            No bid packages yet
          </div>
          <p class="text-muted text-small" style="max-width:360px;margin:0 auto 20px;">
            Initialize bid tracking for <strong>${esc(project.name)}</strong> using your standard 38-trade estimate structure. You can set budget amounts and invite subs for each trade.
          </p>
          <button class="btn btn-primary" onclick="initBidPackages('${projectId}')">
            Initialize Bid Packages
          </button>
        </div>
      </div>`;
    return;
  }

  // Build tradeKey → package map
  const pkgMap = {};
  packages.forEach(p => { pkgMap[p.tradeKey] = p; });

  // Summary stats
  const stats = { total: packages.length, awarded: 0, receiving: 0, empty: 0, budgetTotal: 0, awardedTotal: 0 };
  packages.forEach(bp => {
    const bids = DB.bids.list(bp.id).filter(b => b.status === 'submitted' || b.status === 'accepted');
    if (bp.status === 'awarded') {
      stats.awarded++;
      const won = bids.find(b => b.status === 'accepted');
      stats.awardedTotal += won?.amount || 0;
    } else if (bids.length > 0) {
      stats.receiving++;
    } else {
      stats.empty++;
    }
    stats.budgetTotal += bp.budgetAmount || 0;
  });

  container.innerHTML = `
    <!-- Summary bar -->
    <div style="display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;align-items:center;">
      <div class="stat-pill stat-pill-green"><strong>${stats.awarded}</strong> awarded</div>
      <div class="stat-pill stat-pill-yellow"><strong>${stats.receiving}</strong> bids in</div>
      <div class="stat-pill stat-pill-red"><strong>${stats.empty}</strong> no bids yet</div>
      ${stats.budgetTotal > 0 ? `<div class="stat-pill"><strong>${fmt$(stats.budgetTotal, true)}</strong> budget</div>` : ''}
      ${stats.awardedTotal > 0 ? `<div class="stat-pill stat-pill-green"><strong>${fmt$(stats.awardedTotal, true)}</strong> awarded</div>` : ''}
      <div style="margin-left:auto;display:flex;gap:8px;">
        <button class="btn btn-secondary btn-sm" onclick="openNotifySubsModal('${projectId}')">📧 Notify Subs</button>
        <button class="btn btn-secondary btn-sm" onclick="openBidBudgetModal('${projectId}')">Set Budgets</button>
      </div>
    </div>

    <!-- Trade sections -->
    ${BID_SECTIONS.map(section => {
      const sectionPkgs = section.trades.map(t => pkgMap[t.key]).filter(Boolean);
      if (sectionPkgs.length === 0) return '';

      return `
        <div class="card mb-16">
          <div class="card-header">
            <span class="card-title" style="font-size:.75rem;text-transform:uppercase;letter-spacing:.07em;color:var(--stone);">${section.label}</span>
          </div>
          <div style="overflow-x:auto;">
            <table>
              <thead>
                <tr>
                  <th style="width:24px;padding-left:16px;"></th>
                  <th>Trade</th>
                  <th>Budget</th>
                  <th>Invited</th>
                  <th>Bids In</th>
                  <th>Low Bid</th>
                  <th>Status</th>
                  <th style="width:180px;"></th>
                </tr>
              </thead>
              <tbody>
                ${section.trades.map(t => {
                  const pkg = pkgMap[t.key];
                  if (!pkg) return '';
                  const allBids    = DB.bids.list(pkg.id);
                  const received   = allBids.filter(b => b.status === 'submitted' || b.status === 'accepted');
                  const invited    = allBids.filter(b => b.status === 'invited').length;
                  const bidCount   = received.length;
                  const accepted   = received.find(b => b.status === 'accepted');
                  const amounts    = received.map(b => b.amount).filter(a => a > 0);
                  const lowBid     = amounts.length > 0 ? Math.min(...amounts) : null;

                  return `
                    <tr>
                      <td style="padding-left:16px;text-align:center;">${bidStatusDot(bidCount, pkg.status)}</td>
                      <td style="font-weight:500;color:var(--brown);">${esc(t.label)}</td>
                      <td class="td-mono td-muted">${pkg.budgetAmount ? fmt$(pkg.budgetAmount) : '<span style="color:var(--sand-dark);">—</span>'}</td>
                      <td class="td-muted">${invited + received.length > 0 ? invited + received.length : '—'}</td>
                      <td>
                        ${bidCount > 0
                          ? `<span style="font-weight:600;">${bidCount}</span><span class="text-small text-muted"> bid${bidCount > 1 ? 's' : ''}</span>`
                          : '<span class="text-muted">—</span>'}
                      </td>
                      <td class="td-mono">
                        ${pkg.status === 'awarded' && accepted
                          ? `<span style="color:var(--success);font-weight:600;">${fmt$(accepted.amount)}</span>`
                          : lowBid ? fmt$(lowBid) : '—'}
                      </td>
                      <td>
                        ${pkg.status === 'awarded'
                          ? `<span class="badge badge-green">Awarded</span>`
                          : bidCount === 0
                            ? `<span class="badge badge-red">No bids</span>`
                            : bidCount < 3
                              ? `<span class="badge badge-yellow">${bidCount} bid${bidCount>1?'s':''}</span>`
                              : `<span class="badge badge-green">${bidCount} bids</span>`}
                      </td>
                      <td>
                        <div style="display:flex;gap:5px;justify-content:flex-end;">
                          <button class="btn btn-secondary btn-sm" onclick="openInviteSubsModal('${pkg.id}','${projectId}')">Invite</button>
                          <button class="btn btn-secondary btn-sm" onclick="openBidCompareModal('${pkg.id}','${projectId}')">
                            Bids${bidCount > 0 ? ' ('+bidCount+')' : ''}
                          </button>
                          ${pkg.status !== 'awarded' && bidCount > 0
                            ? `<button class="btn btn-primary btn-sm" onclick="openAwardBidModal('${pkg.id}','${projectId}')">Award</button>`
                            : ''}
                        </div>
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    }).join('')}
  `;
}

/* ================================================================
   STATUS DOT
   Red = 0 bids, Yellow = 1-2, Green = 3+, Blue = awarded
   ================================================================ */

function bidStatusDot(count, status) {
  if (status === 'awarded') {
    return `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#3b82f6;" title="Awarded"></span>`;
  }
  const colors = ['#ef4444','#f59e0b','#f59e0b','#22c55e'];
  const color  = colors[Math.min(count, 3)];
  const labels = ['No bids','1 bid','2 bids','3+ bids'];
  return `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${color};" title="${labels[Math.min(count,3)]}"></span>`;
}

/* ================================================================
   INITIALIZE BID PACKAGES
   ================================================================ */

function initBidPackages(projectId) {
  const project = DB.projects.get(projectId);
  if (!project) return;

  BID_SECTIONS.forEach(section => {
    section.trades.forEach(trade => {
      DB.bidPackages.add({
        projectId,
        section: section.label,
        sectionKey: section.key,
        tradeKey: trade.key,
        trade: trade.label,
        budgetAmount: 0,
        scope: '',
        dueDate: '',
        status: 'open',
        acceptedBidId: null,
        invitedSubIds: [],
      });
    });
  });

  DB.activity.add({ text: `Bid packages initialized — ${project.name}`, projectId });
  toast('Bid packages ready');
  renderBidsForProject(projectId);
}

/* ================================================================
   INVITE SUBS MODAL
   ================================================================ */

function openInviteSubsModal(packageId, projectId) {
  const pkg     = DB.bidPackages.get(packageId);
  const project = DB.projects.get(projectId);
  const subs    = DB.subs.list();

  const suggestedTrade = TRADE_TO_SUB[pkg.tradeKey] || '';
  const matched  = subs.filter(s => suggestedTrade && s.trade === suggestedTrade);
  const others   = subs.filter(s => !matched.includes(s));
  const invited  = pkg.invitedSubIds || [];

  openModal(`Invite to Bid — ${esc(pkg.trade)}`, `
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Bid Due Date</label>
        <input type="date" id="inv-due" value="${pkg.dueDate || ''}">
      </div>
      <div class="form-group">
        <label>Budget Amount</label>
        <input type="number" id="inv-budget" value="${pkg.budgetAmount || ''}" placeholder="0">
      </div>
    </div>
    <div class="form-group">
      <label>Scope Notes (included in email)</label>
      <textarea id="inv-scope" rows="3" placeholder="Describe scope, inclusions, exclusions, special conditions…">${esc(pkg.scope || '')}</textarea>
    </div>

    <div class="section-label" style="margin:12px 0 8px;">Select Subs to Invite</div>
    ${matched.length > 0 ? `
      <div style="font-size:.72rem;font-weight:500;color:var(--stone);margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;">Matched — ${suggestedTrade}</div>
      ${matched.map(s => subInviteRow(s, invited.includes(s.id))).join('')}
      <div style="height:8px;"></div>` : ''}
    ${others.length > 0 ? `
      <div style="font-size:.72rem;font-weight:500;color:var(--stone);margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;">Other subs</div>
      ${others.map(s => subInviteRow(s, false)).join('')}` : ''}

    <div class="divider"></div>
    <div class="section-label" style="margin-bottom:8px;">Add sub not in your database</div>
    <div class="form-row form-row-2">
      <div class="form-group"><input type="text" id="inv-custom-name" placeholder="Company / name"></div>
      <div class="form-group"><input type="email" id="inv-custom-email" placeholder="email@company.com"></div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="generateBidInvites('${packageId}','${projectId}')">
      Generate Invite Emails
    </button>
  `);
}

function subInviteRow(s, checked) {
  const coiStatus = getCoiStatus(s);
  const coiBadge  = coiStatus === 'expired' ? '<span class="badge badge-red" style="font-size:.6rem;margin-left:4px;">COI expired</span>' :
                    coiStatus === 'expiring' ? '<span class="badge badge-yellow" style="font-size:.6rem;margin-left:4px;">COI soon</span>' : '';
  return `
    <label style="display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:var(--radius-sm);
      cursor:pointer;font-size:.82rem;text-transform:none;letter-spacing:0;font-weight:400;
      color:var(--brown);border:1px solid var(--cream-dark);margin-bottom:4px;background:var(--cream);">
      <input type="checkbox" class="inv-sub-cb" value="${s.id}" ${checked ? 'checked' : ''}
        style="accent-color:var(--gold);flex-shrink:0;">
      <div class="flex-1">
        <div style="font-weight:500;">${esc(s.name)}${coiBadge}</div>
        <div style="color:var(--stone);font-size:.75rem;">${esc(s.trade)}${s.contact ? ' · ' + esc(s.contact) : ''}</div>
      </div>
      ${s.email
        ? `<div style="color:var(--stone-light);font-size:.72rem;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.email)}</div>`
        : `<div style="color:var(--danger);font-size:.72rem;">No email</div>`}
    </label>`;
}

function generateBidInvites(packageId, projectId) {
  const pkg      = DB.bidPackages.get(packageId);
  const project  = DB.projects.get(projectId);
  const settings = DB.settings.get();

  const due    = document.getElementById('inv-due')?.value    || '';
  const budget = parseFloat(document.getElementById('inv-budget')?.value) || 0;
  const scope  = document.getElementById('inv-scope')?.value?.trim() || '';

  const selectedIds   = Array.from(document.querySelectorAll('.inv-sub-cb:checked')).map(cb => cb.value);
  const customName    = document.getElementById('inv-custom-name')?.value?.trim();
  const customEmail   = document.getElementById('inv-custom-email')?.value?.trim();

  if (selectedIds.length === 0 && !customEmail) {
    toast('Select at least one sub', 'error'); return;
  }

  // Update package
  DB.bidPackages.update(packageId, {
    dueDate: due, budgetAmount: budget, scope,
    invitedSubIds: [...new Set([...(pkg.invitedSubIds || []), ...selectedIds])],
  });

  // Record invites
  const subs = selectedIds.map(id => DB.subs.get(id)).filter(Boolean);
  if (customName && customEmail) subs.push({ id: null, name: customName, email: customEmail, trade: pkg.trade, contact: customName });

  // Log as invited if not already in bids
  const existingBids = DB.bids.list(packageId);
  subs.forEach(s => {
    const already = existingBids.find(b => b.subId === s.id || (s.email && b.subEmail === s.email));
    if (!already && s.email) {
      DB.bids.add({ packageId, projectId, subId: s.id || null, subName: s.name, subEmail: s.email || '', amount: 0, notes: '', status: 'invited' });
    }
  });

  DB.activity.add({ text: `Bid invites sent: ${pkg.trade} — ${subs.length} sub${subs.length > 1 ? 's' : ''}`, projectId });

  closeModal();

  // Build emails
  const emails = subs.map(s => {
    const dueLine   = due ? `\nBid Due: ${fmtDate(due)}` : '';
    const scopeLine = scope ? `\n\nScope of Work:\n${scope}` : '';
    const subject   = `Invitation to Bid — ${pkg.trade} | ${project.name} | Millhouse Built`;
    const body      = `${s.contact || s.name},

I'd like to invite you to bid on the following work:

PROJECT: ${project.name}
ADDRESS: ${project.address || ''}
TRADE: ${pkg.trade}${dueLine}${scopeLine}

Please reply with your bid in the following format:
  • Base Bid: $
  • Inclusions:
  • Exclusions:
  • Lead Time:
  • Payment Terms:

Plans are available upon request. Thank you for your time.

${settings.ownerName || 'Hunter Kelley'}
Millhouse Built
${settings.phone || '(602) 901-6044'}
${settings.email || 'hunter@millhousebuilt.com'}
${settings.roc || 'ROC 365485'}`;

    return { sub: s, subject, body };
  });

  window._mhBidEmails = emails;
  openBidEmailsModal(emails, packageId, projectId);
}

/* ================================================================
   EMAILS MODAL
   ================================================================ */

function openBidEmailsModal(emails, packageId, projectId) {
  const pkg   = DB.bidPackages.get(packageId);
  const withEmail = emails.filter(e => e.sub.email);
  const bccAll    = withEmail.map(e => e.sub.email).join('; ');

  openModal(`Bid Invite Emails — ${esc(pkg.trade)}`, `
    <p class="text-small text-muted" style="margin-bottom:16px;">
      ${emails.length} email${emails.length > 1 ? 's' : ''} ready. Open in your mail client or copy individually.
    </p>

    ${emails.map((e, i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;
        padding:10px 14px;border:1px solid var(--cream-dark);border-radius:var(--radius-sm);margin-bottom:6px;">
        <div>
          <div style="font-weight:500;font-size:.82rem;color:var(--brown);">${esc(e.sub.name)}</div>
          <div style="font-size:.72rem;color:var(--stone);">${esc(e.sub.email || 'No email on file')}</div>
        </div>
        <div style="display:flex;gap:6px;">
          ${e.sub.email ? `
            <button class="btn btn-secondary btn-sm" onclick="copyBidEmail(${i})">Copy</button>
            <a href="mailto:${encodeURIComponent(e.sub.email)}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}"
               class="btn btn-primary btn-sm">Open in Mail</a>` :
            `<span class="badge badge-red" style="font-size:.65rem;">No email</span>`}
        </div>
      </div>`).join('')}

    ${bccAll ? `
      <div class="divider"></div>
      <div style="font-size:.72rem;color:var(--stone);margin-bottom:6px;">BCC all — ${withEmail.length} email${withEmail.length > 1 ? 's' : ''}</div>
      <div style="font-size:.75rem;word-break:break-all;color:var(--brown);margin-bottom:8px;">${esc(bccAll)}</div>
      <button class="btn btn-secondary btn-sm" onclick="navigator.clipboard.writeText('${bccAll.replace(/'/g,"\\'").replace(/"/g,'\\"')}');toast('BCC list copied');">
        Copy All Emails
      </button>` : ''}

    <div class="divider"></div>
    <div style="font-size:.72rem;color:var(--stone);margin-bottom:6px;">Email body preview</div>
    <div style="background:var(--cream-dark);border-radius:var(--radius-sm);padding:12px;font-size:.72rem;
      color:var(--stone);white-space:pre-wrap;font-family:monospace;max-height:180px;overflow-y:auto;">${esc(emails[0]?.body || '')}</div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal();renderBidsForProject('${projectId}')">Done</button>
  `);
}

function copyBidEmail(i) {
  const e = window._mhBidEmails?.[i];
  if (!e) return;
  navigator.clipboard.writeText(`Subject: ${e.subject}\n\n${e.body}`);
  toast('Email copied to clipboard');
}

/* ================================================================
   BID COMPARISON MODAL
   ================================================================ */

function openBidCompareModal(packageId, projectId) {
  const pkg      = DB.bidPackages.get(packageId);
  const allBids  = DB.bids.list(packageId);
  const received = allBids.filter(b => b.status === 'submitted' || b.status === 'accepted');
  const invited  = allBids.filter(b => b.status === 'invited');

  const amounts  = received.map(b => b.amount).filter(a => a > 0);
  const lowest   = amounts.length > 0 ? Math.min(...amounts) : null;

  openModal(`Bids — ${esc(pkg.trade)}`, `
    ${received.length > 0 ? `
      <div class="section-label" style="margin-bottom:8px;">Received Bids</div>
      <table style="width:100%;font-size:.82rem;margin-bottom:16px;">
        <thead>
          <tr>
            <th>Sub</th><th>Amount</th><th>Notes</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>
          ${received.map(b => `
            <tr>
              <td style="font-weight:500;">${esc(b.subName)}</td>
              <td class="td-mono" style="${b.amount === lowest && lowest > 0 ? 'color:var(--success);font-weight:700;' : 'font-weight:500;'}">
                ${fmt$(b.amount)}
                ${b.amount === lowest && lowest > 0 ? ' <span style="font-size:.65rem;color:var(--success);">LOW</span>' : ''}
              </td>
              <td class="td-muted text-small">${esc(b.notes || '—')}</td>
              <td>
                ${b.status === 'accepted'
                  ? '<span class="badge badge-green">Accepted</span>'
                  : '<span class="badge badge-stone">Received</span>'}
              </td>
              <td>
                ${b.status !== 'accepted'
                  ? `<button class="btn btn-primary btn-sm" onclick="acceptBid('${b.id}','${packageId}','${projectId}')">Accept</button>`
                  : ''}
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
      ${received.length > 1 ? `
        <div style="padding:8px 12px;background:var(--cream-dark);border-radius:var(--radius-sm);font-size:.78rem;color:var(--stone);margin-bottom:16px;">
          Spread: ${fmt$(Math.max(...amounts) - Math.min(...amounts))} difference between ${received.length} bids
        </div>` : ''}
    ` : `
      <div style="text-align:center;padding:20px 0;margin-bottom:16px;">
        <div style="color:var(--stone);font-size:.88rem;">No bids received yet</div>
        ${invited.length > 0 ? `<div class="text-small text-muted mt-8">${invited.length} sub${invited.length > 1 ? 's' : ''} invited</div>` : ''}
      </div>`}

    <div class="divider"></div>
    <div class="section-label" style="margin-bottom:8px;">Log a Bid Manually</div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Sub / Company</label>
        <input type="text" id="nb-sub" placeholder="Company name">
      </div>
      <div class="form-group">
        <label>Bid Amount</label>
        <input type="number" id="nb-amt" placeholder="0">
      </div>
    </div>
    <div class="form-group">
      <label>Notes / Exclusions</label>
      <input type="text" id="nb-notes" placeholder="Any exclusions, lead time, terms…">
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Close</button>
    <button class="btn btn-primary" onclick="logBid('${packageId}','${projectId}')">Log Bid</button>
  `);
}

function logBid(packageId, projectId) {
  const subName = document.getElementById('nb-sub')?.value?.trim();
  const amount  = parseFloat(document.getElementById('nb-amt')?.value)  || 0;
  const notes   = document.getElementById('nb-notes')?.value?.trim()   || '';

  if (!subName || !amount) { toast('Enter sub name and amount', 'error'); return; }

  const pkg = DB.bidPackages.get(packageId);
  DB.bids.add({ packageId, projectId, subName, amount, notes, status: 'submitted' });
  DB.activity.add({ text: `Bid logged: ${pkg?.trade} — ${subName} ${fmt$(amount)}`, projectId });
  toast('Bid logged');
  closeModal();
  openBidCompareModal(packageId, projectId);
}

/* ================================================================
   AWARD BID
   ================================================================ */

function openAwardBidModal(packageId, projectId) {
  const pkg      = DB.bidPackages.get(packageId);
  const received = DB.bids.list(packageId).filter(b => b.status === 'submitted' || b.status === 'accepted');
  const amounts  = received.map(b => b.amount).filter(a => a > 0);
  const lowest   = amounts.length > 0 ? Math.min(...amounts) : null;

  openModal(`Award — ${esc(pkg.trade)}`, `
    <p class="text-small text-muted" style="margin-bottom:16px;">Select the winning bid to lock it in.</p>
    ${received.map(b => `
      <label style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--cream-dark);
        border-radius:var(--radius-sm);margin-bottom:6px;cursor:pointer;font-size:.85rem;text-transform:none;letter-spacing:0;font-weight:400;color:var(--brown);">
        <input type="radio" name="award-bid" value="${b.id}" style="accent-color:var(--gold);" ${b.amount === lowest ? 'checked' : ''}>
        <div class="flex-1">
          <div style="font-weight:500;">${esc(b.subName)}</div>
          ${b.notes ? `<div style="color:var(--stone);font-size:.75rem;">${esc(b.notes)}</div>` : ''}
        </div>
        <div style="font-weight:600;font-size:.9rem;${b.amount === lowest ? 'color:var(--success);' : ''}">
          ${fmt$(b.amount)}
          ${b.amount === lowest ? ' ★' : ''}
        </div>
      </label>`).join('')}
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="awardSelectedBid('${packageId}','${projectId}')">Award Bid</button>
  `);
}

function awardSelectedBid(packageId, projectId) {
  const sel = document.querySelector('input[name="award-bid"]:checked');
  if (!sel) { toast('Select a bid', 'error'); return; }
  acceptBid(sel.value, packageId, projectId);
}

function acceptBid(bidId, packageId, projectId) {
  const bid = DB.bids.get(bidId);
  const pkg = DB.bidPackages.get(packageId);

  // Reset all bids in this package, then accept the winner
  DB.bids.list(packageId).forEach(b => {
    DB.bids.update(b.id, { status: b.id === bidId ? 'accepted' : b.status === 'accepted' ? 'submitted' : b.status });
  });
  DB.bidPackages.update(packageId, { status: 'awarded', acceptedBidId: bidId });

  // Auto-wire this sub into the project's active subs list
  if (bid.subId) {
    const sub = DB.subs.get(bid.subId);
    if (sub) {
      const active = sub.activeProjects || [];
      if (!active.includes(projectId)) {
        DB.subs.update(bid.subId, { activeProjects: [...active, projectId] });
      }
    }
  }

  DB.activity.add({ text: `Bid awarded: ${pkg.trade} → ${bid.subName} ${fmt$(bid.amount)}`, projectId });
  toast(`${pkg.trade} awarded to ${bid.subName}`);
  closeModal();
  renderBidsForProject(projectId || bidsProjectId);
}

/* ================================================================
   SET BUDGETS MODAL
   ================================================================ */

function openBidBudgetModal(projectId) {
  const packages = DB.bidPackages.list(projectId);
  openModal('Set Trade Budgets', `
    <p class="text-small text-muted" style="margin-bottom:16px;">Enter your budgeted amount for each trade. Leave blank to skip.</p>
    <div style="max-height:480px;overflow-y:auto;">
      ${BID_SECTIONS.map(section => {
        const pkgMap = {};
        packages.forEach(p => { pkgMap[p.tradeKey] = p; });
        const sectionPkgs = section.trades.filter(t => pkgMap[t.key]);
        if (sectionPkgs.length === 0) return '';
        return `
          <div style="font-size:.7rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:var(--stone);margin:14px 0 6px;">${section.label}</div>
          ${sectionPkgs.map(t => {
            const pkg = pkgMap[t.key];
            return `
              <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px;">
                <label style="flex:1;font-size:.8rem;color:var(--brown);text-transform:none;letter-spacing:0;font-weight:400;margin:0;">${t.label}</label>
                <input type="number" class="budget-input" data-pkg="${pkg.id}" value="${pkg.budgetAmount || ''}"
                  placeholder="0" style="width:120px;text-align:right;">
              </div>`;
          }).join('')}`;
      }).join('')}
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveBidBudgets('${projectId}')">Save Budgets</button>
  `);
}

function saveBidBudgets(projectId) {
  document.querySelectorAll('.budget-input').forEach(inp => {
    const pkgId = inp.dataset.pkg;
    const val   = parseFloat(inp.value) || 0;
    if (pkgId) DB.bidPackages.update(pkgId, { budgetAmount: val });
  });
  toast('Budgets saved');
  closeModal();
  renderBidsForProject(projectId);
}

/* ================================================================
   NOTIFY SUBS MODAL — send project progress update to all hired subs
   ================================================================ */

function openNotifySubsModal(projectId) {
  const project  = DB.projects.get(projectId);
  const settings = DB.settings.get();
  const allSubs  = DB.subs.list();
  const hired    = allSubs.filter(s => (s.activeProjects || []).includes(projectId));

  if (hired.length === 0) {
    toast('No hired subs on this project yet', 'error'); return;
  }

  const nextPhaseIdx = phaseIndex(project.phase) + 1;
  const nextPhase    = PHASES[nextPhaseIdx];
  const phaseNote    = nextPhase ? `Next phase: ${nextPhase.label}` : 'Approaching completion';

  openModal(`Notify Subs — ${esc(project.name)}`, `
    <div style="padding:10px 14px;background:var(--cream-dark);border-radius:var(--radius-sm);margin-bottom:16px;font-size:.8rem;color:var(--stone);">
      <strong style="color:var(--brown);">Current Phase:</strong> ${phaseLabel(project.phase)} &nbsp;·&nbsp; ${phaseNote}
    </div>

    <div class="form-group">
      <label>Update Message (sent to all hired subs)</label>
      <textarea id="notify-msg" rows="5">${notifyEmailBody(project, settings, nextPhase)}</textarea>
    </div>

    <div class="section-label" style="margin-bottom:8px;">Sending to (${hired.length} subs)</div>
    ${hired.map(s => `
      <div style="display:flex;align-items:center;gap:10px;padding:7px 10px;font-size:.8rem;border-bottom:1px solid var(--cream-dark);">
        <div class="flex-1">
          <span style="font-weight:500;color:var(--brown);">${esc(s.name)}</span>
          <span class="text-small text-muted" style="margin-left:8px;">${esc(s.trade)}</span>
        </div>
        <span style="color:${s.email ? 'var(--stone)' : 'var(--danger)'};font-size:.72rem;">
          ${s.email ? esc(s.email) : 'No email'}
        </span>
      </div>`).join('')}
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="sendSubNotifications('${projectId}')">Generate Emails</button>
  `);
}

function notifyEmailBody(project, settings, nextPhase) {
  return `Team,

Quick update on ${project.name} at ${project.address || 'the project site'}:

Current Phase: ${phaseLabel(project.phase)}
${nextPhase ? 'Upcoming: ' + nextPhase.label : 'We are approaching completion.'}
${project.estCompleteDate ? 'Estimated Completion: ' + fmtDate(project.estCompleteDate) : ''}

Please confirm your schedule and availability. If your trade is coming up in the next few weeks, I'll be in touch with specific start dates shortly.

Thank you,
${settings.ownerName || 'Hunter Kelley'}
Millhouse Built
${settings.phone || '(602) 901-6044'}
${settings.email || 'hunter@millhousebuilt.com'}
${settings.roc || 'ROC 365485'}`;
}

function sendSubNotifications(projectId) {
  const project  = DB.projects.get(projectId);
  const settings = DB.settings.get();
  const allSubs  = DB.subs.list();
  const hired    = allSubs.filter(s => (s.activeProjects || []).includes(projectId));
  const msg      = document.getElementById('notify-msg')?.value || '';
  const subject  = `Project Update — ${project.name} | Millhouse Built`;

  // Store globally so Copy buttons can access without inline string escaping
  window._mhNotifyData = { subject, msg, subs: hired };

  closeModal();

  openModal('Sub Update Emails', `
    <p class="text-small text-muted" style="margin-bottom:16px;">Open in your mail client or copy individual emails below.</p>
    ${hired.map((s, i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;
        padding:10px 14px;border:1px solid var(--cream-dark);border-radius:var(--radius-sm);margin-bottom:6px;">
        <div>
          <div style="font-weight:500;font-size:.82rem;color:var(--brown);">${esc(s.name)} <span class="text-small text-muted">(${esc(s.trade)})</span></div>
          <div style="font-size:.72rem;color:var(--stone);">${esc(s.email || 'No email')}</div>
        </div>
        ${s.email ? `
          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm" onclick="copyNotifyEmail(${i})">Copy</button>
            <a href="mailto:${encodeURIComponent(s.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent('Hi ' + (s.contact || s.name) + ',\n\n' + msg)}"
               class="btn btn-primary btn-sm">Open in Mail</a>
          </div>` :
          `<span class="badge badge-red" style="font-size:.65rem;">No email</span>`}
      </div>`).join('')}
    <div style="margin-top:12px;">
      <div style="font-size:.72rem;color:var(--stone);margin-bottom:4px;">BCC all</div>
      <div style="font-size:.75rem;word-break:break-all;color:var(--brown);">${hired.filter(s=>s.email).map(s=>s.email).join('; ')}</div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Done</button>
  `);

  DB.activity.add({ text: `Sub update notifications generated — ${project.name} (${hired.length} subs)`, projectId });
}

function copyNotifyEmail(i) {
  const d = window._mhNotifyData;
  if (!d) return;
  const s = d.subs[i];
  if (!s) return;
  navigator.clipboard.writeText(`Subject: ${d.subject}\n\nHi ${s.contact || s.name},\n\n${d.msg}`);
  toast('Email copied');
}

/* ================================================================
   COI STATUS HELPER
   ================================================================ */

function getCoiStatus(sub) {
  if (!sub.coiExpiry) return 'missing';
  const exp  = new Date(sub.coiExpiry + 'T00:00:00');
  const now  = new Date(); now.setHours(0,0,0,0);
  const soon = new Date(now); soon.setDate(soon.getDate() + 30);
  if (exp < now)  return 'expired';
  if (exp < soon) return 'expiring';
  return 'valid';
}
