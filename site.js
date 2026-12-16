document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));document.querySelectorAll('.archive-grid .project').forEach(p=>p.hidden=b.dataset.filter!=='All'&&b.dataset.filter!==p.dataset.category)}));const modal=document.getElementById('film-modal'),frame=document.getElementById('film-frame');if(modal){let last;document.querySelectorAll('[data-video]').forEach(b=>b.addEventListener('click',()=>{last=b;document.getElementById('film-title').textContent=b.dataset.title;const f=document.createElement('iframe');f.src='https://iframe.videodelivery.net/'+b.dataset.video+'?autoplay=true';f.title=b.dataset.title;f.allow='autoplay; encrypted-media; picture-in-picture';f.allowFullscreen=true;frame.replaceChildren(f);modal.showModal()}));document.getElementById('close-film').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});modal.addEventListener('close',()=>{frame.replaceChildren();last?.focus()})}



// Portfolio analytics — optional, with advertising features disabled.
(() => {
  'use strict';
  const measurementId = 'G-84X3JXZNKX';
  const preferenceKey = 'portfolio-analytics-v1';
  const privacyOptOut = navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === '1' || window.doNotTrack === '1';
  const disabledKey = 'ga-disable-' + measurementId;
  let enabled = false, initialized = false, sdkPromise;
  const attachedPlayers = new WeakSet();
  const safeStorage = {
    get() { try { return localStorage.getItem(preferenceKey); } catch { return null; } },
    set(value) { try { localStorage.setItem(preferenceKey, value); } catch {} }
  };

  function event(name, params = {}) {
    if (enabled && typeof window.gtag === 'function') {
      window.gtag('event', name, { ...params, send_to: measurementId });
    }
  }

  function loadSDK() {
    if (typeof window.Stream === 'function') return Promise.resolve();
    if (!sdkPromise) {
      sdkPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://embed.cloudflarestream.com/embed/sdk.latest.js';
        script.async = true;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      }).catch(() => { sdkPromise = undefined; });
    }
    return sdkPromise;
  }

  function observePlayer(iframe) {
    if (!enabled || attachedPlayers.has(iframe)) return;
    attachedPlayers.add(iframe);
    loadSDK().then(() => {
      if (typeof window.Stream !== 'function' || !iframe.isConnected) {
        attachedPlayers.delete(iframe);
        return;
      }
      try {
        const player = window.Stream(iframe);
        const metadata = {
          video_title: iframe.title || document.querySelector('h1')?.innerText || 'Portfolio video',
          video_provider: 'cloudflare',
          video_id: new URL(iframe.src).pathname.split('/').filter(Boolean)[0],
          player_location: iframe.closest('dialog') ? 'lightbox' : 'project_page'
        };
        let started = false, milestones = new Set();
        player.addEventListener('playing', () => {
          if (!started) {
            started = true;
            event('video_start', metadata);
          }
        });
        player.addEventListener('timeupdate', () => {
          if (!started || !enabled) return;
          const duration = player.duration, current = player.currentTime;
          if (!Number.isFinite(duration) || duration <= 0) return;
          const percent = current / duration * 100;
          for (const threshold of [25, 50, 75]) {
            if (percent >= threshold && !milestones.has(threshold)) {
              milestones.add(threshold);
              event('video_progress', { ...metadata, video_percent: threshold });
            }
          }
        });
        player.addEventListener('ended', () => {
          if (started) event('video_complete', metadata);
          started = false;
          milestones = new Set();
        });
      } catch { attachedPlayers.delete(iframe); }
    });
  }

  function observeExisting() {
    document.querySelectorAll('iframe[src^="https://iframe.videodelivery.net/"]').forEach(observePlayer);
  }

  function start() {
    if (enabled || privacyOptOut) return;
    enabled = true;
    window[disabledKey] = false;
    if (!initialized) {
      initialized = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied'
      });
      window.gtag('js', new Date());
      window.gtag('config', measurementId, {
        allow_google_signals: false, allow_ad_personalization_signals: false
      });
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      document.head.append(tag);
    } else {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
    }
    observeExisting();
    // Preload the Stream SDK for pages with video controls.
    if (document.querySelector('[data-video],iframe[src^="https://iframe.videodelivery.net/"]')) loadSDK();
  }

  function stop() {
    enabled = false;
    window[disabledKey] = true;
    if (initialized) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    // Remove first-party GA cookies when visitors revoke their consent.
    document.cookie.split(';').map(v => v.trim().split('=')[0])
      .filter(n => /^_ga(?:_|$)/.test(n))
      .forEach(n => {
        document.cookie = n + '=; Max-Age=0; path=/';
        document.cookie = n + '=; Max-Age=0; path=/; domain=.vladizhuko.com';
      });
  }

  const observer = new MutationObserver(observeExisting);
  if (document.getElementById('film-frame')) observer.observe(document.getElementById('film-frame'), { childList: true });
  document.addEventListener('click', e => {
    if (!enabled || !(e.target instanceof Element)) return;
    const play = e.target.closest('[data-video]');
    if (play) event('video_open', { video_title: play.dataset.title, video_id: play.dataset.video, player_location: 'lightbox' });
    const filter = e.target.closest('[data-filter]');
    if (filter) event('portfolio_filter', { filter_category: filter.dataset.filter });
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (href.startsWith('mailto:')) event('contact_click', { contact_method: 'email' });
    else if (href.startsWith('/work/')) event('project_click', { project_slug: href.split('/').pop().replace(/\.html$/, '') });
    else {
      try {
        const url = new URL(href, location.href);
        if (url.pathname === '/resume.pdf' && /(^|\.)vladizhuko\.com$/.test(url.hostname)) {
          event('resume_click');
        } else {
          const providers = { 'linkedin.com': 'LinkedIn', 'instagram.com': 'Instagram', 'youtube.com': 'YouTube' };
          const provider = providers[url.hostname.replace(/^www\./, '')];
          if (provider) event('social_click', { social_platform: provider });
        }
      } catch {}
    }
  });

  // A small, non-blocking consent control leaves portfolio content unchanged.
  let panel;
  function showPreferences() {
    if (panel) return;
    panel = document.createElement('section');
    panel.setAttribute('aria-label', 'Analytics preferences');
    panel.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:90;width:min(420px,calc(100% - 32px));box-sizing:border-box;background:#fff;color:#161616;border:1px solid #ddd;box-shadow:0 4px 24px #0002;padding:16px;font:14px/1.45 system-ui,sans-serif;';
    const title = document.createElement('strong');
    title.textContent = 'Analytics preferences';
    const description = document.createElement('p');
    description.style.margin = '8px 0 12px';
    description.textContent = privacyOptOut ? 'Your browser privacy preference is respected. Analytics is disabled.' : 'Optional Google Analytics helps me understand which work visitors find useful. Advertising tracking is disabled.';
    const buttons = document.createElement('div');
    buttons.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    for (const [label, value] of [['Decline', 'no'], ['Allow analytics', 'yes']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = privacyOptOut && value === 'no' ? 'Close' : label;
      button.style.cssText = 'background:white;border:1px solid #161616;color:#161616;cursor:pointer;padding:9px 12px;font:inherit;';
      button.disabled = privacyOptOut && value === 'yes';
      button.addEventListener('click', () => {
        safeStorage.set(value);
        if (value === 'yes') start(); else stop();
        panel.remove();
        panel = null;
      });
      buttons.append(button);
    }
    panel.append(title, description, buttons);
    document.body.append(panel);
  }
  const preference = safeStorage.get();
  if (preference === 'yes' && !privacyOptOut) start();
  else if (!preference && !privacyOptOut) showPreferences();
  else stop();
  const footer = document.querySelector('footer');
  if (footer) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Analytics preferences';
    button.style.cssText = 'background:none;border:0;color:inherit;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer;padding:4px 0;';
    button.addEventListener('click', showPreferences);
    footer.append(button);
  }
})();
