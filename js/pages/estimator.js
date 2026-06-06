/* ============================================================
   MILLHOUSE BUILT — AI Estimator Page
   With plan upload, auto-extraction, and training from plans.
   ============================================================ */

let estimatorTab  = 'estimate';
let lastEstimate  = null;
let parsedPlan    = null;   // currently loaded plan data
let trainingPlan  = null;   // plan loaded into training form

function renderEstimator() {
  const trainingCount = DB.trainingJobs.list().length;
  const estimates     = DB.estimates.list();

  const html = `
    <div class="page-header">
      <div>
        <h1 class="page-title">AI Estimator</h1>
        <p class="page-subtitle">Trained on ${trainingCount} job${trainingCount===1?'':'s'} · upload plans to estimate from drawings</p>
      </div>
    </div>

    <div class="tab-bar">
      <button class="tab-btn ${estimatorTab==='estimate'?'active':''}"  onclick="setEstimatorTab('estimate')">New Estimate</button>
      <button class="tab-btn ${estimatorTab==='plans'?'active':''}"     onclick="setEstimatorTab('plans')">Plan Analysis</button>
      <button class="tab-btn ${estimatorTab==='saved'?'active':''}"     onclick="setEstimatorTab('saved')">Saved Estimates</button>
      <button class="tab-btn ${estimatorTab==='training'?'active':''}"  onclick="setEstimatorTab('training')">Training Data</button>
    </div>

    <div id="estimator-tab-content"></div>
  `;
  document.getElementById('page-content').innerHTML = html;
  renderEstimatorTab(estimatorTab);
}

function setEstimatorTab(tab) {
  estimatorTab = tab;
  $$('.tab-btn').forEach(b => {
    const o = b.getAttribute('onclick') || '';
    b.classList.toggle('active', o.includes(`'${tab}'`));
  });
  renderEstimatorTab(tab);
}

function renderEstimatorTab(tab) {
  const c = document.getElementById('estimator-tab-content');
  if (!c) return;
  switch(tab) {
    case 'estimate':  c.innerHTML = renderEstimateForm();   bindEstimatorSliders(); break;
    case 'plans':     c.innerHTML = renderPlanAnalysis();   break;
    case 'saved':     c.innerHTML = renderSavedEstimates(); break;
    case 'training':  c.innerHTML = renderTrainingData();   break;
  }
}

/* ================================================================
   PLAN ANALYSIS TAB
   ================================================================ */

