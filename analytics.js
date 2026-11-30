(() => {
  'use strict';

  const measurementId = 'G-9SN5XD5ECF';
  const storageKey = 'aji-analytics-preference-v1';
  const disableKey = 'ga-disable-' + measurementId;
  const consentLifetime = 180 * 24 * 60 * 60 * 1000;
  const publicPages = new Set([
    '/', '/index.html', '/rooms.html', '/farm.html', '/story.html',
    '/gallery.html', '/find-us.html', '/privacy.html', '/photo-picker.html'
  ]);
  const platforms = {
    'booking.com': 'booking_com',
    'airbnb.com': 'airbnb',
    'agoda.com': 'agoda',
    'tripadvisor.com': 'tripadvisor'
  };
  let started = false;
  let choice;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.expires > Date.now()) choice = saved.choice;
  } catch {
    // The current page still respects preferences when storage is unavailable.
  }

  const panel = document.createElement('section');
  panel.className = 'aji-analytics-panel';
  panel.hidden = Boolean(choice);
  panel.setAttribute('aria-label', 'Analytics cookie preferences');
  panel.innerHTML = `
    <p>May we use optional Google Analytics cookies to understand how this site is used?
    You can change your choice at any time. <a href="/privacy.html">Privacy details</a></p>
    <div class="aji-analytics-actions">
      <button type="button" data-analytics-choice="denied">Reject analytics</button>
      <button type="button" data-analytics-choice="granted">Allow analytics</button>
    </div>`;

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'aji-analytics-settings';
  settings.textContent = 'Analytics choices';
  settings.setAttribute('aria-expanded', String(!panel.hidden));
  settings.addEventListener('click', () => setPanelVisible(panel.hidden));
  const placement = document.querySelector('footer') || document.querySelector('main') || document.body;
  placement.append(settings, panel);

  function setPanelVisible(visible, moveFocus = false) {
    panel.hidden = !visible;
    settings.setAttribute('aria-expanded', String(visible));
    if (visible) panel.scrollIntoView({ block: 'nearest' });
    if (moveFocus) settings.focus();
  }

  function startAnalytics() {
    if (started || choice !== 'granted' || !publicPages.has(location.pathname)) return;

    started = true;
    window[disableKey] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('js', new Date());

    // Use URLs without query strings or fragments. Keep referrer origin
    // for attribution, without sending the full referring path.
    let referrer = '';
    try {
      referrer = new URL(document.referrer).origin;
    } catch {
      // Direct visits do not have a referrer.
    }
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      cookie_expires: 180 * 24 * 60 * 60,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
      page_referrer: referrer
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  }

  function removeAnalyticsCookies() {
    for (const entry of document.cookie.split(';')) {
      const name = entry.split('=')[0].trim();
      if (!/^_ga(?:_[A-Z0-9]+)?$/.test(name)) continue;
      document.cookie = name + '=; Max-Age=0; Path=/';
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=aji-fruit-farm.lk';
    }
  }

  panel.addEventListener('click', (event) => {
    const next = event.target.closest('button[data-analytics-choice]')?.dataset.analyticsChoice;
    if (!next) return;

    choice = next;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        choice,
        expires: Date.now() + consentLifetime
      }));
    } catch {
      // The preference still applies for this page view.
    }
    setPanelVisible(false, true);
    if (choice === 'granted') {
      window[disableKey] = false;
      startAnalytics();
    } else if (started) {
      window[disableKey] = true;
      removeAnalyticsCookies();
      // Unload the tag as soon as consent is withdrawn.
      location.reload();
    }
  });

  document.addEventListener('click', (event) => {
    if (!started || choice !== 'granted' || event.defaultPrevented) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.getAttribute('aria-disabled') === 'true') return;
    const hostname = link.hostname.toLowerCase();
    if (hostname === 'wa.me' || hostname === 'api.whatsapp.com') {
      window.gtag('event', 'whatsapp_click');
      return;
    }
    const domain = Object.keys(platforms).find(
      (name) => hostname === name || hostname.endsWith('.' + name)
    );
    if (domain) window.gtag('event', 'booking_platform_click', { platform: platforms[domain] });
  });

  // Let the page and its existing hero assets take priority.
  if (document.readyState === 'complete') startAnalytics();
  else window.addEventListener('load', startAnalytics, { once: true });
})();
