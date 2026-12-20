/*
 * Gerador de CPF — account entry in the header (Entrar / Sign in → avatar menu).
 *
 * - Off unless window.CPF_ACCOUNT_CONFIG.accountEnabled: then nothing is
 *   rendered and no request is made to the app.
 * - The free tool never waits for this: the header link is plain navigation,
 *   /api/me is fetched after load with a 3 s timeout, and any failure leaves
 *   the tool untouched (sign-in link + retry).
 * - All outside data goes through textContent / validated URLs, never innerHTML.
 * - Exposes window.CPFAccount for assets/js/presets.js.
 */
(function () {
  'use strict';
  var cfg = window.CPF_ACCOUNT_CONFIG || {};
  if (!cfg.accountEnabled) return;
  var appOrigin;
  try {
    var u = new URL(cfg.appOrigin);
    if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return;
    appOrigin = u.origin;
  } catch (e) {
    return;
  }

  var TEXT = {
    pt: {
      signIn: 'Entrar',
      account: 'Minha conta',
      presets: 'Minhas configurações',
      signOut: 'Sair',
      menu: 'Menu da conta',
      unavailable: 'Conta indisponível no momento. O gerador continua funcionando.',
      retry: 'Tentar novamente',
      openApp: 'Abrir conta',
    },
    en: {
      signIn: 'Sign in',
      account: 'My account',
      presets: 'My presets',
      signOut: 'Sign out',
      menu: 'Account menu',
      unavailable: 'Account is unavailable right now. The generator keeps working.',
      retry: 'Try again',
      openApp: 'Open account',
    },
  };

  function lang() {
    return (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'pt';
  }
  function t(key) {
    return TEXT[lang()][key];
  }
  function appUrl(path) {
    return appOrigin + path;
  }
  function loginUrl(target) {
    return appUrl('/login?target=' + (target || 'tool') + '&lang=' + lang());
  }
  function track(name) {
    // Enumerated event names only — never names, emails, settings or numbers.
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name);
    } catch (e) {}
  }

  // Stylesheet only when the feature is on (no cost while off).
  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/css/account.css';
  document.head.appendChild(css);

  // ── state ────────────────────────────────────────────────────────────────
  var state = { status: 'unknown', user: null }; // unknown | guest | user | error
  var listeners = [];
  var seq = 0;
  var inflight = null;

  // Every confirmed identity read is announced, even when name and avatar look
  // the same: two accounts can share both, so listeners must treat each
  // 'refresh' as a possibly different user and drop anything private.
  function setState(next, reason) {
    state = next;
    render();
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](state, reason || 'state');
      } catch (e) {}
    }
  }

  function validAvatar(value) {
    if (typeof value !== 'string') return null;
    try {
      var url = new URL(value);
      return url.protocol === 'https:' && /^lh\d*\.googleusercontent\.com$/.test(url.hostname) ? url.href : null;
    } catch (e) {
      return null;
    }
  }

  function notify(reason) {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](state, reason);
      } catch (e) {}
    }
  }

  function readAccount() {
    var mine = ++seq;
    if (inflight) inflight.abort();
    var ctrl = new AbortController();
    inflight = ctrl;
    // Identity is being re-checked: listeners drop private data right away
    // and wait for the 'refresh' that follows.
    notify('checking');
    var timer = setTimeout(function () {
      ctrl.abort();
    }, 3000);
    return fetch(appUrl('/api/me'), {
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal: ctrl.signal,
    })
      .then(function (res) {
        if (!res.ok) throw new Error('ACCOUNT_UNAVAILABLE');
        return res.json();
      })
      .then(function (body) {
        if (mine !== seq) return; // a newer refresh owns the state
        if (!body || typeof body.loggedIn !== 'boolean') throw new Error('INVALID_RESPONSE');
        if (!body.loggedIn) return setState({ status: 'guest', user: null }, 'refresh');
        var u = body.user;
        if (!u || typeof u.name !== 'string') throw new Error('INVALID_RESPONSE');
        setState({ status: 'user', user: { name: u.name.slice(0, 80), avatar: validAvatar(u.avatar) } }, 'refresh');
      })
      .catch(function () {
        if (mine !== seq) return;
        setState({ status: 'error', user: null }, 'error');
      })
      .then(function () {
        clearTimeout(timer);
        if (inflight === ctrl) inflight = null;
      });
  }

  // ── DOM ──────────────────────────────────────────────────────────────────
  var header = document.querySelector('.site-header .header-inner');
  if (!header) return;
  var root = document.createElement('div');
  root.className = 'cpfa';
  root.id = 'cpf-account';
  var anchor = header.querySelector('.lang');
  if (anchor && anchor.nextSibling) header.insertBefore(root, anchor.nextSibling);
  else header.appendChild(root);

  var menuOpen = false;
  var button, menu;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function closeMenu(focusButton) {
    if (!menuOpen) return;
    menuOpen = false;
    if (menu) menu.hidden = true;
    if (button) button.setAttribute('aria-expanded', 'false');
    if (focusButton && button) button.focus();
  }
  function openMenu() {
    menuOpen = true;
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    var first = menu.querySelector('a');
    if (first) first.focus();
  }

  function render() {
    var keepOpen = menuOpen && state.status === 'user';
    menuOpen = false;
    root.textContent = '';
    button = menu = null;
    if (state.status === 'user') {
      var wrap = el('div', 'cpfa-wrap');
      button = el('button', 'cpfa-btn');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'menu');
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', 'cpfa-menu');
      button.setAttribute('aria-label', t('menu') + ': ' + state.user.name);
      if (state.user.avatar) {
        var img = el('img', 'cpfa-avatar');
        img.alt = '';
        img.width = 28;
        img.height = 28;
        img.referrerPolicy = 'no-referrer';
        img.src = state.user.avatar;
        img.addEventListener('error', function () {
          img.replaceWith(el('span', 'cpfa-avatar cpfa-initial', initial(state.user.name)));
        });
        button.appendChild(img);
      } else {
        button.appendChild(el('span', 'cpfa-avatar cpfa-initial', initial(state.user.name)));
      }
      button.appendChild(el('span', 'cpfa-name', state.user.name));
      menu = el('div', 'cpfa-menu');
      menu.id = 'cpfa-menu';
      menu.setAttribute('role', 'menu');
      menu.hidden = true;
      var settingsBase = lang() === 'pt' ? '/pt/settings' : '/settings';
      [
        [t('account'), appUrl(settingsBase)],
        // Only while saved settings are switched on for www.
        cfg.presetsEnabled ? [t('presets'), appUrl(settingsBase + '/presets')] : null,
        [t('signOut'), appUrl('/logout?target=tool&lang=' + lang())],
      ].filter(Boolean).forEach(function (item) {
        var a = el('a', 'cpfa-item', item[0]);
        a.href = item[1];
        a.setAttribute('role', 'menuitem');
        menu.appendChild(a);
      });
      button.addEventListener('click', function () {
        menuOpen ? closeMenu(false) : openMenu();
      });
      wrap.appendChild(button);
      wrap.appendChild(menu);
      root.appendChild(wrap);
      if (keepOpen) openMenu();
      return;
    }
    var link = el('a', 'cpfa-signin', t('signIn'));
    link.href = loginUrl('tool');
    link.addEventListener('click', function () {
      track('login_click');
    });
    root.appendChild(link);
    if (state.status === 'error') {
      var retry = el('button', 'cpfa-retry', '↻');
      retry.type = 'button';
      retry.title = t('unavailable');
      retry.setAttribute('aria-label', t('retry') + ' — ' + t('unavailable'));
      retry.addEventListener('click', function () {
        readAccount();
      });
      root.appendChild(retry);
    }
  }

  function initial(name) {
    var c = (name || '?').trim().charAt(0);
    return c ? c.toUpperCase() : '?';
  }

  document.addEventListener('click', function (e) {
    if (menuOpen && !root.contains(e.target)) closeMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (!menuOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var items = Array.prototype.slice.call(menu.querySelectorAll('a'));
      var i = items.indexOf(document.activeElement);
      e.preventDefault();
      var next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next].focus();
    } else if (e.key === 'Tab' && !menu.contains(document.activeElement)) {
      closeMenu(false);
    }
  });

  // Language switches (the page's own setLanguage updates <html lang>).
  new MutationObserver(function () {
    render();
    notify('lang');
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // Refresh after OAuth returns, back/forward cache restores and tab focus.
  var lastRefresh = 0;
  function refreshSoon() {
    var now = Date.now();
    if (now - lastRefresh < 2000) return;
    lastRefresh = now;
    readAccount();
  }
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      // Never show a cached identity: drop it until /api/me answers again.
      setState({ status: 'unknown', user: null }, 'reset');
      lastRefresh = 0;
      refreshSoon();
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') refreshSoon();
  });

  window.CPFAccount = Object.freeze({
    appOrigin: appOrigin,
    getState: function () {
      return state;
    },
    onChange: function (fn) {
      listeners.push(fn);
    },
    loginUrl: loginUrl,
    lang: lang,
    track: track,
    refresh: function () {
      return readAccount();
    },
    /** A private API answered 401: the session is gone. */
    markSignedOut: function () {
      setState({ status: 'guest', user: null }, 'signed-out');
    },
  });

  render();
  lastRefresh = Date.now();
  readAccount();
})();
