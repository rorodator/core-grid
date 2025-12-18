/**
 * Date/Datetime formatting utilities shared across editors and filters.
 * All operations use UTC to avoid timezone side-effects.
 * Supported tokens: YYYY, MM, DD, HH, mm, ss
 */

/**
 * Escape a string for safe usage inside a RegExp source.
 * @param {string} s
 * @returns {string}
 */
export function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Split a format string into tokens and separators.
 * Example: 'DD/MM/YYYY HH:mm' ->
 *  tokens: ['DD','MM','YYYY','HH','mm']
 *  seps:   ['','/','/',' ','', '']  (length = tokens.length + 1)
 * @param {string} format
 * @returns {{ tokens: string[], seps: string[] }}
 */
export function tokenizeFormat(format) {
  const tokenRe = /YYYY|MM|DD|HH|mm|ss/g;
  const tokens = format.match(tokenRe) || [];
  const seps = format.split(tokenRe);
  // Ensure seps length is tokens.length + 1
  return { tokens, seps };
}

/**
 * Mask a raw input string according to the provided format.
 * Only digits are considered; separators are inserted only after
 * the previous token is fully filled.
 * @param {string} raw
 * @param {string} format
 * @returns {string}
 */
export function maskByFormat(raw, format) {
  if (!format) return String(raw || '');
  const digits = String(raw || '').replace(/\D/g, '');
  const { tokens, seps } = tokenizeFormat(format);
  const need = { YYYY: 4, MM: 2, DD: 2, HH: 2, mm: 2, ss: 2 };
  let idx = 0;
  let out = '';
  let prevToken = null;
  let prevLen = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const want = need[t] || 0;
    const part = digits.slice(idx, idx + want);
    const prevComplete = prevToken ? (prevLen >= (need[prevToken] || 0)) : false;
    if (i > 0 && prevComplete) out += (seps[i] || '');
    out += part;
    idx += part.length;
    prevToken = t;
    prevLen = part.length;
  }
  return out;
}

/**
 * Parse a formatted date/datetime string according to a format into a UTC Date.
 * Returns null if the string does not strictly match the format.
 * @param {string} format
 * @param {string} str
 * @returns {Date|null}
 */
export function parseByFormat(format, str) {
  if (!format || !str) return null;
  const { tokens, seps } = tokenizeFormat(format);
  // Build strict regex (do not require trailing separator)
  let re = '^';
  for (let i = 0; i < tokens.length; i += 1) {
    if (i < seps.length && seps[i]) re += escapeRegExp(seps[i]);
    const t = tokens[i];
    if (t === 'YYYY') re += '(\\d{4})';
    else if (t === 'MM') re += '(\\d{2})';
    else if (t === 'DD') re += '(\\d{2})';
    else if (t === 'HH') re += '(\\d{2})';
    else if (t === 'mm') re += '(\\d{2})';
    else if (t === 'ss') re += '(\\d{2})';
  }
  re += '$';
  const rx = new RegExp(re);
  const m = rx.exec(String(str).trim());
  if (!m) return null;
  const need = { YYYY: 4, MM: 2, DD: 2, HH: 2, mm: 2, ss: 2 };
  const vals = { YYYY: 1970, MM: 1, DD: 1, HH: 0, mm: 0, ss: 0 };
  let idx = 1;
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const v = Number(m[idx++] || 0);
    if (Number.isNaN(v)) return null;
    vals[t] = v;
  }
  // Basic range checks
  if (vals.MM < 1 || vals.MM > 12) return null;
  if (vals.DD < 1 || vals.DD > 31) return null;
  if (vals.HH < 0 || vals.HH > 23) return null;
  if (vals.mm < 0 || vals.mm > 59) return null;
  if (vals.ss < 0 || vals.ss > 59) return null;
  const d = new Date(Date.UTC(vals.YYYY, vals.MM - 1, vals.DD, vals.HH, vals.mm, vals.ss));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/**
 * Format a Date using the provided format (UTC).
 * @param {string} format
 * @param {Date} date
 * @returns {string}
 */
export function formatByFormat(format, date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const pad = (x) => String(x).padStart(2, '0');
  return String(format)
    .replace(/YYYY/g, String(date.getUTCFullYear()))
    .replace(/MM/g, pad(date.getUTCMonth() + 1))
    .replace(/DD/g, pad(date.getUTCDate()))
    .replace(/HH/g, pad(date.getUTCHours()))
    .replace(/mm/g, pad(date.getUTCMinutes()))
    .replace(/ss/g, pad(date.getUTCSeconds()));
}

/**
 * Compare two dates by time value (UTC).
 * @param {Date} a
 * @param {Date} b
 * @returns {number}
 */
export function compareUtc(a, b) {
  return a.getTime() - b.getTime();
}

/**
 * Convert a Date to ISO YYYY-MM-DD (UTC).
 * @param {Date} d
 * @returns {string}
 */
export function toIsoDate(d) {
  return d ? d.toISOString().slice(0, 10) : '';
}