function renderPlanAnalysis() {
  return `
    <div class="grid-2" style="align-items:start;">

      <!-- Upload panel -->
      <div class="card">
        <div class="card-header"><span class="card-title">Upload Floor Plans</span></div>
        <div class="card-body">

          <!-- Drop zone -->
          <div id="plan-dropzone" class="plan-dropzone" onclick="document.getElementById('plan-file-input').click()"
               ondragover="event.preventDefault();this.classList.add('drag-over')"
               ondragleave="this.classList.remove('drag-over')"
               ondrop="handlePlanDrop(event)">
            <div class="plan-dropzone-icon">
              <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M8 32V14l8-8h16v26H8z"/>
                <path d="M16 6v8H8"/>
                <path d="M20 18v10M15 23l5-5 5 5"/>
              </svg>
            </div>
            <div style="font-family:var(--font-serif);font-size:1.05rem;color:var(--brown);margin-bottom:4px;">
              Drop plans here
            </div>
            <div class="text-small text-muted">PDF floor plans, site plans, building plans — click or drag</div>
            <div class="text-small text-muted mt-4">Multiple files supported</div>
          </div>
          <input type="file" id="plan-file-input" accept=".pdf" multiple style="display:none;"
                 onchange="handlePlanFiles(this.files)">

          <div id="plan-file-list" style="margin-top:12px;"></div>

          <div id="plan-extract-status" style="margin-top:12px;"></div>
        </div>
      </div>

      <!-- Results panel -->
      <div id="plan-results-panel">
        <div class="card">
          <div class="card-body" style="text-align:center;padding:60px 20px;">
            <div style="font-family:var(--font-serif);font-size:1.1rem;color:var(--stone);">Upload plans to begin</div>
            <p class="text-muted text-small mt-8">The estimator will read your drawings and extract square footage, room count, stories, and features automatically.</p>
          </div>
        </div>
      </div>

    </div>

    <!-- Viewer -->
    <div id="plan-viewer-wrap" style="display:none;margin-top:20px;">
      <div class="card">
        <div class="card-header">
          <span class="card-title">Plan Viewer</span>
          <span id="plan-viewer-label" class="text-small text-muted"></span>
        </div>
        <div class="card-body" style="padding:0;overflow:auto;max-height:600px;">
          <canvas id="plan-canvas" style="display:block;max-width:100%;margin:0 auto;"></canvas>
        </div>
        <div class="card-footer" style="display:flex;gap:10px;align-items:center;">
          <button class="btn btn-secondary btn-sm" onclick="planPagePrev()">← Prev</button>
          <span id="plan-page-indicator" class="text-small text-muted">Page 1</span>
          <button class="btn btn-secondary btn-sm" onclick="planPageNext()">Next →</button>
          <div style="margin-left:auto;display:flex;gap:8px;">
            <button class="btn btn-secondary btn-sm" onclick="zoomPlan(-0.2)">− Zoom</button>
            <button class="btn btn-secondary btn-sm" onclick="zoomPlan(0.2)">+ Zoom</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Plan viewer state
let _pdfDoc    = null;
let _pdfPage   = 1;
let _pdfScale  = 1.4;
let _pdfFiles  = [];

async function handlePlanDrop(e) {
  e.preventDefault();
  document.getElementById('plan-dropzone').classList.remove('drag-over');
  const files = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
  if (files.length) await handlePlanFiles(files);
}

async function handlePlanFiles(filesOrList) {
  const files = Array.from(filesOrList);
  if (!files.length) return;
  _pdfFiles = files;

  const listEl   = document.getElementById('plan-file-list');
  const statusEl = document.getElementById('plan-extract-status');

  listEl.innerHTML = files.map(f =>
    `<div class="plan-file-chip">
      <svg viewBox="0 0 16 16" style="width:13px;height:13px;fill:var(--stone)"><path d="M4 0h5l4 4v11a1 1 0 01-1 1H4a1 1 0 01-1-1V1a1 1 0 011-1z"/><path d="M9 0l4 4H9V0z" opacity=".5"/></svg>
      ${esc(f.name)} <span style="color:var(--stone-light);">${(f.size/1024).toFixed(0)} KB</span>
    </div>`
  ).join('');

  statusEl.innerHTML = `<div class="plan-status-bar"><div class="plan-status-spinner"></div> Reading ${files.length > 1 ? files.length + ' plans' : files[0].name}…</div>`;

  try {
    // Load first file into viewer
    await loadPlanViewer(files[0]);

    // Extract from all files, merge results
    const allParsed = await Promise.all(files.map(f => PlanParser.extractFromFile(f)));
    const merged    = mergeParsedPlans(allParsed);
    parsedPlan = merged;

    statusEl.innerHTML = `<div style="color:var(--success);font-size:.8rem;">✓ Extracted from ${files.length > 1 ? files.length + ' plans' : '1 plan'} · ${merged.pageCount || allParsed[0].pageCount} pages total</div>`;

    renderPlanResults(merged);

  } catch (err) {
    statusEl.innerHTML = `<div style="color:var(--danger);font-size:.8rem;">⚠ ${err.message}</div>`;
    console.error(err);
  }
}

function mergeParsedPlans(parsedArr) {
  // Merge multiple plan files (e.g. house plan + site plan)
  const base = parsedArr[0];
  parsedArr.slice(1).forEach(p => {
    // Take the largest sqft found
    if (p.sqft.best > (base.sqft.best || 0)) Object.assign(base.sqft, p.sqft);
    // Merge features (union)
    p.features.forEach(f => { if (!base.features.includes(f)) base.features.push(f); });
    // Merge rooms
    if (p.rooms.bedrooms  > base.rooms.bedrooms)  base.rooms.bedrooms  = p.rooms.bedrooms;
    if (p.rooms.bathrooms > base.rooms.bathrooms) base.rooms.bathrooms = p.rooms.bathrooms;
    if (p.stories > base.stories) base.stories = p.stories;
    // Take lot hint from site plan if it overrides
    if (p.lotHints !== 'subdivision') base.lotHints = p.lotHints;
    // Add raw lines
    base.rawLines = [...(base.rawLines || []), ...(p.rawLines || [])].slice(0, 200);
    base.pageCount = (base.pageCount || 0) + (p.pageCount || 0);
  });
  return base;
}

function renderPlanResults(parsed) {
  const r    = parsed.rooms;
  const s    = parsed.sqft;
  const summary = PlanParser.summarize(parsed);

  const sqftFields = Object.entries(s)
    .filter(([k]) => k !== 'best')
    .filter(([,v]) => v > 0)
    .map(([k, v]) => `
      <div class="flex-between" style="padding:5px 0;border-bottom:1px solid var(--cream-dark);font-size:.82rem;">
        <span class="text-muted" style="text-transform:capitalize;">${k.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
        <span style="font-weight:500;">${Number(v).toLocaleString()} sqft</span>
      </div>`)
    .join('');

  const featureLabels = {
    pool:'Pool', casita:'Casita', covered_patio:'Covered Patio', detached_garage:'Detached Garage',
    outdoor_kitchen:'Outdoor Kitchen', rv_garage:'RV Garage', sport_court:'Sport Court',
    solar:'Solar', elevator:'Elevator', theater:'Home Theater', home_automation:'Home Automation', wine_cellar:'Wine Cellar'
  };

  document.getElementById('plan-results-panel').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Extracted Data</span>
        <span class="badge badge-green">Auto-detected</span>
      </div>
      <div class="card-body">

        <!-- Summary line -->
        <div style="font-size:.82rem;color:var(--stone);margin-bottom:16px;padding:10px 12px;background:var(--cream-dark);border-radius:var(--radius-sm);">
          ${esc(summary) || 'Limited data detected — verify fields below'}
        </div>

        <!-- Editable extracted fields -->
        <div class="form-group">
          <label>Total Sqft (verified)</label>
          <input type="number" id="pe-sqft" value="${s.best || ''}" placeholder="Enter or confirm sqft">
          ${sqftFields ? `<details style="margin-top:6px;"><summary style="font-size:.72rem;color:var(--stone);cursor:pointer;">Breakdown detected</summary><div style="margin-top:6px;">${sqftFields}</div></details>` : ''}
        </div>

        <div class="form-row form-row-2">
          <div class="form-group">
            <label>Stories</label>
            <select id="pe-stories">
              <option value="1" ${parsed.stories===1?'selected':''}>1 Story</option>
              <option value="2" ${parsed.stories===2?'selected':''}>2 Stories</option>
            </select>
          </div>
          <div class="form-group">
            <label>Lot Type</label>
            <select id="pe-lot">
              <option value="subdivision" ${parsed.lotHints==='subdivision'?'selected':''}>Subdivision</option>
              <option value="acreage"     ${parsed.lotHints==='acreage'?'selected':''}>Acreage</option>
              <option value="infill"      ${parsed.lotHints==='infill'?'selected':''}>Infill</option>
              <option value="sloped"      ${parsed.lotHints==='sloped'?'selected':''}>Sloped</option>
              <option value="desert"                                                 >Raw Desert</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label>Rooms Detected</label>
          <div style="background:var(--cream-dark);border-radius:var(--radius-sm);padding:10px 12px;font-size:.8rem;">
            ${[
              r.bedrooms  ? `${r.bedrooms} Bedrooms`      : '',
              r.bathrooms ? `${r.bathrooms} Bathrooms`     : '',
              r.halfBaths ? `${r.halfBaths} Half Bath`     : '',
              r.garage    ? `${r.garageSize ? r.garageSize+'-Car ' : ''}Garage` : '',
              r.masterSuite    ? 'Master Suite'   : '',
              r.office         ? 'Office/Study'   : '',
              r.loft           ? 'Loft'           : '',
              r.butlersPantry  ? "Butler's Pantry" : '',
              r.bonus          ? 'Bonus Room'     : '',
              r.mediaRoom      ? 'Media Room'     : '',
              r.laundry        ? 'Laundry'        : '',
            ].filter(Boolean).join(' · ') || 'No rooms auto-detected — plans may be scanned images'}
          </div>
        </div>

        <div class="form-group">
          <label>Features Detected</label>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">
            ${Object.entries(featureLabels).map(([k, label]) => `
              <label style="display:flex;align-items:center;gap:6px;font-size:.78rem;text-transform:none;letter-spacing:0;color:var(--brown);cursor:pointer;font-weight:400;padding:4px 8px;background:var(--cream-dark);border-radius:4px;">
                <input type="checkbox" value="${k}" class="pe-feature" ${parsed.features.includes(k)?'checked':''} style="accent-color:var(--gold);">
                ${label}
              </label>`).join('')}
          </div>
        </div>

        <!-- Raw text preview -->
        <details style="margin-top:8px;">
          <summary style="font-size:.72rem;color:var(--stone);cursor:pointer;margin-bottom:6px;">View extracted text (${(parsed.rawLines||[]).length} lines)</summary>
          <div style="background:var(--cream-dark);border-radius:var(--radius-sm);padding:10px;max-height:200px;overflow-y:auto;font-size:.7rem;font-family:monospace;color:var(--stone);white-space:pre-wrap;line-height:1.5;">
            ${esc((parsed.rawLines||[]).join('\n'))}
          </div>
        </details>

        <div class="divider"></div>

        <div class="flex-center gap-8">
          <button class="btn btn-primary" onclick="estimateFromPlan()" style="flex:1;">
            Generate Estimate from Plans
          </button>
          <button class="btn btn-secondary" onclick="trainFromPlan()">
            Add to Training Data
          </button>
        </div>
      </div>
    </div>
  `;
}

function estimateFromPlan() {
  if (!parsedPlan) return;
  const sqft     = parseInt(document.getElementById('pe-sqft')?.value) || parsedPlan.sqft.best || 2500;
  const stories  = parseInt(document.getElementById('pe-stories')?.value) || 1;
  const lot      = document.getElementById('pe-lot')?.value || 'subdivision';
  const features = Array.from($$('.pe-feature:checked')).map(cb => cb.value);

  // Store confirmed plan data
  parsedPlan._confirmed = { sqft, stories, lot, features };

  // Switch to estimate tab pre-filled
  estimatorTab = 'estimate';
  $$('.tab-btn').forEach(b => {
    const o = b.getAttribute('onclick') || '';
    b.classList.toggle('active', o.includes("'estimate'"));
  });
  const c = document.getElementById('estimator-tab-content');
  c.innerHTML = renderEstimateForm({ sqft, stories, lot, features });
  bindEstimatorSliders();
  // Auto-run
  setTimeout(runEstimate, 100);
  toast('Plan data loaded into estimate');
}

function trainFromPlan() {
  if (!parsedPlan) { toast('Upload a plan first', 'error'); return; }
  const sqft = parseInt(document.getElementById('pe-sqft')?.value) || parsedPlan.sqft.best || 0;
  const stories = parseInt(document.getElementById('pe-stories')?.value) || 1;
  const lot   = document.getElementById('pe-lot')?.value || 'subdivision';
  const features = Array.from($$('.pe-feature:checked')).map(cb => cb.value);
  trainingPlan = { sqft, stories, lot, features, fileName: parsedPlan.fileName, rooms: parsedPlan.rooms };
  openAddTrainingJobModal(trainingPlan);
}

// Plan viewer functions
async function loadPlanViewer(file) {
  try {
    const buf = await file.arrayBuffer();
    _pdfDoc   = await pdfjsLib.getDocument({ data: buf }).promise;
    _pdfPage  = 1;
    _pdfScale = 1.4;
    document.getElementById('plan-viewer-wrap').style.display = 'block';
    document.getElementById('plan-viewer-label').textContent  = file.name;
    await renderPlanPage(_pdfPage);
  } catch (e) {
    console.warn('Plan viewer error:', e);
  }
}

async function renderPlanPage(pageNum) {
  if (!_pdfDoc) return;
  const page     = await _pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale: _pdfScale });
  const canvas   = document.getElementById('plan-canvas');
  if (!canvas) return;
  const ctx      = canvas.getContext('2d');
  canvas.height  = viewport.height;
  canvas.width   = viewport.width;
  await page.render({ canvasContext: ctx, viewport }).promise;
  const indicator = document.getElementById('plan-page-indicator');
  if (indicator) indicator.textContent = `Page ${pageNum} of ${_pdfDoc.numPages}`;
}

