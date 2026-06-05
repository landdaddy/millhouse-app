/* ============================================================
   Subs & Trades Page
   ============================================================ */

const TRADES = ['Framing','Foundation','Plumbing','Electrical','HVAC','Roofing','Drywall','Insulation','Tile','Flooring','Cabinets','Painting','Landscaping','Concrete','Steel','Masonry','Glass','Garage Doors','Other'];

function renderSubs() {
  const subs    = DB.subs.list();
  const byTrade = {};
  subs.forEach(s => {
    if (!byTrade[s.trade]) byTrade[s.trade] = [];
    byTrade[s.trade].push(s);
  });

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Subs & Trades</h1>
        <p class="page-subtitle">${subs.length} contact${subs.length !== 1 ? 's' : ''} across ${Object.keys(byTrade).length} trades</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="openSubModal(null)">+ Add Sub</button>
      </div>
    </div>

    <div style="margin-bottom:20px;">
      <input type="text" id="sub-search" placeholder="Search by name, trade, contact…" style="max-width:320px;" oninput="filterSubs(this.value)">
    </div>

    <div id="subs-list">
      ${renderSubsList(subs)}
    </div>
  `;
  document.getElementById('page-content').innerHTML = html;
}

function renderSubsList(subs) {
  if (subs.length === 0) {
    return `<div class="empty-state"><div class="empty-state-title">No subs yet</div><p>Build your trade contact book here.</p><button class="btn btn-primary" onclick="openSubModal(null)">Add Sub</button></div>`;
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Company</th><th>Trade</th><th>Contact</th><th>Phone</th><th>COI Status</th><th>Rating</th><th>Projects</th><th></th></tr>
        </thead>
        <tbody>
          ${subs.map(s => {
            const activeCount = (s.activeProjects || []).length;
            const coi = getCoiStatus(s);
            const coiBadge = coi === 'valid'
              ? `<span class="badge badge-green" style="font-size:.65rem;">Valid · ${fmtDateShort(s.coiExpiry)}</span>`
              : coi === 'expiring'
              ? `<span class="badge badge-yellow" style="font-size:.65rem;">Expiring · ${fmtDateShort(s.coiExpiry)}</span>`
              : coi === 'expired'
              ? `<span class="badge badge-red" style="font-size:.65rem;">Expired · ${fmtDateShort(s.coiExpiry)}</span>`
              : activeCount > 0
              ? `<span class="badge badge-red" style="font-size:.65rem;">Missing</span>`
              : `<span style="color:var(--stone-light);font-size:.75rem;">—</span>`;
            return `
              <tr>
                <td style="font-weight:500;color:var(--brown);">${esc(s.name)}</td>
                <td><span class="badge badge-stone">${esc(s.trade)}</span></td>
                <td class="td-muted">${esc(s.contact||'')}</td>
                <td>
                  ${s.phone ? `<a href="tel:${s.phone}" style="color:var(--brown);font-size:.82rem;" onclick="event.stopPropagation();">${esc(s.phone)}</a>` : '—'}
                </td>
                <td>${coiBadge}</td>
                <td>${starRating(s.rating || 0)}</td>
                <td class="td-muted">${activeCount > 0 ? activeCount + ' project' + (activeCount>1?'s':'') : '—'}</td>
                <td>
                  <div class="flex-center gap-8">
                    <button class="btn-icon" onclick="openSubModal('${s.id}')">
                      <svg viewBox="0 0 20 20"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg>
                    </button>
                  </div>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function filterSubs(q) {
  const subs = DB.subs.list();
  const filtered = q
    ? subs.filter(s =>
        s.name.toLowerCase().includes(q.toLowerCase()) ||
        (s.trade||'').toLowerCase().includes(q.toLowerCase()) ||
        (s.contact||'').toLowerCase().includes(q.toLowerCase()))
    : subs;
  document.getElementById('subs-list').innerHTML = renderSubsList(filtered);
}

function openSubModal(id) {
  const s = id ? DB.subs.get(id) : null;
  const isEdit = !!s;

  openModal(isEdit ? 'Edit Sub / Trade' : 'Add Sub / Trade', `
    <div class="form-group"><label>Company Name</label>
      <input type="text" id="sub-name" value="${s ? esc(s.name) : ''}" placeholder="e.g. Desert Ridge Framing">
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Trade</label>
        <select id="sub-trade">
          ${TRADES.map(t => `<option value="${t}" ${s && s.trade===t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>Contact Name</label>
        <input type="text" id="sub-contact" value="${s ? esc(s.contact||'') : ''}" placeholder="First Last">
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group"><label>Phone</label><input type="tel" id="sub-phone" value="${s ? esc(s.phone||'') : ''}" placeholder="480.555.0000"></div>
      <div class="form-group"><label>Email</label><input type="email" id="sub-email" value="${s ? esc(s.email||'') : ''}" placeholder="email@company.com"></div>
    </div>
    <div class="form-group"><label>Rating</label>
      <div style="display:flex;gap:6px;margin-top:4px;">
        ${[1,2,3,4,5].map(n => `
          <label style="font-size:1.4rem;cursor:pointer;text-transform:none;letter-spacing:0;">
            <input type="radio" name="sub-rating" value="${n}" ${s && s.rating===n ? 'checked' : ''} style="display:none;">
            <span class="star-btn" data-val="${n}" style="color:${s && s.rating >= n ? 'var(--gold)' : 'var(--sand-dark)'};" onclick="highlightStars(${n})">★</span>
          </label>`).join('')}
      </div>
    </div>
    <div class="form-group"><label>Notes</label>
      <textarea id="sub-notes" rows="3" placeholder="Quality notes, reliability, typical availability…">${s ? esc(s.notes||'') : ''}</textarea>
    </div>

    <div class="divider"></div>
    <div class="section-label" style="margin-bottom:8px;">Certificate of Insurance (COI)</div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Provider / Carrier</label>
        <input type="text" id="sub-coi-provider" value="${s ? esc(s.coiProvider||'') : ''}" placeholder="e.g. State Farm">
      </div>
      <div class="form-group">
        <label>Policy #</label>
        <input type="text" id="sub-coi-policy" value="${s ? esc(s.coiPolicy||'') : ''}" placeholder="Policy number">
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Expiry Date</label>
        <input type="date" id="sub-coi-expiry" value="${s ? esc(s.coiExpiry||'') : ''}">
      </div>
      <div class="form-group">
        <label>Coverage Amount</label>
        <input type="number" id="sub-coi-amount" value="${s ? (s.coiAmount||'') : ''}" placeholder="1000000">
      </div>
    </div>
    ${s?.coiExpiry ? `
      <div style="font-size:.75rem;padding:8px 12px;border-radius:var(--radius-sm);margin-top:4px;
        background:${getCoiStatus(s)==='valid'?'var(--success-bg)':getCoiStatus(s)==='expiring'?'var(--warning-bg)':'var(--danger-bg)'};
        color:${getCoiStatus(s)==='valid'?'var(--success)':getCoiStatus(s)==='expiring'?'var(--warning)':'var(--danger)'};">
        ${getCoiStatus(s)==='valid'?'✓ COI valid':getCoiStatus(s)==='expiring'?'⚠ Expiring within 30 days — request renewal':'✗ COI expired — request updated certificate'}
      </div>` : ''}
    <div style="margin-top:8px;">
      ${isEdit && s?.email ? `
        <button class="btn btn-secondary btn-sm" onclick="sendCoiRequest('${s.id}')">📧 Request COI via Email</button>` : ''}
    </div>
  `, `
    ${isEdit ? `<button class="btn btn-ghost" style="color:var(--danger);margin-right:auto;" onclick="deleteSub('${s.id}')">Remove</button>` : ''}
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveSub(${isEdit ? `'${s.id}'` : 'null'})">${isEdit ? 'Save' : 'Add Sub'}</button>
  `);
}

function highlightStars(val) {
  $$('.star-btn').forEach(s => {
    s.style.color = parseInt(s.dataset.val) <= val ? 'var(--gold)' : 'var(--sand-dark)';
  });
  const radios = document.querySelectorAll('input[name="sub-rating"]');
  radios.forEach(r => { if (parseInt(r.value) === val) r.checked = true; });
}

function saveSub(id) {
  const name = document.getElementById('sub-name').value.trim();
  if (!name) { toast('Enter company name', 'error'); return; }
  const ratingEl = document.querySelector('input[name="sub-rating"]:checked');
  const data = {
    name,
    trade:       document.getElementById('sub-trade').value,
    contact:     document.getElementById('sub-contact').value.trim(),
    phone:       document.getElementById('sub-phone').value.trim(),
    email:       document.getElementById('sub-email').value.trim(),
    notes:       document.getElementById('sub-notes').value.trim(),
    rating:      ratingEl ? parseInt(ratingEl.value) : 0,
    coiProvider: document.getElementById('sub-coi-provider')?.value.trim() || '',
    coiPolicy:   document.getElementById('sub-coi-policy')?.value.trim() || '',
    coiExpiry:   document.getElementById('sub-coi-expiry')?.value || '',
    coiAmount:   parseFloat(document.getElementById('sub-coi-amount')?.value) || 0,
  };
  if (id) { DB.subs.update(id, data); toast('Sub updated'); }
  else { DB.subs.add(data); toast('Sub added'); }
  closeModal();
  renderSubs();
}

function deleteSub(id) {
  const s = DB.subs.get(id);
  confirmAction(`Remove "${s.name}" from your contact book?`, () => {
    DB.subs.delete(id);
    closeModal();
    renderSubs();
    toast('Sub removed');
  });
}

function sendCoiRequest(subId) {
  const sub      = DB.subs.get(subId);
  const settings = DB.settings.get();
  if (!sub?.email) { toast('No email on file', 'error'); return; }
  const subject = `COI Request — ${settings.companyName || 'Millhouse Built'}`;
  const body    = `${sub.contact || sub.name},

Please provide an updated Certificate of Insurance (COI) for our records. We require:
  • General Liability: $1,000,000 per occurrence / $2,000,000 aggregate
  • Workers Compensation as required by Arizona law
  • Auto Liability (if applicable)

Please list ${settings.companyName || 'Millhouse Built'} / ${settings.businessEntity || 'Hunter Development, LLC'} as Additional Insured.

Send the certificate to ${settings.email || 'hunter@millhousebuilt.com'}.

Thank you,
${settings.ownerName || 'Hunter Kelley'}
Millhouse Built
${settings.roc || 'ROC 365485'}`;

  window.open(`mailto:${encodeURIComponent(sub.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  toast('COI request opened in mail');
}
