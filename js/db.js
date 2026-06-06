/* ============================================================
   MILLHOUSE BUILT — Data Layer (localStorage)
   ============================================================ */

const DB = (() => {
  const PREFIX = 'mhb_';

  function key(k) { return PREFIX + k; }

  function get(k, def = null) {
    try {
      const v = localStorage.getItem(key(k));
      return v ? JSON.parse(v) : def;
    } catch { return def; }
  }

  function set(k, v) {
    localStorage.setItem(key(k), JSON.stringify(v));
  }

  function remove(k) { localStorage.removeItem(key(k)); }

  // --- Generic CRUD helpers ---
  function getList(k) { return get(k, []); }
  function setList(k, arr) { set(k, arr); }

  function addItem(k, item) {
    const list = getList(k);
    item.id = item.id || uid();
    item.createdAt = item.createdAt || now();
    item.updatedAt = now();
    list.push(item);
    setList(k, list);
    return item;
  }

  function updateItem(k, id, patch) {
    const list = getList(k);
    const idx = list.findIndex(i => i.id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...patch, updatedAt: now() };
    setList(k, list);
    return list[idx];
  }

  function deleteItem(k, id) {
    const list = getList(k).filter(i => i.id !== id);
    setList(k, list);
  }

  function getItem(k, id) {
    return getList(k).find(i => i.id === id) || null;
  }

  // --- Namespaced stores ---
  return {
    // Projects
    projects: {
      list: ()         => getList('projects'),
      get:  (id)       => getItem('projects', id),
      add:  (p)        => addItem('projects', p),
      update: (id, p)  => updateItem('projects', id, p),
      delete: (id)     => deleteItem('projects', id),
    },
    // Clients
    clients: {
      list: ()         => getList('clients'),
      get:  (id)       => getItem('clients', id),
      add:  (c)        => addItem('clients', c),
      update: (id, c)  => updateItem('clients', id, c),
      delete: (id)     => deleteItem('clients', id),
    },
    // Estimates
    estimates: {
      list: ()         => getList('estimates'),
      get:  (id)       => getItem('estimates', id),
      add:  (e)        => addItem('estimates', e),
      update: (id, e)  => updateItem('estimates', id, e),
      delete: (id)     => deleteItem('estimates', id),
    },
    // Training jobs (for AI estimator)
    trainingJobs: {
      list: ()         => getList('training_jobs'),
      add:  (j)        => addItem('training_jobs', j),
      update: (id, j)  => updateItem('training_jobs', id, j),
      delete: (id)     => deleteItem('training_jobs', id),
    },
    // Subs / Trades
    subs: {
      list: ()         => getList('subs'),
      get:  (id)       => getItem('subs', id),
      add:  (s)        => addItem('subs', s),
      update: (id, s)  => updateItem('subs', id, s),
      delete: (id)     => deleteItem('subs', id),
    },
    // Change orders (keyed under project)
    changeOrders: {
      list: (projectId) => getList('cos').filter(c => c.projectId === projectId),
      listAll: ()        => getList('cos'),
      add:  (c)          => addItem('cos', c),
      update: (id, c)    => updateItem('cos', id, c),
      delete: (id)       => deleteItem('cos', id),
    },
    // Daily logs
    dailyLogs: {
      list: (projectId) => getList('daily_logs').filter(l => l.projectId === projectId),
      add:  (l)         => addItem('daily_logs', l),
      update: (id, l)   => updateItem('daily_logs', id, l),
      delete: (id)      => deleteItem('daily_logs', id),
    },
    // Tasks (per project)
    tasks: {
      list: (projectId) => getList('tasks').filter(t => t.projectId === projectId),
      listAll: ()        => getList('tasks'),
      add:  (t)          => addItem('tasks', t),
      update: (id, t)    => updateItem('tasks', id, t),
      delete: (id)       => deleteItem('tasks', id),
    },
    // Selections
    selections: {
      list: (projectId) => getList('selections').filter(s => s.projectId === projectId),
      add:  (s)         => addItem('selections', s),
      update: (id, s)   => updateItem('selections', id, s),
      delete: (id)      => deleteItem('selections', id),
    },
    // Settings
    settings: {
      get: ()      => get('settings', DEFAULT_SETTINGS),
      set: (s)     => set('settings', s),
      patch: (patch) => {
        const cur = get('settings', DEFAULT_SETTINGS);
        set('settings', { ...cur, ...patch });
      }
    },
    // Bid packages (one per trade per project)
    bidPackages: {
      list: (projectId) => projectId ? getList('bid_packages').filter(b => b.projectId === projectId) : getList('bid_packages'),
      get:  (id)        => getItem('bid_packages', id),
      add:  (b)         => addItem('bid_packages', b),
      update: (id, b)   => updateItem('bid_packages', id, b),
      delete: (id)      => deleteItem('bid_packages', id),
    },
    // Individual bids from subs
    bids: {
      list: (packageId)      => packageId ? getList('bids').filter(b => b.packageId === packageId) : getList('bids'),
      listByProject: (pid)   => getList('bids').filter(b => b.projectId === pid),
      get:  (id)             => getItem('bids', id),
      add:  (b)              => addItem('bids', b),
      update: (id, b)        => updateItem('bids', id, b),
      delete: (id)           => deleteItem('bids', id),
    },
    // Activity log
    activity: {
      list: () => getList('activity'),
      add:  (a) => {
        const list = getList('activity');
        list.unshift({ id: uid(), time: now(), ...a });
        if (list.length > 200) list.pop();
        setList('activity', list);
      }
    }
  };
})();

