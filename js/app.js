/* ============================================================
   MILLHOUSE BUILT — App Router & Init
   ============================================================ */

const App = (() => {
  let _currentPage = 'dashboard';

  function nav(page, params = {}) {
    _currentPage = page;

    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    // Route to page renderer
    switch (page) {
      case 'dashboard':  renderDashboard();  break;
      case 'projects':   renderProjects(params.projectId || null); break;
      case 'estimator':  estimatorTab = 'estimate'; renderEstimator(); break;
      case 'budget':     renderBudget();     break;
      case 'schedule':
        renderSchedule();
        requestAnimationFrame(initSchedulePhases);
        break;
      case 'clients':    renderClients(params.clientId || null); break;
      case 'invoices':   renderInvoices(params.projectId || null); break;
      case 'bids':       renderBids();       break;
      case 'subs':       renderSubs();       break;
      case 'settings':   renderSettings();   break;
      default:           renderDashboard();
    }

    // Scroll to top
    document.getElementById('main').scrollTop = 0;
  }

  function openProject(id) {
    _currentPage = 'projects';
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === 'projects');
    });
    projectTab = 'overview';
    renderProjectDetail(id);
    document.getElementById('main').scrollTop = 0;
  }

  return {
    nav,
    openProject,
    get currentPage() { return _currentPage; },
  };
})();

// --- Wire up nav clicks ---
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    App.nav(item.dataset.page);
  });
});

// --- Service Worker ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  loadPersistedBaseRates();
  App.nav('dashboard');
});
