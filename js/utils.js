/* ============================================================
   MILLHOUSE BUILT — Utilities
   ============================================================ */

// --- Formatting ---
function fmt$( n, compact = false ) {
  if (n == null || isNaN(n)) return '—';
  if (compact && Math.abs(n) >= 1_000_000) return '$' + (n/1_000_000).toFixed(2) + 'M';
  if (compact && Math.abs(n) >= 1_000) return '$' + Math.round(n/1_000) + 'k';
  return '$' + Math.round(n).toLocaleString('en-US');
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fmtPct(n) {
  if (n == null || isNaN(n)) return '—';
  return Math.round(n) + '%';
}

function fmtSqft(n) {
  if (!n) return '—';
  return Number(n).toLocaleString() + ' sqft';
}

function fmtTimeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return fmtDateShort(iso);
}

// --- DOM helpers ---
function el(tag, cls, html = '') {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

function $(sel, ctx = document) { return ctx.querySelector(sel); }
function $$(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }

function setHTML(sel, html, ctx = document) {
  const e = $(sel, ctx);
  if (e) e.innerHTML = html;
}

// --- Modal ---
function openModal(titleHTML, bodyHTML, footerHTML = '') {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = `
    <div class="modal-header">
      <div class="modal-title">${titleHTML}</div>
      <button class="modal-close" onclick="closeModal()">×</button>
    </div>
    <div class="modal-body">${bodyHTML}</div>
    ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
  `;
  overlay.classList.remove('hidden');
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); }, { once: true });
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-content').innerHTML = '';
}

// --- Toast ---
let toastTimer;
function toast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3000);
}

// --- Phase helpers ---
const PHASES = [
  { key: 'pre',        label: 'Pre-Con' },
  { key: 'design',     label: 'Design' },
  { key: 'permit',     label: 'Permit' },
  { key: 'site',       label: 'Site Work' },
  { key: 'foundation', label: 'Foundation' },
  { key: 'framing',    label: 'Framing' },
  { key: 'mep_rough',  label: 'MEP Rough' },
  { key: 'insulation', label: 'Insulation' },
  { key: 'drywall',    label: 'Drywall' },
  { key: 'finishes',   label: 'Finishes' },
  { key: 'punch',      label: 'Punch List' },
  { key: 'complete',   label: 'Complete' },
];

function phaseLabel(key) {
  const p = PHASES.find(p => p.key === key);
  return p ? p.label : key;
}

function phaseIndex(key) {
  return PHASES.findIndex(p => p.key === key);
}

function phasePct(key) {
  const idx = phaseIndex(key);
  if (idx < 0) return 0;
  return Math.round((idx / (PHASES.length - 1)) * 100);
}

function renderPhaseTrack(currentPhase, container) {
  const curIdx = phaseIndex(currentPhase);
  const html = PHASES.map((p, i) => {
    const cls = i < curIdx ? 'done' : i === curIdx ? 'active' : '';
    const check = i < curIdx ? '✓' : (i + 1);
    return `
      <div class="phase-step ${cls}">
        <div class="phase-dot">${check}</div>
        <span class="phase-label">${p.label}</span>
      </div>`;
  }).join('');
  container.innerHTML = `<div class="phase-track">${html}</div>`;
}

// --- Status badge ---
function statusBadge(status) {
  const map = {
    active:    ['badge-green', 'Active'],
    pending:   ['badge-yellow', 'Pending'],
    complete:  ['badge-stone', 'Complete'],
    on_hold:   ['badge-yellow', 'On Hold'],
    cancelled: ['badge-red', 'Cancelled'],
    approved:  ['badge-green', 'Approved'],
    rejected:  ['badge-red', 'Rejected'],
    confirmed: ['badge-green', 'Confirmed'],
    draft:     ['badge-stone', 'Draft'],
  };
  const [cls, label] = map[status] || ['badge-stone', status];
  return `<span class="badge ${cls}">${label}</span>`;
}

// --- Spec level label ---
function specLabel(level) {
  const map = { budget: 'Budget', standard: 'Standard', premium: 'Premium', luxury: 'Luxury' };
  return map[level] || level;
}

// --- Budget health ---
function budgetHealth(spent, total) {
  if (!total) return { pct: 0, cls: '' };
  const pct = (spent / total) * 100;
  const cls = pct > 100 ? 'red' : pct > 85 ? '' : 'green';
  return { pct: Math.min(pct, 100), cls };
}

// --- Confirm dialog ---
function confirmAction(msg, onConfirm) {
  openModal(
    'Confirm',
    `<p style="color:var(--stone);font-size:.88rem;">${msg}</p>`,
    `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
     <button class="btn btn-danger" id="confirm-yes">Confirm</button>`
  );
  document.getElementById('confirm-yes').addEventListener('click', () => {
    closeModal();
    onConfirm();
  });
}

// --- Star rating ---
function starRating(n) {
  return Array.from({length: 5}, (_, i) =>
    `<span style="color:${i < n ? 'var(--gold)' : 'var(--sand-dark)'};font-size:1rem;">★</span>`
  ).join('');
}

// --- Escape HTML ---
function esc(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
