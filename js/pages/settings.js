/* ============================================================
   Settings Page
   ============================================================ */

function renderSettings() {
  const s = DB.settings.get();

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Company info, defaults, and data management</p>
      </div>
    </div>

    <div class="grid-2" style="align-items:start;">
      <!-- Company Info -->
      <div class="card mb-16">
        <div class="card-header"><span class="card-title">Company Information</span></div>
        <div class="card-body">
          <div class="form-group"><label>Company Name</label>
            <input type="text" id="set-company" value="${esc(s.companyName||'')}">
          </div>
          <div class="form-group"><label>Owner Name</label>
            <input type="text" id="set-owner" value="${esc(s.ownerName||'')}">
          </div>
          <div class="form-row form-row-2">
            <div class="form-group"><label>Phone</label><input type="tel" id="set-phone" value="${esc(s.phone||'')}"></div>
            <div class="form-group"><label>Email</label><input type="email" id="set-email" value="${esc(s.email||'')}"></div>
          </div>
          <div class="form-group"><label>Business Entity</label>
            <input type="text" id="set-entity" value="${esc(s.businessEntity||'')}">
          </div>
          <div class="form-group"><label>ROC License</label>
            <input type="text" id="set-roc" value="${esc(s.roc||'')}">
          </div>
          <button class="btn btn-primary w-full mt-8" onclick="saveSettings()">Save</button>
        </div>
      </div>

      <!-- Estimator Defaults -->
      <div>
        <div class="card mb-16">
          <div class="card-header"><span class="card-title">Estimator Defaults</span></div>
          <div class="card-body">
            <div class="form-group">
              <label>Default Overhead: <strong id="set-oh-display">${s.defaultOverhead||12}%</strong></label>
              <input type="range" id="set-overhead" min="5" max="25" value="${s.defaultOverhead||12}"
                oninput="document.getElementById('set-oh-display').textContent=this.value+'%'">
            </div>
            <div class="form-group">
              <label>Default Margin: <strong id="set-mg-display">${s.defaultMargin||18}%</strong></label>
              <input type="range" id="set-margin" min="5" max="35" value="${s.defaultMargin||18}"
                oninput="document.getElementById('set-mg-display').textContent=this.value+'%'">
            </div>
            <button class="btn btn-primary w-full mt-8" onclick="saveSettings()">Save Defaults</button>
          </div>
        </div>

        <!-- Arizona Market Rates -->
        <div class="card mb-16">
          <div class="card-header"><span class="card-title">AZ Base Cost / sqft</span></div>
          <div class="card-body">
            <p class="text-small text-muted mb-16">These seed rates are used when training data is thin. The estimator will lean on your real jobs as you add them.</p>
            ${Object.entries(EstimatorEngine.AZ_BASE_SQFT).map(([level, rate]) => `
              <div class="flex-between mb-12">
                <span style="font-size:.82rem;color:var(--brown);min-width:80px;">${specLabel(level)}</span>
                <input type="number" id="base-${level}" value="${rate}" style="width:90px;text-align:right;" oninput="updateBaseRate('${level}', this.value)">
                <span class="text-small text-muted">/sqft</span>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <!-- Data Management -->
    <div class="card mt-4">
      <div class="card-header"><span class="card-title">Data Management</span></div>
      <div class="card-body">
        <div class="flex-center gap-16" style="flex-wrap:wrap;">
          <div>
            <div style="font-size:.82rem;font-weight:500;color:var(--brown);margin-bottom:4px;">Export All Data</div>
            <p class="text-small text-muted mb-8">Download a full JSON backup of your data.</p>
            <button class="btn btn-secondary btn-sm" onclick="exportData()">Export JSON</button>
          </div>
          <div class="divider" style="width:1px;height:60px;margin:0;"></div>
          <div>
            <div style="font-size:.82rem;font-weight:500;color:var(--brown);margin-bottom:4px;">Import Data</div>
            <p class="text-small text-muted mb-8">Restore from a previous export.</p>
            <input type="file" id="import-file" accept=".json" style="display:none;" onchange="importData(this)">
            <button class="btn btn-secondary btn-sm" onclick="document.getElementById('import-file').click()">Import JSON</button>
          </div>
          <div class="divider" style="width:1px;height:60px;margin:0;"></div>
          <div>
            <div style="font-size:.82rem;font-weight:500;color:var(--danger);margin-bottom:4px;">Reset All Data</div>
            <p class="text-small text-muted mb-8">Erase everything and start fresh.</p>
            <button class="btn btn-danger btn-sm" onclick="confirmReset()">Reset</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.getElementById('page-content').innerHTML = html;
}

function saveSettings() {
  // Capture current base rates into settings so they persist
  const baseRates = {};
  Object.keys(EstimatorEngine.AZ_BASE_SQFT).forEach(level => {
    const el = document.getElementById('base-' + level);
    if (el) baseRates[level] = parseFloat(el.value) || EstimatorEngine.AZ_BASE_SQFT[level];
  });

  DB.settings.patch({
    companyName:    document.getElementById('set-company')?.value?.trim(),
    ownerName:      document.getElementById('set-owner')?.value?.trim(),
    businessEntity: document.getElementById('set-entity')?.value?.trim(),
    phone:          document.getElementById('set-phone')?.value?.trim(),
    email:          document.getElementById('set-email')?.value?.trim(),
    roc:            document.getElementById('set-roc')?.value?.trim(),
    defaultOverhead: parseInt(document.getElementById('set-overhead')?.value) || 12,
    defaultMargin:   parseInt(document.getElementById('set-margin')?.value) || 18,
    baseRates,
  });
  // Apply immediately
  Object.assign(EstimatorEngine.AZ_BASE_SQFT, baseRates);
  toast('Settings saved', 'success');
}

function updateBaseRate(level, val) {
  EstimatorEngine.AZ_BASE_SQFT[level] = parseFloat(val) || 0;
}

// Load persisted base rates on init
function loadPersistedBaseRates() {
  const s = DB.settings.get();
  if (s.baseRates) Object.assign(EstimatorEngine.AZ_BASE_SQFT, s.baseRates);
}

function exportData() {
  // Include ALL stores — invoices, bids, bid_packages are localStorage-direct stores
  const keys = ['projects','clients','estimates','training_jobs','cos','daily_logs','tasks',
                 'selections','subs','settings','activity','invoices','bid_packages','bids'];
  const data = {};
  keys.forEach(k => {
    const raw = localStorage.getItem('mhb_' + k);
    if (raw) data[k] = JSON.parse(raw);
  });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `millhouse-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Data exported');
}

function importData(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      Object.entries(data).forEach(([k, v]) => {
        localStorage.setItem('mhb_' + k, JSON.stringify(v));
      });
      toast('Data imported — refreshing…', 'success');
      setTimeout(() => location.reload(), 1500);
    } catch {
      toast('Invalid backup file', 'error');
    }
  };
  reader.readAsText(file);
}

function confirmReset() {
  confirmAction('This will permanently erase ALL your data — projects, clients, estimates, everything. This cannot be undone.', () => {
    const prefix = 'mhb_';
    Object.keys(localStorage)
      .filter(k => k.startsWith(prefix))
      .forEach(k => localStorage.removeItem(k));
    toast('Data reset — refreshing…');
    setTimeout(() => location.reload(), 1500);
  });
}