async function planPagePrev() {
  if (!_pdfDoc || _pdfPage <= 1) return;
  _pdfPage--;
  await renderPlanPage(_pdfPage);
}

async function planPageNext() {
  if (!_pdfDoc || _pdfPage >= _pdfDoc.numPages) return;
  _pdfPage++;
  await renderPlanPage(_pdfPage);
}

async function zoomPlan(delta) {
  _pdfScale = Math.max(0.5, Math.min(3.0, _pdfScale + delta));
  await renderPlanPage(_pdfPage);
}

/* ================================================================
   ESTIMATE FORM TAB
   ================================================================ */

function renderEstimateForm(prefill = {}) {
  const settings = DB.settings.get();
  const sqft     = prefill.sqft     || (parsedPlan?._confirmed?.sqft) || 2500;
  const stories  = prefill.stories  || (parsedPlan?._confirmed?.stories) || 1;
  const lot      = prefill.lot      || (parsedPlan?._confirmed?.lot) || 'subdivision';
  const features = prefill.features || (parsedPlan?._confirmed?.features) || [];

  const planBadge = parsedPlan ? `
    <div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--success-bg);border-radius:var(--radius-sm);margin-bottom:16px;font-size:.78rem;color:var(--success);">
      <svg viewBox="0 0 16 16" style="width:13px;height:13px;fill:var(--success)"><path d="M4 0h5l4 4v11a1 1 0 01-1 1H4a1 1 0 01-1-1V1a1 1 0 011-1z"/></svg>
      Plan loaded: ${esc(parsedPlan.fileName || 'uploaded plan')}
      <button onclick="clearPlan()" style="margin-left:auto;background:none;border:none;color:var(--success);cursor:pointer;font-size:.7rem;">✕ Clear</button>
    </div>` : `
    <div style="padding:8px 12px;background:var(--cream-dark);border-radius:var(--radius-sm);margin-bottom:16px;font-size:.78rem;color:var(--stone);display:flex;align-items:center;justify-content:space-between;">
      <span>No plan uploaded — or <a href="#" onclick="setEstimatorTab('plans');return false;" style="color:var(--gold);">upload plans first</a></span>
    </div>`;

  return `
    <div class="grid-2" style="align-items:start;">
      <!-- Input panel -->
      <div class="card">
        <div class="card-header"><span class="card-title">Project Parameters</span></div>
        <div class="card-body">
          ${planBadge}

          <div class="form-group">
            <label>Project Name / Label</label>
            <input type="text" id="est-label" placeholder="e.g. Smith Residence — Gilbert">
          </div>

          <div class="form-group">
            <label>Square Footage: <strong id="sqft-display">${Number(sqft).toLocaleString()}</strong></label>
            <input type="range" id="est-sqft" min="800" max="9000" step="50" value="${sqft}"
                   oninput="updateSqftDisplay(this.value)" onchange="runEstimate()" onmouseup="runEstimate()">
            <div class="flex-between mt-4">
              <span class="text-small text-muted">800</span>
              <input type="number" id="est-sqft-direct" value="${sqft}" style="width:90px;text-align:center;font-size:.8rem;padding:4px 8px;"
                     oninput="syncSqftSlider(this.value)">
              <span class="text-small text-muted">9,000</span>
            </div>
          </div>

          <div class="form-row form-row-2">
            <div class="form-group">
              <label>Spec Level</label>
              <select id="est-spec" onchange="runEstimate()">
                <option value="budget">Budget</option>
                <option value="standard">Standard</option>
                <option value="premium" ${!prefill.specLevel||prefill.specLevel==='premium'?'selected':''}>Premium</option>
                <option value="luxury"  ${prefill.specLevel==='luxury'?'selected':''}>Luxury</option>
              </select>
            </div>
            <div class="form-group">
              <label>Stories</label>
              <select id="est-stories" onchange="runEstimate()">
                <option value="1" ${stories===1?'selected':''}>1 Story</option>
                <option value="2" ${stories===2?'selected':''}>2 Stories</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Lot Type</label>
            <select id="est-lot" onchange="runEstimate()">
              <option value="subdivision" ${lot==='subdivision'?'selected':''}>Subdivision Lot</option>
              <option value="acreage"     ${lot==='acreage'?'selected':''}>Acreage</option>
              <option value="infill"      ${lot==='infill'?'selected':''}>Infill</option>
              <option value="sloped"      ${lot==='sloped'?'selected':''}>Sloped / Challenging</option>
              <option value="desert"      ${lot==='desert'?'selected':''}>Raw Desert</option>
            </select>
          </div>

          <div class="form-group">
            <label>Features & Add-Ons</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px;">
              ${Object.entries(EstimatorEngine.FEATURE_COSTS).map(([k, v]) => `
                <label style="display:flex;align-items:center;gap:8px;font-size:.79rem;text-transform:none;letter-spacing:0;color:var(--brown);cursor:pointer;font-weight:400;">
                  <input type="checkbox" value="${k}" class="feature-cb"
                         style="accent-color:var(--gold);width:14px;height:14px;"
                         ${features.includes(k) ? 'checked' : ''}
                         onchange="runEstimate()">
                  <span>${v.label}</span>
                  <span style="color:var(--stone-light);font-size:.68rem;margin-left:auto;">${fmt$(v.cost,true)}</span>
                </label>`).join('')}
            </div>
          </div>

          <div class="divider"></div>

          <div class="form-row form-row-2">
            <div class="form-group">
              <label>Overhead: <strong id="oh-display">${settings.defaultOverhead||8}%</strong></label>
              <input type="range" id="est-overhead" min="0" max="25" value="${settings.defaultOverhead||8}"
                     oninput="updateOHDisplay(this.value); runEstimate()">
            </div>
            <div class="form-group">
              <label>Margin: <strong id="mg-display">${settings.defaultMargin||0}%</strong></label>
              <input type="range" id="est-margin" min="0" max="35" value="${settings.defaultMargin||0}"
                     oninput="updateMGDisplay(this.value); runEstimate()">
            </div>
          </div>

          <button class="btn btn-primary w-full mt-8" onclick="runEstimate()">
            <svg viewBox="0 0 20 20" style="width:14px;height:14px;fill:currentColor;"><path fill-rule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clip-rule="evenodd"/></svg>
            Generate Estimate
          </button>
        </div>
      </div>

      <!-- Results panel -->
      <div id="estimate-results">
        <div class="card">
          <div class="card-body" style="text-align:center;padding:60px 20px;">
            <div style="font-family:var(--font-serif);font-size:1.15rem;color:var(--stone);">Set parameters and generate</div>
            <p class="text-muted text-small mt-8">Full line-item breakdown will appear here.</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function clearPlan() {
  parsedPlan = null;
  setEstimatorTab('estimate');
}

function bindEstimatorSliders() {
  const el = document.getElementById('est-sqft');
  if (el) { el.addEventListener('change', runEstimate); el.addEventListener('mouseup', runEstimate); }
}

function updateSqftDisplay(v) {
  const d = document.getElementById('sqft-display');
  if (d) d.textContent = Number(v).toLocaleString();
  const di = document.getElementById('est-sqft-direct');
  if (di) di.value = v;
}

function syncSqftSlider(v) {
  const s = document.getElementById('est-sqft');
  if (s) { s.value = v; updateSqftDisplay(v); runEstimate(); }
}

function updateOHDisplay(v) { const e = document.getElementById('oh-display'); if(e) e.textContent = v+'%'; }
function updateMGDisplay(v) { const e = document.getElementById('mg-display'); if(e) e.textContent = v+'%'; }

function getCheckedFeatures() {
  return $$('.feature-cb:checked').map(cb => cb.value);
}

function runEstimate() {
  const sqft    = parseInt(document.getElementById('est-sqft-direct')?.value || document.getElementById('est-sqft')?.value || 2500);
  const spec    = document.getElementById('est-spec')?.value || 'premium';
  const stories = parseInt(document.getElementById('est-stories')?.value || 1);
  const lot     = document.getElementById('est-lot')?.value || 'subdivision';
  const oh      = parseInt(document.getElementById('est-overhead')?.value || 8);
  const mg      = parseInt(document.getElementById('est-margin')?.value || 0);
  const features = getCheckedFeatures();

  const result = EstimatorEngine.estimate({ sqft, specLevel: spec, stories, lotType: lot, features, overhead: oh, margin: mg });
  lastEstimate = result;

  // Attach plan metadata if available
  if (parsedPlan) {
    lastEstimate.planData = {
      fileName: parsedPlan.fileName,
      rooms:    parsedPlan.rooms,
      pages:    parsedPlan.pageCount,
    };
  }

  renderEstimateResults(result);
}

function renderEstimateResults(r) {
  const container = document.getElementById('estimate-results');
  if (!container) return;
  const confColor = r.confidence.color;

  const planInfo = r.planData ? `
    <div style="padding:8px 12px;background:var(--success-bg);border-radius:var(--radius-sm);margin-bottom:12px;font-size:.75rem;color:var(--success);">
      ✓ Based on ${esc(r.planData.fileName || 'uploaded plan')}
      ${r.planData.rooms?.bedrooms ? ` · ${r.planData.rooms.bedrooms}bd` : ''}
      ${r.planData.rooms?.bathrooms ? `/${r.planData.rooms.bathrooms}ba` : ''}
    </div>` : '';

  const featsHtml = r.featureBreakdown.length ? `
    <div class="divider"></div>
    <div class="section-label">Add-Ons</div>
    ${r.featureBreakdown.map(f => `
      <div class="category-row">
        <span class="category-name">${f.label}</span>
        <span class="category-amount">${fmt$(f.cost)}</span>
      </div>`).join('')}
  ` : '';

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Estimate</span>
        <div class="flex-center gap-8">
          <button class="btn btn-secondary btn-sm" onclick="saveCurrentEstimate()">Save</button>
          <button class="btn btn-primary btn-sm" onclick="exportEstimatePDF()">Export PDF</button>
        </div>
      </div>
      <div class="card-body">
        ${planInfo}
        <div class="estimate-result">
          <div class="estimate-total">${fmt$(r.total)}</div>
          <div class="estimate-range">Range: ${fmt$(r.low)} – ${fmt$(r.high)}</div>
          <div class="flex-between mt-12">
            <span class="text-small text-muted">${Number(r.params.sqft).toLocaleString()} sqft · ${fmt$(r.sqftCost)}/sqft</span>
            <span class="badge" style="background:${confColor}20;color:${confColor};">
              ${r.confidence.label} (${r.confidence.score}%)
            </span>
          </div>
          <div class="confidence-bar-wrap">
            <span class="confidence-label">Confidence</span>
            <div class="progress-wrap" style="flex:1;"><div class="progress-bar" style="width:${r.confidence.score}%;background:${confColor};"></div></div>
            <span class="text-small text-muted">${r.similarJobs} training jobs</span>
          </div>
        </div>

        <div class="section-label mt-20">Cost Breakdown</div>
        ${r.breakdown.map(c => {
          const pct = Math.round((c.amount / r.constructionCost) * 100);
          return `
            <div class="category-row">
              <span class="category-name">${c.label}</span>
              <span class="category-pct">${pct}%</span>
              <span class="category-amount">${fmt$(c.amount)}</span>
            </div>`;
        }).join('')}

        ${featsHtml}

        <div class="divider"></div>
        <div class="category-row"><span class="category-name text-muted">Hard Cost Subtotal</span><span class="category-amount">${fmt$(r.hardCostTotal)}</span></div>
        ${r.params.overhead > 0 ? `<div class="category-row"><span class="category-name text-muted">Overhead (${r.params.overhead}%)</span><span class="category-amount">${fmt$(r.overhead)}</span></div>` : ''}
        ${r.params.margin > 0   ? `<div class="category-row"><span class="category-name text-muted">Gross Margin (${r.params.margin}%)</span><span class="category-amount">${fmt$(r.margin)}</span></div>` : ''}
        <div class="category-row" style="border-top:2px solid var(--sand);margin-top:4px;padding-top:12px;">
          <span style="font-weight:600;color:var(--brown);">Total</span>
          <span style="font-weight:700;font-size:1.05rem;color:var(--brown);">${fmt$(r.total)}</span>
        </div>

        ${r.confidence.score < 60 ? `
          <div style="margin-top:16px;padding:12px 14px;background:var(--warning-bg);border-radius:var(--radius-sm);font-size:.78rem;color:var(--warning);">
            ⚠ Low confidence — add more training jobs to improve accuracy for this spec level.
            <a href="#" onclick="setEstimatorTab('training');return false;" style="color:var(--warning);font-weight:600;"> Add now →</a>
          </div>` : ''}
      </div>
    </div>
  `;
}

