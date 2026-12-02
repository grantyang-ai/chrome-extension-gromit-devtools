(function () {
  'use strict';

  const DEFAULTS = globalThis.GDT_DEFAULTS;
  const $ = function (id) { return document.getElementById(id); };

  load();
  $('form').addEventListener('submit', save);
  $('preset').addEventListener('click', applyPreset);

  async function load() {
    const stored = await chrome.storage.sync.get(DEFAULTS);
    $('domains').value = (stored.domains || []).join('\n');
    $('languages').value = (stored.languages || DEFAULTS.languages)
      .map(function (l) {
        return l.label && l.label !== l.code ? l.code + ':' + l.label : l.code;
      })
      .join('\n');
    $('param').value = stored.param || DEFAULTS.param;
    $('method').value = stored.method === 'cookie' ? 'cookie' : 'query';
    $('storageKey').value = stored.storageKey == null ? DEFAULTS.storageKey : stored.storageKey;
  }

  function applyPreset() {
    $('param').value = DEFAULTS.param;
    $('method').value = DEFAULTS.method;
    $('languages').value = DEFAULTS.languages
      .map(function (l) { return l.code + ':' + l.label; })
      .join('\n');
    $('status').textContent = '已填入预设，记得保存';
  }

  function parseDomains(text) {
    return text
      .split('\n')
      .map(function (s) { return gdtNormalizeDomain(s); })
      .filter(Boolean);
  }

  function parseLanguages(text) {
    return text
      .split('\n')
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .map(function (line) {
        const idx = line.indexOf(':');
        if (idx === -1) return { code: line, label: line };
        const code = line.slice(0, idx).trim();
        const label = line.slice(idx + 1).trim() || code;
        return { code: code, label: label };
      })
      .filter(function (l) { return l.code; });
  }

  async function save(e) {
    e.preventDefault();
    const languages = parseLanguages($('languages').value);
    await chrome.storage.sync.set({
      domains: parseDomains($('domains').value),
      languages: languages.length ? languages : DEFAULTS.languages,
      param: $('param').value.trim() || DEFAULTS.param,
      method: $('method').value,
      storageKey: $('storageKey').value.trim()
    });
    const status = $('status');
    status.textContent = '已保存';
    setTimeout(function () { status.textContent = ''; }, 1800);
  }
})();