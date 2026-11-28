(function () {
  // Optional Pixel / Analytics IDs (set your client's live IDs here when ready)
  window.SD_CONFIG = window.SD_CONFIG || {
    GA4_ID: '',        // e.g. 'G-XXXXXXXXXX'
    META_PIXEL_ID: ''  // e.g. '123456789012345'
  };

  // Load GA4 if configured
  if (window.SD_CONFIG.GA4_ID) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + window.SD_CONFIG.GA4_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', window.SD_CONFIG.GA4_ID);
  }

  // Load Meta Pixel if configured
  if (window.SD_CONFIG.META_PIXEL_ID) {
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', window.SD_CONFIG.META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  function getIds() {
    let vid = localStorage.getItem('sd_vid');
    if (!vid) {
      vid = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('sd_vid', vid);
    }
    let sid = sessionStorage.getItem('sd_sid');
    if (!sid) {
      sid = 's_' + Math.random().toString(36).slice(2);
      sessionStorage.setItem('sd_sid', sid);
    }
    return { vid, sid };
  }

  window.sdTrack = function (eventName, details) {
    try {
      const { vid, sid } = getIds();
      const payload = {
        event: eventName,
        page: window.location.pathname || '/',
        referrer: document.referrer || '',
        visitorId: vid,
        sessionId: sid,
        device: window.innerWidth < 768 ? 'mobile' : 'desktop',
        details: details || {}
      };

      const body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
      }

      // Forward to GA4 & Meta Pixel if active
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, details || {});
      }
      if (typeof window.fbq === 'function') {
        const fbMap = {
          add_to_cart: 'AddToCart',
          begin_checkout: 'InitiateCheckout',
          email_signup: 'Lead',
          purchase: 'Purchase',
          pack_selected: 'ViewContent'
        };
        if (fbMap[eventName]) window.fbq('track', fbMap[eventName], details || {});
      }
    } catch (_) {}
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.sdTrack('page_view', { title: document.title });

    // Track Amazon outbound clicks
    document.querySelectorAll('a[href*="amazon.com"]').forEach((a) => {
      a.addEventListener('click', () => window.sdTrack('amazon_click', { text: a.textContent.trim() }));
    });

    // Wire 15% off popup form to /api/subscribe
    const discountForm = document.getElementById('discountForm');
    if (discountForm) {
      discountForm.addEventListener('submit', () => {
        const email = document.getElementById('discountEmail')?.value?.trim();
        if (email) {
          window.sdTrack('email_signup', { source: 'discount_popup' });
          fetch('/api/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, source: 'discount_popup' })
          }).catch(() => {});
        }
      });
    }

    // Wire footer newsletter form to /api/subscribe
    document.querySelectorAll('.newsletter-form').forEach((form) => {
      const btn = form.querySelector('.newsletter-btn');
      const input = form.querySelector('.newsletter-input');
      if (btn && input) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const email = input.value.trim();
          if (!email || !email.includes('@')) return;
          window.sdTrack('email_signup', { source: 'footer_newsletter' });
          fetch('/api/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, source: 'footer_newsletter' })
          }).catch(() => {});
          btn.textContent = 'Joined!';
          input.value = '';
          setTimeout(() => { btn.textContent = 'Join'; }, 3000);
        });
      }
    });
  });
})();
