/**
 * Movement Science: Cookie Consent Banner, Scroll Depth & Checkslot Telemetry
 */
(function () {
  'use strict';

  // =========================================================================
  // 1. COOKIE & ANALYTICS CONSENT BANNER
  // =========================================================================
  const CONSENT_KEY = 'ms_cookie_consent';

  function initCookieBanner() {
    const existingConsent = localStorage.getItem(CONSENT_KEY);
    if (existingConsent) return; // User already made choice

    const banner = document.createElement('div');
    banner.id = 'ms-cookie-banner';
    banner.innerHTML = `
      <div class="ms-cookie-container">
        <div class="ms-cookie-text">
          <span class="ms-cookie-badge">Privacy & Quality</span>
          <p>
            We use essential cookies and privacy-safe analytics to optimize your home physiotherapy booking experience and monitor service availability across <strong>Maidenhead, Windsor & Reading</strong>. No third-party ad profiling.
          </p>
        </div>
        <div class="ms-cookie-actions">
          <button id="ms-accept-cookies" class="ms-btn-accept">Accept All</button>
          <button id="ms-essential-cookies" class="ms-btn-essential">Essential Only</button>
        </div>
      </div>
    `;

    // Inject styles
    const style = document.createElement('style');
    style.textContent = `
      #ms-cookie-banner {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        z-index: 99999;
        background: rgba(1, 29, 59, 0.96);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #ffffff;
        padding: 16px 24px;
        box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.25);
        border-top: 1px solid rgba(59, 130, 246, 0.3);
        font-family: 'Poppins', sans-serif;
        animation: msSlideUp 0.4s ease-out;
      }
      .ms-cookie-container {
        max-width: 1200px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        flex-wrap: wrap;
      }
      .ms-cookie-text {
        flex: 1;
        min-width: 280px;
      }
      .ms-cookie-badge {
        display: inline-block;
        background: rgba(59, 130, 246, 0.25);
        color: #93c5fd;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
        padding: 2px 8px;
        border-radius: 4px;
        margin-bottom: 6px;
      }
      .ms-cookie-text p {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.5;
        color: #e2e8f0;
      }
      .ms-cookie-actions {
        display: flex;
        gap: 12px;
        align-items: center;
      }
      .ms-btn-accept {
        background: #2563eb;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 8px;
        font-weight: 600;
        font-size: 13.5px;
        cursor: pointer;
        transition: all 0.2s ease;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
      }
      .ms-btn-accept:hover {
        background: #1d4ed8;
        transform: translateY(-1px);
      }
      .ms-btn-essential {
        background: transparent;
        color: #94a3b8;
        border: 1px solid #475569;
        padding: 9px 18px;
        border-radius: 8px;
        font-weight: 500;
        font-size: 13.5px;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .ms-btn-essential:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
      }
      @keyframes msSlideUp {
        from { transform: translateY(100%); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      @media (max-width: 768px) {
        #ms-cookie-banner { padding: 14px 16px; }
        .ms-cookie-actions { width: 100%; justify-content: flex-end; }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(banner);

    document.getElementById('ms-accept-cookies').addEventListener('click', function () {
      localStorage.setItem(CONSENT_KEY, 'all');
      banner.style.display = 'none';
      sendEvent('cookie_consent', { consent: 'all' });
    });

    document.getElementById('ms-essential-cookies').addEventListener('click', function () {
      localStorage.setItem(CONSENT_KEY, 'essential');
      banner.style.display = 'none';
      sendEvent('cookie_consent', { consent: 'essential' });
    });
  }

  // =========================================================================
  // 2. ANALYTICS EVENT BEACON
  // =========================================================================
  function sendEvent(eventType, eventData = {}, extra = {}) {
    const consent = localStorage.getItem(CONSENT_KEY);
    // Don't track non-essential events if user explicitly refused
    if (consent === 'essential' && eventType.startsWith('marketing')) return;

    const payload = {
      eventType,
      eventData,
      pageUrl: window.location.pathname + window.location.search,
      clientTimestamp: Date.now(),
      ...extra
    };

    const serialized = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/analytics/event', new Blob([serialized], { type: 'application/json' }));
    } else {
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
        keepalive: true
      }).catch(function () {});
    }
  }

  // =========================================================================
  // 3. SCROLL DEPTH TRACKING PER SESSION
  // =========================================================================
  function initScrollDepthTracking() {
    let maxScrollPercent = 0;
    const milestonesReached = {
      25: false,
      50: false,
      75: false,
      100: false
    };

    function calculateScroll() {
      const h = document.documentElement;
      const b = document.body;
      const scrollTop = h.scrollTop || b.scrollTop;
      const scrollHeight = (h.scrollHeight || b.scrollHeight) - h.clientHeight;
      if (scrollHeight <= 0) return 0;
      return Math.min(100, Math.round((scrollTop / scrollHeight) * 100));
    }

    let scrollTimeout = null;
    window.addEventListener('scroll', function () {
      const current = calculateScroll();
      if (current > maxScrollPercent) {
        maxScrollPercent = current;
      }

      // Check milestones
      [25, 50, 75, 100].forEach(function (m) {
        if (current >= m && !milestonesReached[m]) {
          milestonesReached[m] = true;
          sendEvent('scroll_depth', { milestone: m + '%' }, { scrollDepth: m, maxScroll: maxScrollPercent });
        }
      });

      // Debounce max scroll report
      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(function () {
        if (maxScrollPercent > 0) {
          sendEvent('scroll_depth', { maxPercent: maxScrollPercent }, { maxScroll: maxScrollPercent });
        }
      }, 3000);
    }, { passive: true });

    // Send final max scroll on page leave
    window.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && maxScrollPercent > 0) {
        sendEvent('scroll_depth', { exitPercent: maxScrollPercent }, { maxScroll: maxScrollPercent });
      }
    });
  }

  // =========================================================================
  // 4. FRONTEND CHECKSLOT ACTIONS TRACKING
  // =========================================================================
  function initCheckslotTracking() {
    // Detect if on checkslot or booking page
    const dateInput = document.querySelector('input[type="date"], #date, input[name="date"]');
    const slotSelect = document.querySelector('select[name="slot"], #slot, .slot-btn, .slot-choice');
    const phoneInput = document.querySelector('input[type="tel"], #phone, input[name="phone"]');
    const checkslotForm = document.querySelector('form[action="/checkslot"], form#checkslot-form, form');

    if (dateInput) {
      dateInput.addEventListener('change', function () {
        sendEvent('checkslot_action', { action: 'date_selected', value: dateInput.value });
      });
    }

    if (phoneInput) {
      phoneInput.addEventListener('blur', function () {
        if (phoneInput.value.length > 5) {
          sendEvent('checkslot_action', { action: 'phone_entered', length: phoneInput.value.length });
        }
      });
    }

    // Track clickable slots
    document.querySelectorAll('.slot, .slot-option, [data-slot]').forEach(function (slotEl) {
      slotEl.addEventListener('click', function () {
        const slotText = slotEl.getAttribute('data-slot') || slotEl.innerText.trim();
        sendEvent('checkslot_action', { action: 'slot_clicked', slot: slotText });
      });
    });

    if (checkslotForm && window.location.pathname.includes('checkslot')) {
      checkslotForm.addEventListener('submit', function () {
        sendEvent('checkslot_action', {
          action: 'submit_clicked',
          date: dateInput ? dateInput.value : null,
          hasPhone: !!(phoneInput && phoneInput.value)
        });
      });
    }
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initCookieBanner();
      initScrollDepthTracking();
      initCheckslotTracking();
    });
  } else {
    initCookieBanner();
    initScrollDepthTracking();
    initCheckslotTracking();
  }
})();