function saveCurrentEstimate() {
  if (!lastEstimate) return;
  const label = document.getElementById('est-label')?.value?.trim() || 'Untitled Estimate';
  DB.estimates.add({ label, ...lastEstimate });
  toast('Estimate saved');
}

function exportEstimatePDF() {
  if (!lastEstimate) return;
  const r = lastEstimate;
  const label = document.getElementById('est-label')?.value?.trim() || 'Millhouse Estimate';
  const settings = DB.settings.get();
  const planNote = r.planData ? `Plans: ${r.planData.fileName}` : '';

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head><title>${label}</title>
  <style>
    body{font-family:Georgia,serif;max-width:720px;margin:40px auto;color:#2e1f0e;font-size:14px;padding:0 20px;}
    h1{font-size:28px;font-weight:400;margin-bottom:4px;}
    .sub{color:#8a7a6a;font-size:12px;margin-bottom:28px;}
    .total{font-size:38px;font-weight:400;margin:8px 0;}
    .range{color:#8a7a6a;font-size:13px;}
    table{width:100%;border-collapse:collapse;margin-top:20px;}
    th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#8a7a6a;padding:6px 0;border-bottom:1px solid #ede0cc;}
    td{padding:7px 0;border-bottom:1px solid #f5ede0;font-size:13px;}
    .total-row td{font-weight:600;font-size:15px;border-top:2px solid #ede0cc;border-bottom:none;padding-top:12px;}
    .footer{margin-top:40px;font-size:11px;color:#b5a898;border-top:1px solid #ede0cc;padding-top:16px;}
  </style></head><body>
  <div style="color:#8a7a6a;font-size:11px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:24px;">${settings.companyName} · ${settings.roc}</div>
  <h1>${label}</h1>
  <div class="sub">${new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})} · ${Number(r.params.sqft).toLocaleString()} sqft · ${specLabel(r.params.specLevel)} · ${r.params.stories} stor${r.params.stories===1?'y':'ies'}${planNote ? ' · ' + planNote : ''}</div>
  <div class="total">${fmt$(r.total)}</div>
  <div class="range">Range: ${fmt$(r.low)} – ${fmt$(r.high)} &nbsp;·&nbsp; ${fmt$(r.sqftCost)}/sqft</div>
  <table>
    <thead><tr><th>Category</th><th style="text-align:right;">Amount</th><th style="text-align:right;">%</th></tr></thead>
    <tbody>
      ${r.breakdown.map(c=>`<tr><td>${c.label}</td><td style="text-align:right;">${fmt$(c.amount)}</td><td style="text-align:right;color:#8a7a6a;">${Math.round((c.amount/r.constructionCost)*100)}%</td></tr>`).join('')}
      ${r.featureBreakdown.map(f=>`<tr><td>${f.label}</td><td style="text-align:right;">${fmt$(f.cost)}</td><td style="text-align:right;color:#8a7a6a;">—</td></tr>`).join('')}
      <tr><td colspan="3" style="padding-top:8px;"></td></tr>
      <tr><td>Hard Cost Subtotal</td><td style="text-align:right;font-weight:500;">${fmt$(r.hardCostTotal)}</td><td></td></tr>
      ${r.params.overhead > 0 ? `<tr><td>Overhead (${r.params.overhead}%)</td><td style="text-align:right;">${fmt$(r.overhead)}</td><td></td></tr>` : ''}
      ${r.params.margin  > 0  ? `<tr><td>Gross Margin (${r.params.margin}%)</td><td style="text-align:right;">${fmt$(r.margin)}</td><td></td></tr>` : ''}
    </tbody>
    <tfoot><tr class="total-row"><td>Total</td><td style="text-align:right;">${fmt$(r.total)}</td><td></td></tr></tfoot>
  </table>
  <div class="footer">${settings.companyName} · ${settings.phone} · ${settings.email} · ${settings.roc}<br>Preliminary estimate — subject to final plans, specifications, and site conditions. Valid 30 days.</div>
  </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 500);
}

/* ================================================================
   SAVED ESTIMATES
   ================================================================ */

function renderSavedEstimates() {
  const estimates = DB.estimates.list().sort((a,b) => b.createdAt?.localeCompare(a.createdAt||''));
  return `
    <div class="card">
      <div class="card-header"><span class="card-title">Saved Estimates (${estimates.length})</span></div>
      <div style="overflow-x:auto;">
        ${estimates.length === 0
          ? `<div class="empty-state" style="padding:40px;"><div class="empty-state-title">No saved estimates</div><p>Generate and save estimates from the New Estimate tab.</p></div>`
          : `<table>
              <thead><tr><th>Label</th><th>Sqft</th><th>Spec</th><th>Plans</th><th>Total</th><th>$/sqft</th><th>Saved</th><th></th></tr></thead>
              <tbody>
                ${estimates.map(e => `
                  <tr>
                    <td style="font-weight:500;">${esc(e.label)}</td>
                    <td>${Number(e.params?.sqft||0).toLocaleString()}</td>
                    <td>${specLabel(e.params?.specLevel||'')}</td>
                    <td class="td-muted text-small">${e.planData ? `<span class="badge badge-green" style="font-size:.65rem;">✓ ${esc(e.planData.fileName||'plan')}</span>` : '—'}</td>
                    <td class="td-mono" style="font-weight:500;">${fmt$(e.total)}</td>
                    <td class="td-muted">${fmt$(e.sqftCost)}</td>
                    <td class="td-muted">${fmtDate(e.createdAt)}</td>
                    <td>
                      <button class="btn-icon" onclick="deleteEstimate('${e.id}')">
                        <svg viewBox="0 0 20 20" style="width:13px;height:13px;fill:currentColor;"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
                      </button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>`}
      </div>
    </div>`;
}

function deleteEstimate(id) {
  DB.estimates.delete(id);
  renderEstimatorTab('saved');
  toast('Estimate deleted');
}

/* ================================================================
   TRAINING DATA
   ================================================================ */

function renderTrainingData() {
  const jobs = DB.trainingJobs.list();
  return `
    <div class="flex-between mb-16">
      <div>
        <div class="section-label">Training Jobs (${jobs.length})</div>
        <p class="text-small text-muted">Each real job — especially with plans attached — sharpens the estimator. Aim for 3+ jobs per spec level.</p>
      </div>
      <div class="flex-center gap-8">
        <button class="btn btn-secondary btn-sm" onclick="setEstimatorTab('plans');return false;">Upload Plans First</button>
        <button class="btn btn-primary btn-sm" onclick="openAddTrainingJobModal()">+ Add Completed Job</button>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Job</th><th>Sqft</th><th>Spec</th><th>Stories</th><th>Lot</th><th>Features</th><th>Total Cost</th><th>$/sqft</th><th>Plans</th><th></th></tr>
        </thead>
        <tbody>
          ${jobs.length === 0
            ? `<tr><td colspan="10"><div class="empty-state" style="padding:30px;"><div class="empty-state-title">No training jobs yet</div><p>Add your completed builds to train the estimator.</p></div></td></tr>`
            : jobs.map(j => `
              <tr>
                <td style="font-weight:500;">${esc(j.label)}</td>
                <td>${Number(j.sqft||0).toLocaleString()}</td>
                <td>${specLabel(j.specLevel||'standard')}</td>
                <td>${j.stories||1}</td>
                <td class="td-muted">${j.lotType||'subdivision'}</td>
                <td class="td-muted text-small">${(j.features||[]).map(f=>EstimatorEngine.FEATURE_COSTS[f]?.label||f).join(', ')||'—'}</td>
                <td class="td-mono" style="font-weight:500;">${fmt$(j.totalCost)}</td>
                <td class="td-muted">${j.sqft ? fmt$(Math.round(j.totalCost/j.sqft)) : '—'}</td>
                <td>${j.planData ? `<span class="badge badge-green" style="font-size:.65rem;">✓ ${esc(j.planData.fileName||'plan')}</span>` : '<span class="badge badge-stone" style="font-size:.65rem;">—</span>'}</td>
                <td>
                  <button class="btn-icon" onclick="deleteTrainingJob('${j.id}')">
                    <svg viewBox="0 0 20 20" style="width:13px;height:13px;fill:currentColor;"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
                  </button>
                </td>
              </tr>`).join('')}
        </tbody>
      </table>
    </div>

    <div class="card mt-16">
      <div class="card-header"><span class="card-title">How Plan Training Works</span></div>
      <div class="card-body">
        <p style="font-size:.85rem;color:var(--stone);line-height:1.7;">
          <strong style="color:var(--brown);">1. Upload plans</strong> from the Plan Analysis tab. The estimator reads them automatically — square footage, room layout, stories, features.<br><br>
          <strong style="color:var(--brown);">2. Add real costs</strong> from completed jobs. The more detailed the cost breakdown, the more precisely the estimator learns each trade category.<br><br>
          <strong style="color:var(--brown);">3. Run future estimates</strong> from new plans. The system finds the most similar past jobs and weights their cost patterns. Confidence grows with each job you add.
        </p>
      </div>
    </div>
  `;
}

function openAddTrainingJobModal(prefill = null) {
  const p = prefill || {};
  openModal('Add Completed Job', `
    <div class="form-group">
      <label>Job Label</label>
      <input type="text" id="tj-label" placeholder="e.g. Thompson — Mesa 2024" value="${p.fileName ? p.fileName.replace('.pdf','') : ''}">
    </div>

    ${p.fileName ? `
      <div style="padding:8px 12px;background:var(--success-bg);border-radius:var(--radius-sm);margin-bottom:14px;font-size:.78rem;color:var(--success);">
        ✓ Plan pre-loaded: ${esc(p.fileName)}
        ${p.rooms?.bedrooms ? ` · ${p.rooms.bedrooms}bd` : ''}
        ${p.rooms?.bathrooms ? `/${p.rooms.bathrooms}ba` : ''}
      </div>` : `
      <div class="form-group">
        <label>Upload Plans (optional — improves future matching)</label>
        <div id="tj-plan-zone" style="border:1px dashed var(--sand-dark);border-radius:var(--radius-sm);padding:14px;text-align:center;cursor:pointer;font-size:.8rem;color:var(--stone);"
             onclick="document.getElementById('tj-plan-file').click()">
          Drop PDF plans here or click to upload
        </div>
        <input type="file" id="tj-plan-file" accept=".pdf" style="display:none;" onchange="loadTrainingPlan(this.files[0])">
        <div id="tj-plan-status" style="margin-top:6px;font-size:.75rem;color:var(--success);"></div>
      </div>`}

    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Square Footage</label>
        <input type="number" id="tj-sqft" value="${p.sqft||''}" placeholder="0">
      </div>
      <div class="form-group">
        <label>Spec Level</label>
        <select id="tj-spec">
          <option value="budget">Budget</option>
          <option value="standard">Standard</option>
          <option value="premium" selected>Premium</option>
          <option value="luxury">Luxury</option>
        </select>
      </div>
    </div>
    <div class="form-row form-row-2">
      <div class="form-group">
        <label>Stories</label>
        <select id="tj-stories">
          <option value="1" ${(p.stories||1)===1?'selected':''}>1 Story</option>
          <option value="2" ${p.stories===2?'selected':''}>2 Stories</option>
        </select>
      </div>
      <div class="form-group">
        <label>Lot Type</label>
        <select id="tj-lot">
          <option value="subdivision" ${(p.lot||'subdivision')==='subdivision'?'selected':''}>Subdivision</option>
          <option value="acreage"     ${p.lot==='acreage'?'selected':''}>Acreage</option>
          <option value="infill"      ${p.lot==='infill'?'selected':''}>Infill</option>
          <option value="sloped"      ${p.lot==='sloped'?'selected':''}>Sloped</option>
          <option value="desert">Raw Desert</option>
        </select>
      </div>
    </div>

    <div class="form-group">
      <label>Total Final Hard Cost ($) <span style="font-weight:400;text-transform:none;letter-spacing:0;">— your actual cost before fee/margin</span></label>
      <input type="number" id="tj-cost" placeholder="0">
    </div>

    <div class="section-label" style="margin-bottom:8px;">Cost Breakdown by Trade (optional — greatly improves estimator)</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;">
      ${EstimatorEngine.CATEGORIES.map(c => `
        <div class="form-group" style="margin-bottom:8px;">
          <label style="font-size:.68rem;">${c.label}</label>
          <input type="number" class="tj-cat" data-key="${c.key}" placeholder="0" style="font-size:.8rem;padding:6px 8px;">
        </div>`).join('')}
    </div>

    <div class="form-group mt-8">
      <label>Features Included</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px;">
        ${Object.entries(EstimatorEngine.FEATURE_COSTS).map(([k, v]) => `
          <label style="display:flex;align-items:center;gap:8px;font-size:.79rem;text-transform:none;letter-spacing:0;color:var(--brown);cursor:pointer;font-weight:400;">
            <input type="checkbox" value="${k}" class="tj-feature" ${(p.features||[]).includes(k)?'checked':''} style="accent-color:var(--gold);width:14px;height:14px;">
            ${v.label}
          </label>`).join('')}
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveTrainingJob('${p.fileName||''}')">Add to Training Data</button>
  `);
}

async function loadTrainingPlan(file) {
  if (!file) return;
  const status = document.getElementById('tj-plan-status');
  if (status) status.textContent = 'Reading plan…';
  try {
    const parsed = await PlanParser.extractFromFile(file);
    trainingPlan = { ...parsed, fileName: file.name };
    if (parsed.sqft.best) {
      const sqftEl = document.getElementById('tj-sqft');
      if (sqftEl) sqftEl.value = parsed.sqft.best;
    }
    if (parsed.stories === 2) {
      const stEl = document.getElementById('tj-stories');
      if (stEl) stEl.value = '2';
    }
    parsed.features.forEach(f => {
      const cb = document.querySelector(`.tj-feature[value="${f}"]`);
      if (cb) cb.checked = true;
    });
    const zone = document.getElementById('tj-plan-zone');
    if (zone) {
      zone.style.background = 'var(--success-bg)';
      zone.style.borderColor = 'var(--success)';
      zone.textContent = `✓ ${file.name} (${parsed.pageCount} pages)`;
    }
    if (status) status.textContent = `Extracted: ${PlanParser.summarize(parsed)}`;
  } catch (e) {
    if (status) status.textContent = `Could not read plan: ${e.message}`;
  }
}

function saveTrainingJob(planFileHint) {
  const label = document.getElementById('tj-label')?.value?.trim();
  const sqft  = parseFloat(document.getElementById('tj-sqft')?.value) || 0;
  const cost  = parseFloat(document.getElementById('tj-cost')?.value) || 0;
  if (!label || !sqft || !cost) { toast('Fill in label, sqft, and total cost', 'error'); return; }

  const features  = $$('.tj-feature:checked').map(cb => cb.value);
  const catInputs = $$('.tj-cat');
  const breakdown = {};
  catInputs.forEach(inp => {
    const v = parseFloat(inp.value) || 0;
    if (v > 0) breakdown[inp.dataset.key] = v;
  });

  const job = {
    label,
    sqft,
    specLevel: document.getElementById('tj-spec')?.value || 'premium',
    stories:   parseInt(document.getElementById('tj-stories')?.value) || 1,
    lotType:   document.getElementById('tj-lot')?.value || 'subdivision',
    features,
    totalCost: cost,
    breakdown: Object.keys(breakdown).length ? breakdown : null,
    planData:  (trainingPlan || planFileHint) ? {
      fileName: trainingPlan?.fileName || planFileHint,
      rooms:    trainingPlan?.rooms,
      sqftData: trainingPlan?.sqft,
    } : null,
  };

  DB.trainingJobs.add(job);
  trainingPlan = null;
  closeModal();
  renderEstimatorTab('training');
  toast(`Training job added — ${DB.trainingJobs.list().length} total jobs`);
}

function deleteTrainingJob(id) {
  DB.trainingJobs.delete(id);
  renderEstimatorTab('training');
  toast('Training job removed');
}
