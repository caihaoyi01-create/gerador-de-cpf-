/*
 * Gerador de CPF — save / restore generator settings to the signed-in account.
 *
 * Only four fields ever leave the page: mode, region, quantity, punctuation
 * (read through window.CPFTool, the adapter in index.html). Generated CPFs,
 * the validator input and exports are never read or sent.
 *
 * - Off unless CPF_ACCOUNT_CONFIG.presetsEnabled (and accountEnabled).
 * - Guests: after an explicit confirmation, the four fields wait in this tab's
 *   sessionStorage (15 min) while they sign in; back on the page they are
 *   shown again and saved only after a second confirmation.
 * - Restoring shows a summary first and applies on click; applying runs the
 *   page's generate() exactly once and produces new numbers.
 */
(function () {
  'use strict';
  var cfg = window.CPF_ACCOUNT_CONFIG || {};
  var Account = window.CPFAccount;
  var Tool = window.CPFTool;
  if (!cfg.accountEnabled || !cfg.presetsEnabled || !Account || !Tool) return;

  var PENDING_KEY = 'cpf-preset-pending';
  var PENDING_TTL = 15 * 60 * 1000;
  var SLOTS = [1, 2, 3];
  var REGIONS = { 0: 'RS', 1: 'DF, GO, MS, MT, TO', 2: 'AC, AM, AP, PA, RO, RR', 3: 'CE, MA, PI', 4: 'AL, PB, PE, RN', 5: 'BA, SE', 6: 'MG', 7: 'ES, RJ', 8: 'SP', 9: 'PR, SC' };

  var TEXT = {
    pt: {
      label: 'Configurações salvas',
      save: 'Salvar configurações',
      restore: 'Restaurar',
      close: 'Fechar',
      saveTitle: 'Salvar as opções atuais',
      restoreTitle: 'Restaurar configurações',
      note: 'Salvamos apenas as configurações na sua conta. Os números ficam no navegador.',
      slot: function (n) { return 'Espaço ' + n; },
      empty: 'Vazio',
      saveHere: 'Salvar aqui',
      replaceQ: function (n) { return 'O espaço ' + n + ' já tem configurações. Substituir?'; },
      replace: 'Substituir',
      cancel: 'Cancelar',
      saving: 'Salvando…',
      saved: function (n) { return 'Configurações salvas no espaço ' + n + '.'; },
      saveFailed: 'Não foi possível salvar. Suas opções continuam nesta página.',
      apply: 'Aplicar',
      applied: function (n) { return 'Configurações do espaço ' + n + ' aplicadas. Novos CPFs foram gerados.'; },
      del: 'Excluir',
      deleteQ: function (n) { return 'Excluir o espaço ' + n + '?'; },
      deleted: 'Configuração excluída.',
      deleteFailed: 'Não foi possível excluir. Tente novamente.',
      none: 'Nenhuma configuração salva ainda.',
      loading: 'Carregando…',
      loadFailed: 'Não foi possível carregar suas configurações.',
      retry: 'Tentar novamente',
      featureOff: 'As configurações salvas estão temporariamente indisponíveis. O gerador continua funcionando.',
      readOnly: 'Salvar e excluir estão temporariamente desativados. Você ainda pode restaurar.',
      unavailable: 'A conta está indisponível no momento. O gerador continua funcionando.',
      guestTitle: 'Entre para salvar',
      guestText: 'Entre com o Google para salvar estas opções na sua conta. Os números gerados não são salvos e continuam só nesta página.',
      guestGo: 'Entrar com o Google e salvar',
      noStorage: 'Seu navegador bloqueou o armazenamento desta aba, então as opções não serão trazidas de volta depois do login. Você pode entrar e salvar novamente.',
      signIn: 'Entrar',
      restoreGuest: 'Entre para ver suas configurações salvas.',
      pendingTitle: 'Salvar as opções escolhidas antes do login?',
      discard: 'Descartar',
      expired: 'As opções aguardando login expiraram.',
      modes: { valid: 'Válido', invalid: 'Inválido', mixed: 'Misto' },
      anyRegion: 'Qualquer região',
      qty: function (n) { return n + ' CPF' + (n === 1 ? '' : 's'); },
      punct: 'com pontuação',
      noPunct: 'sem pontuação',
    },
    en: {
      label: 'Saved settings',
      save: 'Save settings',
      restore: 'Restore',
      close: 'Close',
      saveTitle: 'Save the current options',
      restoreTitle: 'Restore settings',
      note: 'We only save your settings to your account. The numbers stay in your browser.',
      slot: function (n) { return 'Slot ' + n; },
      empty: 'Empty',
      saveHere: 'Save here',
      replaceQ: function (n) { return 'Slot ' + n + ' already has settings. Replace them?'; },
      replace: 'Replace',
      cancel: 'Cancel',
      saving: 'Saving…',
      saved: function (n) { return 'Settings saved to slot ' + n + '.'; },
      saveFailed: 'Could not save. Your options are still on this page.',
      apply: 'Apply',
      applied: function (n) { return 'Slot ' + n + ' settings applied. New CPFs were generated.'; },
      del: 'Delete',
      deleteQ: function (n) { return 'Delete slot ' + n + '?'; },
      deleted: 'Preset deleted.',
      deleteFailed: 'Could not delete. Please try again.',
      none: 'No saved settings yet.',
      loading: 'Loading…',
      loadFailed: 'Could not load your settings.',
      retry: 'Try again',
      featureOff: 'Saved settings are temporarily unavailable. The generator keeps working.',
      readOnly: 'Saving and deleting are temporarily turned off. You can still restore.',
      unavailable: 'Account is unavailable right now. The generator keeps working.',
      guestTitle: 'Sign in to save',
      guestText: 'Sign in with Google to save these options to your account. Generated numbers are not saved and stay on this page only.',
      guestGo: 'Sign in with Google and save',
      noStorage: "Your browser blocked this tab's storage, so the options won't be brought back after signing in. You can sign in and save again.",
      signIn: 'Sign in',
      restoreGuest: 'Sign in to see your saved settings.',
      pendingTitle: 'Save the options you chose before signing in?',
      discard: 'Discard',
      expired: 'The options waiting for sign-in expired.',
      modes: { valid: 'Valid', invalid: 'Invalid', mixed: 'Mixed' },
      anyRegion: 'Any region',
      qty: function (n) { return n + ' CPF' + (n === 1 ? '' : 's'); },
      punct: 'with punctuation',
      noPunct: 'no punctuation',
    },
  };
  function T() {
    return TEXT[Account.lang()];
  }

  // ── settings helpers ─────────────────────────────────────────────────────
  function cleanSettings(s) {
    if (!s || typeof s !== 'object') return null;
    if (['valid', 'invalid', 'mixed'].indexOf(s.mode) < 0) return null;
    if (!(s.region === null || (typeof s.region === 'string' && /^[0-9]$/.test(s.region)))) return null;
    if (typeof s.quantity !== 'number' || s.quantity % 1 !== 0 || s.quantity < 1 || s.quantity > 100) return null;
    if (typeof s.punctuation !== 'boolean') return null;
    return { mode: s.mode, region: s.region, quantity: s.quantity, punctuation: s.punctuation };
  }
  function summary(s) {
    var t = T();
    var region = s.region === null ? t.anyRegion : s.region + ' · ' + REGIONS[s.region];
    return [t.modes[s.mode], region, t.qty(s.quantity), s.punctuation ? t.punct : t.noPunct].join(' · ');
  }
  function sameSettings(a, b) {
    return a && b && a.mode === b.mode && a.region === b.region && a.quantity === b.quantity && a.punctuation === b.punctuation;
  }

  // ── pending (guest → login → back) ──────────────────────────────────────
  function storage() {
    try {
      var k = '__cpf_probe';
      window.sessionStorage.setItem(k, '1');
      window.sessionStorage.removeItem(k);
      return window.sessionStorage;
    } catch (e) {
      return null;
    }
  }
  function readPending() {
    var st = storage();
    if (!st) return null;
    try {
      var raw = JSON.parse(st.getItem(PENDING_KEY) || 'null');
      if (!raw || raw.v !== 1) return null;
      if (typeof raw.exp !== 'number' || raw.exp < Date.now()) {
        st.removeItem(PENDING_KEY);
        return { expired: true };
      }
      var s = cleanSettings(raw.s);
      return s ? { settings: s } : null;
    } catch (e) {
      clearPending();
      return null;
    }
  }
  function clearPending() {
    var st = storage();
    if (st) {
      try {
        st.removeItem(PENDING_KEY);
      } catch (e) {}
    }
  }

  // ── API ──────────────────────────────────────────────────────────────────
  function api(path, init, timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () {
      ctrl.abort();
    }, timeoutMs || 8000);
    var opts = Object.assign({ credentials: 'include', cache: 'no-store', redirect: 'error', signal: ctrl.signal }, init || {});
    return fetch(Account.appOrigin + path, opts).then(
      function (res) {
        clearTimeout(timer);
        if (res.status === 401) {
          Account.markSignedOut();
          var err = new Error('UNAUTHENTICATED');
          err.status = 401;
          throw err;
        }
        return res;
      },
      function (e) {
        clearTimeout(timer);
        throw e;
      }
    );
  }
  // Non-OK response -> Error carrying status and the contract's error code.
  function failWith(res) {
    return res
      .json()
      .catch(function () {
        return null;
      })
      .then(function (body) {
        var err = new Error('HTTP_' + res.status);
        err.status = res.status;
        err.code = body && body.error && typeof body.error.code === 'string' ? body.error.code : '';
        throw err;
      });
  }
  function listPresets() {
    return api('/api/presets').then(function (res) {
      if (!res.ok) return failWith(res);
      return res.json().then(function (body) {
        if (!body || !Array.isArray(body.items)) throw new Error('INVALID_RESPONSE');
        var items = {};
        body.items.forEach(function (it) {
          var s = cleanSettings(it);
          if (s && SLOTS.indexOf(it.slot) >= 0) items[it.slot] = s;
        });
        return items;
      });
    });
  }
  function savePreset(slot, settings) {
    return api('/api/presets/' + slot, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-CPF-Client': 'web-v1' },
      body: JSON.stringify(settings),
    }).then(function (res) {
      if (res.status !== 200 && res.status !== 201) return failWith(res);
    });
  }
  function deletePreset(slot) {
    return api('/api/presets/' + slot, { method: 'DELETE', headers: { 'X-CPF-Client': 'web-v1' } }).then(function (res) {
      if (res.status !== 204) return failWith(res); // 204 itself has no body: never json() it
    });
  }

  // ── DOM ──────────────────────────────────────────────────────────────────
  var formatRow = document.querySelector('#panel-generate .format-row');
  if (!formatRow) return;
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function btn(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  var root = el('div', 'cpfp');
  root.id = 'cpf-presets';
  var bar = el('div', 'cpfp-bar');
  var label = el('span', 'cpfp-label');
  var saveBtn = btn('ghost cpfp-open', '', function () {
    toggle('save');
  });
  var restoreBtn = btn('ghost cpfp-open', '', function () {
    toggle('restore');
  });
  saveBtn.setAttribute('aria-controls', 'cpfp-panel');
  restoreBtn.setAttribute('aria-controls', 'cpfp-panel');
  bar.appendChild(label);
  bar.appendChild(saveBtn);
  bar.appendChild(restoreBtn);
  var panel = el('div', 'cpfp-panel');
  panel.id = 'cpfp-panel';
  panel.setAttribute('role', 'region');
  panel.hidden = true;
  var status = el('p', 'cpfp-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  root.appendChild(bar);
  root.appendChild(panel);
  root.appendChild(status);
  formatRow.parentNode.insertBefore(root, formatRow.nextSibling);

  // ── view state ───────────────────────────────────────────────────────────
  var view = null; // null | 'save' | 'restore' | 'pending'
  var opener = null;
  var items = null; // {slot: settings} once loaded
  var loadState = 'idle'; // idle | loading | ok | error
  var confirmSlot = null; // slot awaiting "replace?" / "delete?" confirmation
  var confirmKind = null;
  var busy = false;
  var pendingSettings = null;
  var loadSeq = 0;
  var statusText = '';
  var loadError = '';
  // Bumped whenever the account is re-checked: answers to requests started
  // under an earlier identity are dropped, never shown to the next user.
  var epoch = 0;
  var identityReady = false;

  function setStatus(text) {
    statusText = text || '';
    status.textContent = statusText;
  }

  function load() {
    var mine = ++loadSeq;
    loadState = 'loading';
    render();
    return listPresets().then(
      function (data) {
        if (mine !== loadSeq) return;
        items = data;
        loadState = 'ok';
        render();
      },
      function (err) {
        if (mine !== loadSeq) return;
        loadState = 'error';
        loadError = (err && err.code) || '';
        render();
      }
    );
  }

  /** Forget everything tied to the previous identity. */
  function resetPrivate() {
    epoch++;
    loadSeq++;
    items = null;
    loadState = 'idle';
    loadError = '';
    confirmSlot = confirmKind = null;
    busy = false;
  }

  function open(next, from) {
    view = next;
    opener = from || null;
    confirmSlot = confirmKind = null;
    setStatus('');
    var acc = Account.getState().status;
    if (identityReady && acc === 'user') load();
    render();
    var h = panel.querySelector('.cpfp-title');
    if (h) h.focus();
  }
  function close() {
    var back = opener;
    view = null;
    opener = null;
    confirmSlot = confirmKind = null;
    render();
    if (back) back.focus();
  }
  function toggle(next) {
    if (view === next) close();
    else open(next, next === 'save' ? saveBtn : restoreBtn);
  }

  function doSave(slot, settings, fromPending) {
    var mine = epoch;
    busy = true;
    confirmSlot = confirmKind = null;
    setStatus(T().saving);
    render();
    savePreset(slot, settings)
      .then(
        function () {
          return true;
        },
        function (err) {
          if (err && (err.status === 401 || err.status === 503)) return err;
          if (mine !== epoch) return false;
          // Timeout or network error: read back before reporting a failure.
          return listPresets().then(
            function (data) {
              return sameSettings(data[slot], settings);
            },
            function () {
              return false;
            }
          );
        }
      )
      .then(function (ok) {
        if (mine !== epoch) return; // account changed meanwhile: not this user's result
        busy = false;
        if (ok && ok.status === 503) {
          setStatus(ok.code === 'PRESETS_READ_ONLY' ? T().readOnly : T().featureOff);
          render();
          return;
        }
        if (ok && ok.status === 401) ok = false;
        if (ok) {
          if (fromPending) {
            clearPending();
            pendingSettings = null;
          }
          Account.track('preset_save_success');
          setStatus(T().saved(slot));
          view = null;
          load();
        } else {
          setStatus(Account.getState().status === 'user' ? T().saveFailed : '');
          if (Account.getState().status === 'user') load();
          render();
        }
      });
  }

  function doDelete(slot) {
    var mine = epoch;
    busy = true;
    confirmSlot = confirmKind = null;
    render();
    deletePreset(slot).then(
      function () {
        if (mine !== epoch) return;
        busy = false;
        setStatus(T().deleted);
        load();
      },
      function (err) {
        if (mine !== epoch) return;
        busy = false;
        if (err && err.status === 401) setStatus('');
        else if (err && err.status === 503) setStatus(err.code === 'PRESETS_READ_ONLY' ? T().readOnly : T().featureOff);
        else setStatus(T().deleteFailed);
        if (Account.getState().status === 'user') load();
        else render();
      }
    );
  }

  function doApply(slot) {
    var s = items && items[slot];
    if (!s) return;
    if (Tool.applySettings(s)) {
      Account.track('preset_apply');
      setStatus(T().applied(slot));
      close();
    }
  }

  function goSignIn(stash) {
    var st = storage();
    if (stash && st) {
      var s = cleanSettings(Tool.getSettings());
      if (s) {
        try {
          st.setItem(PENDING_KEY, JSON.stringify({ v: 1, s: s, exp: Date.now() + PENDING_TTL }));
        } catch (e) {}
      }
    }
    Account.track('login_click');
    window.location.assign(Account.loginUrl('tool'));
  }

  // ── render ───────────────────────────────────────────────────────────────
  function slotList(mode, settings) {
    var list = el('ul', 'cpfp-slots');
    SLOTS.forEach(function (n) {
      var li = el('li', 'cpfp-slot');
      var head = el('div', 'cpfp-slot-head');
      head.appendChild(el('strong', null, T().slot(n)));
      var saved = items && items[n];
      head.appendChild(el('span', 'cpfp-sum', saved ? summary(saved) : T().empty));
      li.appendChild(head);
      var actions = el('div', 'cpfp-actions');
      if (confirmSlot === n) {
        actions.appendChild(el('span', 'cpfp-q', confirmKind === 'delete' ? T().deleteQ(n) : T().replaceQ(n)));
        actions.appendChild(
          btn('ghost cpfp-danger', confirmKind === 'delete' ? T().del : T().replace, function () {
            confirmKind === 'delete' ? doDelete(n) : doSave(n, settings, mode === 'pending');
          })
        );
        actions.appendChild(
          btn('ghost', T().cancel, function () {
            confirmSlot = confirmKind = null;
            render();
          })
        );
      } else if (mode === 'restore') {
        if (saved) {
          actions.appendChild(btn('ghost cpfp-primary', T().apply, function () { doApply(n); }));
          actions.appendChild(btn('ghost', T().del, function () { confirmSlot = n; confirmKind = 'delete'; render(); }));
        }
      } else {
        actions.appendChild(
          btn('ghost cpfp-primary', T().saveHere, function () {
            if (saved) {
              confirmSlot = n;
              confirmKind = 'replace';
              render();
            } else doSave(n, settings, mode === 'pending');
          })
        );
      }
      if (busy) actions.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
      li.appendChild(actions);
      list.appendChild(li);
    });
    return list;
  }

  function render() {
    var t = T();
    var acc = Account.getState().status;
    if (acc === 'user' && !identityReady) acc = 'unknown'; // re-checking who this is
    label.textContent = t.label;
    saveBtn.textContent = t.save;
    restoreBtn.textContent = t.restore;
    saveBtn.setAttribute('aria-expanded', String(view === 'save'));
    restoreBtn.setAttribute('aria-expanded', String(view === 'restore'));
    saveBtn.disabled = restoreBtn.disabled = busy;
    status.textContent = statusText;

    panel.textContent = '';
    if (!view) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    var titleText = view === 'restore' ? t.restoreTitle : view === 'pending' ? t.pendingTitle : t.saveTitle;
    if (acc === 'guest' && view !== 'pending') titleText = view === 'save' ? t.guestTitle : t.restoreTitle;
    var title = el('h3', 'cpfp-title', titleText);
    title.tabIndex = -1;
    panel.setAttribute('aria-label', titleText);
    panel.appendChild(title);

    if (acc === 'error' || acc === 'unknown') {
      panel.appendChild(el('p', 'cpfp-text', acc === 'error' ? t.unavailable : t.loading));
      if (acc === 'error') panel.appendChild(btn('ghost', t.retry, function () { Account.refresh(); }));
    } else if (acc === 'guest') {
      if (view === 'save') {
        panel.appendChild(el('p', 'cpfp-current', summary(cleanSettings(Tool.getSettings()))));
        panel.appendChild(el('p', 'cpfp-text', t.guestText));
        if (!storage()) panel.appendChild(el('p', 'cpfp-warn', t.noStorage));
        panel.appendChild(btn('primary cpfp-go', t.guestGo, function () { goSignIn(true); }));
      } else {
        panel.appendChild(el('p', 'cpfp-text', t.restoreGuest));
        panel.appendChild(btn('ghost cpfp-primary', t.signIn, function () { goSignIn(false); }));
      }
    } else if (loadState === 'loading' && !items) {
      panel.appendChild(el('p', 'cpfp-text', t.loading));
    } else if (loadState === 'error') {
      panel.appendChild(el('p', 'cpfp-text', loadError === 'FEATURE_DISABLED' ? t.featureOff : t.loadFailed));
      panel.appendChild(btn('ghost', t.retry, function () { load(); }));
    } else if (view === 'restore') {
      var any = items && SLOTS.some(function (n) { return items[n]; });
      if (!any) panel.appendChild(el('p', 'cpfp-text', t.none));
      else panel.appendChild(slotList('restore'));
    } else {
      var settings = view === 'pending' ? pendingSettings : cleanSettings(Tool.getSettings());
      if (settings) {
        panel.appendChild(el('p', 'cpfp-current', summary(settings)));
        panel.appendChild(slotList(view, settings));
      }
      if (view === 'pending') {
        panel.appendChild(
          btn('ghost', t.discard, function () {
            clearPending();
            pendingSettings = null;
            close();
          })
        );
      }
    }
    panel.appendChild(el('p', 'cpfp-note', t.note));
    panel.appendChild(btn('ghost cpfp-close', t.close, close));
  }

  panel.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  // Keep the "current options" summary in step while the save panel is open.
  var toolPanel = document.getElementById('panel-generate');
  if (toolPanel) {
    var rerender = function (e) {
      if (view === 'save' && !root.contains(e.target)) render();
    };
    toolPanel.addEventListener('change', rerender);
    toolPanel.addEventListener('input', rerender);
    toolPanel.addEventListener('click', rerender);
  }

  // ── account changes ──────────────────────────────────────────────────────
  Account.onChange(function (acc, reason) {
    if (reason === 'lang') {
      setStatus(''); // old message is in the previous language
      render();
      return;
    }
    if (reason === 'checking' || reason === 'reset') {
      // Who is this? Unknown until /api/me answers: hide the previous
      // account's slots and pending confirmations right away.
      identityReady = false;
      resetPrivate();
      render();
      return;
    }
    identityReady = acc.status === 'user';
    resetPrivate();
    if (acc.status === 'guest') {
      // Signed out (here or in another tab), or came back without signing in:
      // drop private data and any settings that were waiting for sign-in.
      if (pendingSettings || readPending()) {
        clearPending();
        pendingSettings = null;
        if (view === 'pending') view = null;
      }
    } else if (acc.status === 'user') {
      var p = readPending();
      if (p && p.settings) {
        pendingSettings = p.settings;
        open('pending', saveBtn);
        return;
      }
      if (p && p.expired) setStatus(T().expired);
      if (view) load();
    }
    render();
  });

  render();
})();
