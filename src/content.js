(function () {
  'use strict';

  const DEFAULTS = globalThis.GDT_DEFAULTS;
  const HOST_ID = 'gdt-host';
  const THEME_CYCLE = ['system', 'light', 'dark'];
  const THEME_LABEL = { system: '系统', light: '浅色', dark: '深色' };

  let config = null;
  let hostEl = null;
  let ui = null;
  let theme = 'system';

  boot();

  async function boot() {
    const stored = await chrome.storage.sync.get(DEFAULTS);
    config = normalizeConfig(stored);
    render();

    chrome.storage.onChanged.addListener(onStorageChanged);
    chrome.runtime.onMessage.addListener(onRuntimeMessage);
    window.addEventListener('popstate', refreshLangOptions);
    hookHistory();
  }

  function normalizeConfig(raw) {
    const languages = Array.isArray(raw.languages)
      ? raw.languages
          .map(function (l) {
            return { code: String(l.code || '').trim(), label: String(l.label || l.code || '').trim() };
          })
          .filter(function (l) { return l.code; })
      : [];
    return {
      domains: Array.isArray(raw.domains) ? raw.domains.filter(Boolean) : [],
      languages: languages.length ? languages : DEFAULTS.languages,
      param: String(raw.param || DEFAULTS.param).trim() || DEFAULTS.param,
      method: raw.method === 'cookie' ? 'cookie' : 'query',
      storageKey: String(raw.storageKey == null ? DEFAULTS.storageKey : raw.storageKey).trim()
    };
  }

  function isEnabledHere() {
    return config.domains.some(function (p) {
      return gdtDomainMatches(p, location.hostname, location.host);
    });
  }

  function render() {
    if (!isEnabledHere()) {
      teardown();
      return;
    }
    ensureWidget();
    refreshLangOptions();
    syncTheme();
  }

  function onStorageChanged(changes, area) {
    if (area !== 'sync') return;
    chrome.storage.sync.get(DEFAULTS).then(function (stored) {
      config = normalizeConfig(stored);
      render();
    });
  }

  function onRuntimeMessage(msg) {
    if (msg && msg.type === 'gdt:theme:changed') {
      theme = msg.theme || 'system';
      updateThemeButton();
    }
  }

  /* ---------- 多语言 ---------- */

  function currentLang() {
    if (config.method === 'cookie') {
      const m = document.cookie.match(
        new RegExp('(?:^|;\\s*)' + escapeRegExp(config.param) + '=([^;]*)')
      );
      return m ? decodeURIComponent(m[1]) : '';
    }
    return new URL(location.href).searchParams.get(config.param) || '';
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 清除站点前端持久化的语言。站点会把 URL 里的语言参数存进 localStorage，
   * 只删参数无法真正回到默认，必须同时清掉这个键。
   */
  function clearPersistedLang() {
    if (!config.storageKey) return;
    try {
      localStorage.removeItem(config.storageKey);
    } catch (e) {
      /* 无法访问存储（如被站点策略禁用），忽略 */
    }
  }

  function setLang(code) {
    if (!code) clearPersistedLang();
    if (config.method === 'cookie') {
      if (code) {
        document.cookie =
          encodeURIComponent(config.param) + '=' + encodeURIComponent(code) +
          '; path=/; max-age=31536000; SameSite=Lax';
      } else {
        document.cookie =
          encodeURIComponent(config.param) + '=; path=/; max-age=0; SameSite=Lax';
      }
      location.reload();
      return;
    }
    const url = new URL(location.href);
    if (code) url.searchParams.set(config.param, code);
    else url.searchParams.delete(config.param);
    if (url.href === location.href) return;
    location.replace(url.href);
  }

  function refreshLangOptions() {
    if (!ui) return;
    const select = ui.select;
    const current = currentLang();
    const frag = document.createDocumentFragment();

    const def = document.createElement('option');
    def.value = '';
    def.textContent = config.method === 'cookie' ? '默认（清除 Cookie）' : '默认（不设置参数）';
    frag.appendChild(def);

    config.languages.forEach(function (l) {
      const opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.label && l.label !== l.code ? l.label + ' · ' + l.code : l.code;
      frag.appendChild(opt);
    });

    if (current && !config.languages.some(function (l) { return l.code === current; })) {
      const opt = document.createElement('option');
      opt.value = current;
      opt.textContent = current + '（未预设）';
      frag.appendChild(opt);
    }

    select.replaceChildren(frag);
    select.value = current || '';
    select.title = config.method === 'cookie' ? 'Cookie: ' + config.param : '?' + config.param + '=';
  }

  /* ---------- 深色模式：仅模拟系统偏好，不改页面样式 ---------- */

  function syncTheme() {
    chrome.runtime.sendMessage({ type: 'gdt:theme:get' }).then(
      function (res) {
        theme = (res && res.theme) || 'system';
        updateThemeButton();
      },
      function () {
        theme = 'system';
        updateThemeButton();
      }
    );
  }

  function cycleTheme() {
    const next = THEME_CYCLE[(THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length];
    chrome.runtime.sendMessage({ type: 'gdt:theme:set', theme: next }).then(
      function (res) {
        if (res && res.error) {
          flashThemeError(res.error);
          return;
        }
        theme = (res && res.theme) || next;
        updateThemeButton();
      },
      function () {
        flashThemeError('后台无响应');
      }
    );
  }

  function flashThemeError(message) {
    if (!ui) return;
    ui.themeLabel.textContent = '失效';
    ui.themeBtn.title = message;
    clearTimeout(ui.themeBtn._resetTimer);
    ui.themeBtn._resetTimer = setTimeout(updateThemeButton, 1800);
  }

  function updateThemeButton() {
    if (!ui) return;
    ui.auto.hidden = theme !== 'system';
    ui.sun.hidden = theme !== 'light';
    ui.moon.hidden = theme !== 'dark';
    ui.themeLabel.textContent = THEME_LABEL[theme] || theme;
    ui.themeBtn.title = '当前：' + (THEME_LABEL[theme] || theme) + '（模拟系统 prefers-color-scheme，点击循环）';
    ui.themeBtn.setAttribute('aria-label', '主题：' + (THEME_LABEL[theme] || theme));
  }

  /* ---------- 挂件 ---------- */

  function ensureWidget() {
    if (hostEl) return;
    hostEl = document.createElement('div');
    hostEl.id = HOST_ID;
    applyHostStyle(hostEl);

    const shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = widgetHtml();

    document.documentElement.appendChild(hostEl);

    ui = {
      select: shadow.getElementById('gdt-lang'),
      themeBtn: shadow.getElementById('gdt-theme'),
      themeLabel: shadow.getElementById('gdt-theme-label'),
      auto: shadow.getElementById('gdt-auto'),
      sun: shadow.getElementById('gdt-sun'),
      moon: shadow.getElementById('gdt-moon')
    };
    ui.select.addEventListener('change', function () { setLang(ui.select.value); });
    ui.themeBtn.addEventListener('click', cycleTheme);
  }

  function applyHostStyle(el) {
    const set = function (prop, value) { el.style.setProperty(prop, value, 'important'); };
    set('all', 'initial');
    set('position', 'fixed');
    set('top', '12px');
    set('right', '12px');
    set('z-index', '2147483647');
    set('display', 'block');
  }

  function teardown() {
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      ui = null;
    }
  }

  function hookHistory() {
    try {
      ['pushState', 'replaceState'].forEach(function (name) {
        const original = history[name];
        history[name] = function () {
          const result = original.apply(this, arguments);
          queueMicrotask(refreshLangOptions);
          return result;
        };
      });
    } catch (e) {
      /* 某些页面冻结 history，忽略 */
    }
  }

  function widgetHtml() {
    return (
      '<style>' +
      ':host { all: initial; }' +
      '* { box-sizing: border-box; }' +
      'svg[hidden] { display: none !important; }' +
      '.wrap { display: flex; align-items: center; gap: 6px; padding: 5px 6px;' +
      ' border-radius: 10px; background: rgba(22, 24, 28, .92);' +
      ' border: 1px solid rgba(255, 255, 255, .16); box-shadow: 0 6px 20px rgba(0, 0, 0, .28);' +
      ' font: 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #e6e6e6; }' +
      'select { max-width: 140px; height: 24px; padding: 0 22px 0 8px; border-radius: 6px;' +
      ' border: 1px solid rgba(255, 255, 255, .16); color: #eee; font: inherit; cursor: pointer;' +
      ' appearance: none; -webkit-appearance: none; outline: none;' +
      ' background: #2b2d33 url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'10\' height=\'10\' viewBox=\'0 0 10 10\'><path d=\'M2 3.5 5 6.5 8 3.5\' fill=\'none\' stroke=\'%23999\' stroke-width=\'1.5\'/></svg>") no-repeat right 6px center / 10px; }' +
      'select:hover { background-color: #35373e; }' +
      'button { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px;' +
      ' border-radius: 6px; border: 1px solid rgba(255, 255, 255, .16); background: #2b2d33;' +
      ' color: #e6e6e6; font: inherit; cursor: pointer; }' +
      'button:hover { background-color: #35373e; }' +
      'select:focus-visible, button:focus-visible { border-color: #6ea8fe; }' +
      'svg { width: 14px; height: 14px; display: block; fill: none; stroke: currentColor;' +
      ' stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }' +
      '#gdt-theme-label { font-size: 11px; line-height: 1; color: #cfcfcf; }' +
      '</style>' +
      '<div class="wrap" role="toolbar" aria-label="Gromit DevTools">' +
      '<select id="gdt-lang" aria-label="站点语言"></select>' +
      '<button id="gdt-theme" type="button">' +
      '<svg id="gdt-auto" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>' +
      '<svg id="gdt-sun" viewBox="0 0 24 24" hidden><circle cx="12" cy="12" r="4"/>' +
      '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
      '<svg id="gdt-moon" viewBox="0 0 24 24" hidden><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>' +
      '<span id="gdt-theme-label">系统</span>' +
      '</button></div>'
    );
  }
})();