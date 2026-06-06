/**
 * mobile.js — Millhouse Built
 * Handles sidebar hamburger toggle, overlay close, nav-item close,
 * and swipe gestures for the mobile sidebar.
 */

(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  Constants                                                           */
  /* ------------------------------------------------------------------ */
  const MOBILE_BREAKPOINT = 768;
  const SWIPE_EDGE_WIDTH   = 30;   // px from left edge that triggers open swipe
  const SWIPE_MIN_DISTANCE = 50;   // minimum px swipe to register
  const SWIPE_MAX_VERTICAL = 80;   // ignore if too much vertical movement
  const BODY_OPEN_CLASS    = 'sidebar-open';

  /* ------------------------------------------------------------------ */
  /*  State                                                               */
  /* ------------------------------------------------------------------ */
  let touchStartX = 0;
  let touchStartY = 0;
  let swipeTracking = false;

  /* ------------------------------------------------------------------ */
  /*  Helpers                                                             */
  /* ------------------------------------------------------------------ */
  function isMobile() {
    return window.innerWidth <= MOBILE_BREAKPOINT;
  }

  function isSidebarOpen() {
    return document.body.classList.contains(BODY_OPEN_CLASS);
  }

  function openSidebar() {
    document.body.classList.add(BODY_OPEN_CLASS);
    const btn = document.getElementById('mobile-menu-btn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    document.body.classList.remove(BODY_OPEN_CLASS);
    const btn = document.getElementById('mobile-menu-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function toggleSidebar() {
    if (isSidebarOpen()) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Build hamburger button                                              */
  /* ------------------------------------------------------------------ */
  function createHamburgerButton() {
    if (document.getElementById('mobile-menu-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'mobile-menu-btn';
    btn.setAttribute('aria-label', 'Open navigation menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'sidebar');

    // Three bars
    for (let i = 0; i < 3; i++) {
      const bar = document.createElement('span');
      bar.className = 'bar';
      btn.appendChild(bar);
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleSidebar();
    });

    document.body.appendChild(btn);
  }

  /* ------------------------------------------------------------------ */
  /*  Build sidebar overlay                                               */
  /* ------------------------------------------------------------------ */
  function createOverlay() {
    if (document.getElementById('sidebar-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    overlay.addEventListener('click', function () {
      closeSidebar();
    });

    document.body.appendChild(overlay);
  }

  /* ------------------------------------------------------------------ */
  /*  Close sidebar when a nav item is clicked                           */
  /* ------------------------------------------------------------------ */
  function bindNavItemClose() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    sidebar.addEventListener('click', function (e) {
      // Find closest nav item / nav link anchor
      const target = e.target.closest('.nav-item, .nav-link, [data-page]');
      if (target && isMobile() && isSidebarOpen()) {
        // Short delay so the click registers before closing
        setTimeout(closeSidebar, 80);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Swipe gestures                                                      */
  /* ------------------------------------------------------------------ */
  function onTouchStart(e) {
    if (!isMobile()) return;

    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;

    // Only track swipe-open if touch starts in the left edge zone
    // and the sidebar is currently closed.
    // Track swipe-close if sidebar is open (any position).
    swipeTracking =
      (!isSidebarOpen() && touchStartX <= SWIPE_EDGE_WIDTH) ||
      isSidebarOpen();
  }

  function onTouchEnd(e) {
    if (!isMobile() || !swipeTracking) return;
    swipeTracking = false;

    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;

    const deltaX = touchEndX - touchStartX;
    const deltaY = Math.abs(touchEndY - touchStartY);

    // Ignore swipes that are primarily vertical
    if (deltaY > SWIPE_MAX_VERTICAL) return;

    if (!isSidebarOpen() && deltaX > SWIPE_MIN_DISTANCE) {
      // Swipe right from left edge → open
      openSidebar();
    } else if (isSidebarOpen() && deltaX < -SWIPE_MIN_DISTANCE) {
      // Swipe left → close
      closeSidebar();
    }
  }

  function bindSwipeGestures() {
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend',   onTouchEnd,   { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /*  Respond to viewport resize                                          */
  /* ------------------------------------------------------------------ */
  function onResize() {
    if (!isMobile()) {
      // On desktop, always show sidebar, remove open class
      closeSidebar();
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Escape key closes sidebar                                           */
  /* ------------------------------------------------------------------ */
  function bindKeyboard() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isSidebarOpen()) {
        closeSidebar();
        const btn = document.getElementById('mobile-menu-btn');
        if (btn) btn.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Init                                                                */
  /* ------------------------------------------------------------------ */
  function init() {
    createHamburgerButton();
    createOverlay();
    bindNavItemClose();
    bindSwipeGestures();
    bindKeyboard();

    window.addEventListener('resize', onResize);

    // If somehow the sidebar-open class was left on body at load on desktop, clear it
    if (!isMobile()) {
      closeSidebar();
    }
  }

  /* Run after DOM is ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ------------------------------------------------------------------ */
  /*  Public API (optional, for other scripts)                            */
  /* ------------------------------------------------------------------ */
  window.MobileMenu = {
    open:   openSidebar,
    close:  closeSidebar,
    toggle: toggleSidebar
  };

}());
