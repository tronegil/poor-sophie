// Translation lookup for text the backend sends to users. Code holds keys;
// en.js and no.js hold the text. The frontend has its own files in
// frontend/src/i18n: the two packages deploy as separate Vercel services, so
// they can't import one shared file.
const resources = { en: require('./en'), no: require('./no') };

/** 'en' and 'en-*' → 'en'; anything else (no, nb, nn, missing) → 'no'. */
function lang(code) {
  return String(code || '').startsWith('en') ? 'en' : 'no';
}

function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/**
 * Translates a dotted key and fills {{name}} placeholders from vars. A key
 * missing in Norwegian falls back to English; a key missing in both gives ''
 * so a raw key never reaches a user.
 */
function t(code, key, vars = {}) {
  const raw = lookup(resources[lang(code)], key) ?? lookup(resources.en, key);
  if (typeof raw !== 'string') return '';
  return raw.replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars[name] ?? ''));
}

module.exports = { t, lang, resources };