const DEFAULT_SETTINGS = {
  companyName:    'Millhouse Built',
  ownerName:      'Hunter Kelley',
  businessEntity: 'Hunter Development, LLC',
  phone:          '602.901.6044',
  email:          'hello@millhousebuilt.com',
  roc:            'ROC 365485',
  taxRate:        0,
  defaultMargin:  18,
  defaultOverhead: 12,
  baseRates:      null,  // persisted AZ_BASE_SQFT overrides
};

// Seed sample data on first run
function seedIfEmpty() {
  if (DB.projects.list().length > 0) return;

  const clientId1 = uid();
  const clientId2 = uid();

  DB.clients.add({
    id: clientId1,
    name: 'The Andersen Family',
    email: 'randersen@gmail.com',
    phone: '480.555.0192',
    address: '4821 E Desert Rose Dr, Gilbert, AZ 85298',
    notes: 'Building their forever home. Love clean lines and warm materials.',
    portal: true,
  });
  DB.clients.add({
    id: clientId2,
    name: 'Marcus & Diane Whitfield',
    email: 'mwhitfield@outlook.com',
    phone: '602.555.0348',
    address: 'Lot 14, Coolidge, AZ 85128',
    notes: 'Acreage build. Want a casita and large covered patio.',
    portal: true,
  });

  const p1 = DB.projects.add({
    name: 'Andersen — Gilbert Residence',
    clientId: clientId1,
    address: '4821 E Desert Rose Dr, Gilbert, AZ 85298',
    sqft: 3200,
    specLevel: 'premium',
    status: 'active',
    phase: 'framing',
    phaseIndex: 3,
    startDate: '2025-11-01',
    estCompleteDate: '2026-09-15',
    contractAmount: 1_240_000,
    budgetTotal: 1_050_000,
    budgetSpent: 387_400,
    notes: 'Single story, 4 bed / 3 bath, detached 3-car garage.',
    color: '#c4933a',
  });

  const p2 = DB.projects.add({
    name: 'Whitfield — Coolidge Acreage',
    clientId: clientId2,
    address: 'Lot 14, Coolidge, AZ 85128',
    sqft: 4100,
    specLevel: 'luxury',
    status: 'active',
    phase: 'design',
    phaseIndex: 1,
    startDate: '2026-03-01',
    estCompleteDate: '2027-04-01',
    contractAmount: 1_890_000,
    budgetTotal: 1_580_000,
    budgetSpent: 48_200,
    notes: 'Main house + 800 sqft casita. 2.2 acre lot.',
    color: '#5a3e28',
  });

  // Tasks
  DB.tasks.add({ projectId: p1.id, text: 'Order roofing materials', done: false, due: '2026-06-15', phase: 'framing' });
  DB.tasks.add({ projectId: p1.id, text: 'Schedule framing inspection', done: true, due: '2026-06-01', phase: 'framing' });
  DB.tasks.add({ projectId: p1.id, text: 'Confirm window delivery', done: false, due: '2026-06-20', phase: 'framing' });
  DB.tasks.add({ projectId: p2.id, text: 'Finalize floor plan with architect', done: false, due: '2026-06-30', phase: 'design' });
  DB.tasks.add({ projectId: p2.id, text: 'Submit for permit', done: false, due: '2026-07-15', phase: 'design' });

  // Selections
  DB.selections.add({ projectId: p1.id, category: 'Flooring', item: 'Wood floors — great room', value: 'White Oak 5" engineered, Natural', status: 'confirmed' });
  DB.selections.add({ projectId: p1.id, category: 'Flooring', item: 'Tile — bathrooms', value: 'Pending client selection', status: 'pending' });
  DB.selections.add({ projectId: p1.id, category: 'Cabinets', item: 'Kitchen cabinets', value: 'Shaker, Painted White, Inset', status: 'confirmed' });
  DB.selections.add({ projectId: p1.id, category: 'Countertops', item: 'Kitchen countertop', value: 'Calacatta Borghini, 3cm', status: 'confirmed' });
  DB.selections.add({ projectId: p1.id, category: 'Countertops', item: 'Bathroom countertops', value: 'Pending', status: 'pending' });
  DB.selections.add({ projectId: p1.id, category: 'Plumbing', item: 'Kitchen plumbing fixtures', value: 'Brizo, Brushed Gold', status: 'confirmed' });

  // Daily logs
  DB.dailyLogs.add({ projectId: p1.id, date: '2026-06-03', crew: '8 framers', weather: 'Clear, 98°F', progress: 'North and east exterior walls complete. Started roof decking.', issues: '', photos: [] });
  DB.dailyLogs.add({ projectId: p1.id, date: '2026-06-02', crew: '8 framers', weather: 'Partly cloudy, 94°F', progress: 'Interior walls roughed in — master suite and great room complete.', issues: 'Waiting on LVL beam delivery, pushed to Thursday.', photos: [] });

  // Change orders
  DB.changeOrders.add({ projectId: p1.id, number: 1, date: '2026-05-20', description: 'Upgrade countertops from quartz to Calacatta marble', amount: 8400, status: 'approved' });
  DB.changeOrders.add({ projectId: p1.id, number: 2, date: '2026-06-01', description: 'Add gas fireplace in great room', amount: 12500, status: 'pending' });

  // Subs
  DB.subs.add({ name: 'Desert Ridge Framing', trade: 'Framing', contact: 'Brad Oates', phone: '480.555.0211', email: 'brad@desertridgeframing.com', rating: 5, notes: 'Reliable, fast. Always cleans up.', activeProjects: [p1.id] });
  DB.subs.add({ name: 'Sonoran Plumbing', trade: 'Plumbing', contact: 'Mike Tran', phone: '602.555.0487', email: 'mike@sonoranplumbing.com', rating: 4, notes: 'Good work, sometimes slow on scheduling.', activeProjects: [p1.id, p2.id] });
  DB.subs.add({ name: 'AZ Elite Electric', trade: 'Electrical', contact: 'Carlos Reyes', phone: '480.555.0394', email: 'carlos@azelite.com', rating: 5, notes: 'Best electrician in the East Valley.', activeProjects: [p1.id] });
  DB.subs.add({ name: 'CoolRoof AZ', trade: 'Roofing', contact: 'Derrick Smith', phone: '480.555.0611', email: 'derrick@coolroofaz.com', rating: 4, notes: '', activeProjects: [] });
  DB.subs.add({ name: 'Southwest HVAC', trade: 'HVAC', contact: 'Jim Patel', phone: '602.555.0144', email: 'jim@swhvac.com', rating: 5, notes: 'Very thorough, always permitted and inspected.', activeProjects: [p2.id] });

  // Activity
  DB.activity.add({ text: 'Daily log added for Andersen — Gilbert Residence', projectId: p1.id });
  DB.activity.add({ text: 'Change order #2 submitted — gas fireplace', projectId: p1.id });
  DB.activity.add({ text: 'Whitfield project created', projectId: p2.id });

  // Seed training data
  const trainingData = [
    { label: 'Johnson — Mesa 2800sqft Premium', sqft: 2800, specLevel: 'premium', stories: 1, lotType: 'subdivision', features: ['covered_patio', 'pool'], totalCost: 892000, breakdown: { site: 22000, foundation: 58000, framing: 140000, roofing: 42000, windows: 38000, electrical: 62000, plumbing: 74000, hvac: 55000, insulation: 18000, drywall: 52000, flooring: 68000, tile: 32000, cabinets: 78000, countertops: 28000, paint: 38000, exterior: 24000, gc: 42000 } },
    { label: 'Torres — Gilbert 3400sqft Standard', sqft: 3400, specLevel: 'standard', stories: 1, lotType: 'subdivision', features: ['covered_patio'], totalCost: 820000, breakdown: { site: 18000, foundation: 68000, framing: 162000, roofing: 50000, windows: 40000, electrical: 68000, plumbing: 80000, hvac: 62000, insulation: 22000, drywall: 62000, flooring: 52000, tile: 28000, cabinets: 62000, countertops: 20000, paint: 44000, exterior: 20000, gc: 38000 } },
    { label: 'Hernandez — Queen Creek 4200sqft Luxury', sqft: 4200, specLevel: 'luxury', stories: 2, lotType: 'acreage', features: ['covered_patio', 'pool', 'casita'], totalCost: 1820000, breakdown: { site: 48000, foundation: 88000, framing: 210000, roofing: 65000, windows: 82000, electrical: 110000, plumbing: 128000, hvac: 95000, insulation: 34000, drywall: 95000, flooring: 145000, tile: 68000, cabinets: 140000, countertops: 62000, paint: 68000, exterior: 45000, gc: 82000 } },
    { label: 'Parker — Chandler 2400sqft Budget', sqft: 2400, specLevel: 'budget', stories: 1, lotType: 'subdivision', features: [], totalCost: 530000, breakdown: { site: 14000, foundation: 48000, framing: 118000, roofing: 34000, windows: 28000, electrical: 50000, plumbing: 58000, hvac: 44000, insulation: 14000, drywall: 44000, flooring: 30000, tile: 16000, cabinets: 42000, countertops: 12000, paint: 30000, exterior: 15000, gc: 28000 } },
    { label: 'Williams — San Tan 3800sqft Premium', sqft: 3800, specLevel: 'premium', stories: 1, lotType: 'acreage', features: ['covered_patio', 'detached_garage', 'casita'], totalCost: 1380000, breakdown: { site: 38000, foundation: 78000, framing: 192000, roofing: 58000, windows: 58000, electrical: 88000, plumbing: 102000, hvac: 78000, insulation: 28000, drywall: 78000, flooring: 98000, tile: 48000, cabinets: 108000, countertops: 42000, paint: 54000, exterior: 35000, gc: 60000 } },
  ];
  trainingData.forEach(j => DB.trainingJobs.add(j));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}

function now() {
  return new Date().toISOString();
}
