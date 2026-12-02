(function () {
  'use strict';

  const DEFAULTS = globalThis.GDT_DEFAULTS;
  const $ = function (id) { return document.getElementById(id); };

  let tab = null;
  let config = null;

  init();

  async function init() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs[0] || null;
    config = await chrome.storage.sync.get(DEFAULTS);

    $('open-options').addEventListener('click', function () {
      chrome.runtime.openOptionsPage();
    });

    const host = currentHost();
    $('host').textContent = host || '当前页面不支持（需 http/https）';
    if (!host) {
      $('toggle').textContent = '当前页面不可用';
      return;
    }

    refreshToggle();
    $('toggle').addEventListener('click', onToggle);

    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync') return;
      chrome.storage.sync.get(DEFAULTS).then(function (stored) {
        config = stored;
        refreshToggle();
      });
    });
  }

  function currentHost() {
    if (!tab || !tab.url) return '';
    try {
      const url = new URL(tab.url);
      return /^https?:$/.test(url.protocol) ? url.hostname : '';
    } catch (e) {
      return '';
    }
  }

  function exactPattern(host) {
    return (config.domains || []).some(function (p) {
      return gdtNormalizeDomain(p) === host;
    });
  }

  function covered(host) {
    return (config.domains || []).some(function (p) {
      return gdtDomainMatches(p, host, host);
    });
  }

  function refreshToggle() {
    const host = currentHost();
    const btn = $('toggle');
    const note = $('note');
    if (!host) return;

    if (!covered(host)) {
      btn.disabled = false;
      btn.className = 'primary';
      btn.textContent = '在此站点启用';
      btn.dataset.action = 'add';
      note.textContent = '';
    } else if (exactPattern(host)) {
      btn.disabled = false;
      btn.className = 'primary';
      btn.textContent = '在此站点停用';
      btn.dataset.action = 'remove';
      note.textContent = '';
    } else {
      btn.disabled = true;
      btn.className = 'primary';
      btn.textContent = '已由域名规则覆盖';
      btn.dataset.action = '';
      note.textContent = '当前域名由通配/上级域名规则覆盖，请到设置中调整。';
    }
  }

  async function onToggle() {
    const host = currentHost();
    const action = $('toggle').dataset.action;
    let domains = (config.domains || []).slice();
    if (action === 'add') {
      domains.push(host);
    } else if (action === 'remove') {
      domains = domains.filter(function (p) {
        return gdtNormalizeDomain(p) !== host;
      });
    } else {
      return;
    }
    await chrome.storage.sync.set({ domains: domains });
    config = Object.assign({}, config, { domains: domains });
    refreshToggle();
  }
})();