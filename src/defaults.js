var GDT_DEFAULTS = {
  domains: [],
  languages: [
    { code: 'ar', label: 'العربية' },
    { code: 'de', label: 'Deutsch' },
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' },
    { code: 'it', label: 'Italiano' },
    { code: 'ja', label: '日本語' },
    { code: 'ko', label: '한국어' },
    { code: 'th', label: 'ไทย' },
    { code: 'tr', label: 'Türkçe' },
    { code: 'zh', label: '繁體中文' }
  ],
  param: 'lang',
  method: 'query'
};

function gdtNormalizeDomain(value) {
  var s = String(value || '').trim().toLowerCase();
  var m = s.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/);
  if (m) s = m[1];
  s = s.split('/')[0].split('?')[0].split('#')[0];
  return s.replace(/^\*\./, '');
}

function gdtDomainMatches(pattern, hostname, host) {
  var p = gdtNormalizeDomain(pattern);
  if (!p) return false;
  var target = p.indexOf(':') !== -1 ? host : hostname;
  return target === p || target.endsWith('.' + p);
}