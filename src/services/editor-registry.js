/**
 * Editor Registry and built-in editors.
h'i * Provides registration and retrieval of cell editors by type,
 * and exposes a set of default editors (text, select, checkbox, date).
 *
 * Contract of an editor renderer:
 *   (ctx) => HTMLElement
 * where ctx is:
 *   {
 *     value: any,                // initial cell value
 *     params?: object,           // editor params from column.editorParams
 *     commit: ({ value, navigate? }) => void, // call to commit value (and optionally navigate)
 *     cancel: () => void,        // call to cancel editing
 *     grid?: CoreGridElement     // optional reference to grid for advanced editors
 *   }
 */
import { resolveCalendarI18n, openDatePopup, openDateTimePopup } from '../widgets/calendar-popup.js';
import { maskByFormat, parseByFormat as parseByFmtUtil, formatByFormat as formatByFmtUtil, compareUtc as compareUtcUtil } from '../utils/date-format.js';

export class EditorRegistry {
  /**
   * Creates a registry of editors.
   */
  constructor() {
    this.editors = new Map();
    this.defaultType = 'text';
  }
  /**
   * Registers an editor renderer under a type.
   * @param {string} type
   * @param {(ctx: object) => HTMLElement} renderer
   */
  register(type, renderer) {
    if (!type) throw new Error('Editor type is required');
    if (typeof renderer !== 'function') throw new Error('Editor renderer must be a function');
    this.editors.set(String(type), renderer);
  }
  /**
   * Retrieves an editor by type, or the default editor if not found.
   * @param {string} type
   * @returns {(ctx: object) => HTMLElement}
   */
  get(type) {
    return this.editors.get(type) || this.editors.get(this.defaultType);
  }
}

/**
 * Registers a set of default editors on a registry instance.
 * Includes:
 *  - text: generic text/number/integer input with optional validation/parse
 *  - select: select element with provided options
 *  - checkbox: boolean editor
 *  - date: formatted date editor with calendar popup
 * @param {EditorRegistry} registry
 */
export const registerDefaultEditors = (registry) => {
  // Text editor with constraints
  registry.register('text', ({ value, params = {}, commit, cancel }) => {
    const input = document.createElement('input');
    const textType = params.textType || 'any'; // 'any'|'number'|'integer'|'custom'
    const mandatory = params.mandatory === true;
    if (params.inputType) input.type = params.inputType;
    else if (textType === 'number' || textType === 'integer') input.type = 'text';
    input.value = value ?? '';
    // prevent bubbling to row click
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    // Robust number parsing (ignores surrounding spaces)
    const parseNumber = (v) => {
      const n = Number(String(v).trim());
      return Number.isFinite(n) ? n : NaN;
    };
    // Validation chain: custom validator > numeric checks > mandatory
    const isValid = (v) => {
      const str = String(v ?? '').trim();
      if (str === '') {
        // Allow empty when not mandatory
        return !mandatory;
      }
      if (typeof params.validate === 'function') {
        return params.validate(v) === true;
      }
      if (textType === 'number') {
        const n = parseNumber(v);
        return Number.isFinite(n);
      }
      if (textType === 'integer') {
        const n = parseNumber(v);
        return Number.isInteger(n);
      }
      return true;
    };
    const toValue = (v) => {
      if (typeof params.parse === 'function') return params.parse(v);
      if (textType === 'number' || textType === 'integer') {
        const n = parseNumber(v);
        return Number.isFinite(n) ? (textType === 'integer' ? Math.trunc(n) : n) : v;
      }
      return v;
    };
    const tryCommit = (nav) => {
      const raw = input.value;
      if (!isValid(raw)) {
        input.classList.add('invalid');
        return;
      }
      input.classList.remove('invalid');
      commit({ value: toValue(raw), navigate: nav });
    };
    input.addEventListener('blur', () => tryCommit(undefined));
    // Commit on outside click (avoid leaving editor "dangling")
    const onDocDownDateText = (ev) => {
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
      const pop = document.querySelector('.cg-date-popover');
      const cellEl = input.closest && input.closest('.grid-cell');
      const withinInput = path.includes(input);
      const withinCell = cellEl ? path.includes(cellEl) : false;
      const withinPopup = path.some((el) => el && el.classList && el.classList.contains('cg-date-popover')) || (pop && path.includes(pop));
      if (withinInput || withinCell || withinPopup) return;
      tryCommit(undefined);
      document.removeEventListener('mousedown', onDocDownDateText, true);
    };
    setTimeout(() => document.addEventListener('mousedown', onDocDownDateText, true), 0);
    input.addEventListener('keydown', (e) => {
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      e.stopPropagation();
      if (e.key === 'Enter') tryCommit({ intent: 'enter' });
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') {
        e.preventDefault();
        tryCommit({ tab: true, shift: e.shiftKey === true });
      }
    });
    input.addEventListener('keyup', (e) => { e.stopPropagation(); });
    input.addEventListener('keypress', (e) => { e.stopPropagation(); });
    setTimeout(() => input.focus(), 0);
    return input;
  });

  // Select editor
  registry.register('select', ({ value, params = {}, commit, cancel }) => {
    const select = document.createElement('select');
    const options = Array.isArray(params.options) ? params.options : [];
    const norm = (o) => (typeof o === 'object' ? o : { value: String(o), label: String(o) });
    options.map(norm).forEach((opt) => {
      const el = document.createElement('option');
      el.value = String(opt.value);
      el.textContent = String(opt.label ?? opt.value);
      select.appendChild(el);
    });
    select.value = value ?? '';
    // prevent bubbling to row click
    select.addEventListener('mousedown', (e) => e.stopPropagation());
    select.addEventListener('click', (e) => e.stopPropagation());
    select.addEventListener('change', () => commit({ value: select.value }));
    // Commit on blur to exit editing when clicking outside
    let navigating = false;
    select.addEventListener('blur', () => {
      if (navigating) return;
      commit({ value: select.value });
    });
    select.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        commit({ value: select.value, navigate: { intent: 'enter' } });
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancel();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        navigating = true;
        commit({ value: select.value, navigate: { tab: true, shift: e.shiftKey === true } });
        // Force removal of native focus to avoid UA focus jumps
        setTimeout(() => {
          try { select.blur(); } catch {}
          navigating = false;
        }, 0);
      }
    });
    setTimeout(() => select.focus(), 0);
    return select;
  });

  // Checkbox (boolean) editor
  registry.register('checkbox', ({ value, params = {}, commit, cancel }) => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(value);
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    const apply = () => commit({ value: input.checked });
    input.addEventListener('change', apply);
    input.addEventListener('blur', apply);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.checked = !input.checked; apply(); }
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') { e.preventDefault(); commit({ value: input.checked, navigate: { tab: true, shift: e.shiftKey === true } }); }
    });
    setTimeout(() => input.focus(), 0);
    return input;
  });

  // Date editor with optional format (text mode) or native date
  registry.register('date', ({ value, params = {}, commit, cancel }) => {
    const format = typeof params.format === 'string' ? params.format : null; // e.g., 'DD/MM/YYYY' | 'YYYY-MM-DD'
    // Enforce non-native editor for date to ensure consistent UX and focus handling
    const useNative = false;
    const mandatory = params.mandatory === true;
    const placeholder = params.placeholder || (format ? format.replace(/Y/g, 'Y').replace(/M/g, 'M').replace(/D/g, 'D') : '');
    const parseByFormat = (fmt, str) => {
      // delegate to shared util
      return parseByFmtUtil(fmt, str);
    };
    const cmpDate = (a, b) => compareUtcUtil(a, b);
    const formatDate = (fmt, d) => formatByFmtUtil(fmt, d);
    // (helpers moved to widgets/calendar-popup.js)
    
    // Text mode with format
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = placeholder || format || '';
    if (value) {
      const d = parseByFormat(format, value);
      if (d && !Number.isNaN(d.getTime())) {
        input.value = format ? formatDate(format, d) : d.toISOString().slice(0,10);
      }
    }
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    let lastKeyTs = 0;
    input.addEventListener('keydown', () => { lastKeyTs = Date.now(); });
    input.addEventListener('compositionstart', () => { lastKeyTs = Date.now(); });
    input.addEventListener('compositionend', () => { lastKeyTs = Date.now(); });
    // Commit on blur (clic à l'extérieur), le calendrier est déjà exclu par les handlers mousedown
    let navigating = false;
    input.addEventListener('blur', () => { if (!navigating) tryCommit(undefined); });
    const maskDate = (raw, fmt) => maskByFormat(raw, fmt);
    input.addEventListener('input', (e) => {
      lastKeyTs = Date.now();
      e.stopPropagation();
      if (format) {
        if (input._composing) return;
        const prev = input._prevMaskedValue ?? '';
        const prevSel = input._prevSelectionStart ?? input.selectionStart ?? 0;
        const countDigits = (s) => (s.match(/\d/g) || []).length;
        const prevDigitsBefore = countDigits(String(prev).slice(0, prevSel));
        const prevDigitsTotal = countDigits(prev);
        const masked = maskDate(input.value, format);
        const newDigitsTotal = countDigits(masked);
        input.value = masked;
        // Avance/recul logique du caret en fonction du delta de chiffres saisis
        const delta = Math.max(0, newDigitsTotal - prevDigitsTotal);
        const targetDigits = Math.max(0, Math.min(newDigitsTotal, prevDigitsBefore + delta));
        let caret = 0; let seen = 0;
        for (let i = 0; i < masked.length; i += 1) {
          if (/\d/.test(masked[i])) seen += 1;
          caret = i + 1;
          if (seen >= targetDigits) break;
        }
        try { input.setSelectionRange(caret, caret); } catch {}
      }
    });
    input.addEventListener('compositionstart', () => { input._composing = true; });
    input.addEventListener('compositionend', () => { input._composing = false; });
    input.addEventListener('keydown', () => {
      // mémorise l'état avant saisie pour un repositionnement précis du caret
      input._prevMaskedValue = input.value;
      input._prevSelectionStart = input.selectionStart;
    });
    const tryCommit = (nav) => {
      const raw = String(input.value ?? '').trim();
      if (raw === '' && !mandatory) {
        input.classList.remove('invalid');
        commit({ value: '', navigate: nav });
        return;
      }
      if (raw === '' && mandatory) {
        input.classList.add('invalid');
        return;
      }
      const d = parseByFormat(format, input.value);
      let valid = true;
      if (!d) valid = false;
      if (valid && params.min) {
        const min = parseByFormat(format, params.min) || new Date(params.min);
        if (min && cmpDate(d, min) < 0) valid = false;
      }
      if (valid && params.max) {
        const max = parseByFormat(format, params.max) || new Date(params.max);
        if (max && cmpDate(d, max) > 0) valid = false;
      }
      if (!valid) { input.classList.add('invalid'); return; }
      input.classList.remove('invalid');
      commit({ value: input.value, navigate: nav });
    };
    
    // Pas de fermeture sur clic extérieur en saisie "date" texte: Enter/Tab ou popup
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') tryCommit(undefined);
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') { e.preventDefault(); tryCommit({ tab: true, shift: e.shiftKey === true }); }
    });
    // Calendar popup (accessible)
    if (params.calendar !== false) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '📅';
      btn.style.marginLeft = '4px';
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const d = parseByFormat(format, input.value);
        openDatePopup({
          anchor: input,
          initialDate: d,
          onPick: (picked) => {
            input.value = formatDate(format, picked);
            input.classList.remove('invalid');
            commit({ value: input.value });
          },
          onClear: () => {
            if (!mandatory) {
              input.value = '';
              commit({ value: '' });
            } else {
              input.classList.add('invalid');
            }
          },
          grid: params.grid,
          i18n: resolveCalendarI18n(params.grid, params)
        });
      });
      const wrapper = document.createElement('span');
      wrapper.style.display = 'inline-flex';
      wrapper.style.gap = '4px';
      wrapper.appendChild(input);
      wrapper.appendChild(btn);
      setTimeout(() => input.focus(), 0);
      return wrapper;
    }
    setTimeout(() => input.focus(), 0);
    return input;
  });

  // Datetime editor with optional format, fallback to native datetime-local
  registry.register('datetime', ({ value, params = {}, commit, cancel }) => {
    const format = typeof params.format === 'string' ? params.format : null; // e.g., 'DD/MM/YYYY HH:mm'
    // Enforce non-native editor for datetime to ensure consistent UX and focus handling
    const useNative = false;
    const mandatory = params.mandatory === true;
    const placeholder = params.placeholder || (format ? format : '');
    const pad = (x) => String(x).padStart(2,'0');
    const parseByFormat = (fmt, str) => {
      if (!fmt || !str) return null;
      const map = { 'YYYY':'(?<YYYY>\\d{4})', 'MM':'(?<MM>\\d{2})', 'DD':'(?<DD>\\d{2})', 'HH':'(?<HH>\\d{2})', 'mm':'(?<mm>\\d{2})', 'ss':'(?<ss>\\d{2})' };
      let re = fmt.replace(/YYYY|MM|DD|HH|mm|ss/g, (t) => map[t]);
      const m = new RegExp(`^${re}$`).exec(str.trim());
      if (!m || !m.groups) return null;
      const year = Number(m.groups.YYYY);
      const month = Number(m.groups.MM);
      const day = Number(m.groups.DD);
      const hh = Number(m.groups.HH ?? '0');
      const mi = Number(m.groups.mm ?? '0');
      const ss = Number(m.groups.ss ?? '0');
      if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
      if (hh < 0 || hh > 23 || mi < 0 || mi > 59 || ss < 0 || ss > 59) return null;
      const d = new Date(Date.UTC(year, month - 1, day, hh, mi, ss));
      if (Number.isNaN(d.getTime())) return null;
      return d;
    };
    const cmpDate = (a, b) => a.getTime() - b.getTime();
    const formatDateTime = (fmt, d) => {
      const pp = (x) => String(x).padStart(2,'0');
      return fmt
        .replace('YYYY', String(d.getUTCFullYear()))
        .replace('MM', pp(d.getUTCMonth()+1))
        .replace('DD', pp(d.getUTCDate()))
        .replace('HH', pp(d.getUTCHours()))
        .replace('mm', pp(d.getUTCMinutes()))
        .replace('ss', pp(d.getUTCSeconds()));
    };
    
    // Text mode with format
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = placeholder || format || '';
    if (value) {
      const d = parseByFormat(format, value);
      if (d && !Number.isNaN(d.getTime())) {
        input.value = format ? formatDateTime(format, d) : d.toISOString().replace('T',' ').slice(0,19);
      }
    }
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    let lastKeyTs = 0;
    input.addEventListener('keydown', () => { lastKeyTs = Date.now(); });
    input.addEventListener('compositionstart', () => { lastKeyTs = Date.now(); });
    input.addEventListener('compositionend', () => { lastKeyTs = Date.now(); });
    // Commit on blur pour datetime texte (ignoré pendant navigation Tab)
    let navigating = false;
    input.addEventListener('blur', () => { if (!navigating) tryCommit(undefined); });
    const maskDateTime = (raw, fmt) => maskByFormat(raw, fmt);
    input.addEventListener('input', (e) => {
      lastKeyTs = Date.now();
      e.stopPropagation();
      if (format) {
        if (input._composing) return;
        const prev = input._prevMaskedValue ?? '';
        const prevSel = input._prevSelectionStart ?? input.selectionStart ?? 0;
        const countDigits = (s) => (s.match(/\d/g) || []).length;
        const prevDigitsBefore = countDigits(String(prev).slice(0, prevSel));
        const prevDigitsTotal = countDigits(prev);
        const masked = maskDateTime(input.value, format);
        const newDigitsTotal = countDigits(masked);
        input.value = masked;
        const delta = Math.max(0, newDigitsTotal - prevDigitsTotal);
        const targetDigits = Math.max(0, Math.min(newDigitsTotal, prevDigitsBefore + delta));
        let caret = 0; let seen = 0;
        for (let i = 0; i < masked.length; i += 1) {
          if (/\d/.test(masked[i])) seen += 1;
          caret = i + 1;
          if (seen >= targetDigits) break;
        }
        try { input.setSelectionRange(caret, caret); } catch {}
      }
    });
    input.addEventListener('compositionstart', () => { input._composing = true; });
    input.addEventListener('compositionend', () => { input._composing = false; });
    input.addEventListener('keydown', () => {
      input._prevMaskedValue = input.value;
      input._prevSelectionStart = input.selectionStart;
    });
    const tryCommit = (nav) => {
      const raw = String(input.value ?? '').trim();
      if (raw === '' && !mandatory) {
        input.classList.remove('invalid');
        commit({ value: '', navigate: nav });
        return;
      }
      if (raw === '' && mandatory) {
        input.classList.add('invalid');
        return;
      }
      const d = parseByFormat(format, input.value);
      let valid = Boolean(d);
      if (valid && params.min) {
        const min = parseByFormat(format, params.min) || new Date(params.min);
        if (min && cmpDate(d, min) < 0) valid = false;
      }
      if (valid && params.max) {
        const max = parseByFormat(format, params.max) || new Date(params.max);
        if (max && cmpDate(d, max) > 0) valid = false;
      }
      if (!valid) { input.classList.add('invalid'); return; }
      input.classList.remove('invalid');
      commit({ value: input.value, navigate: nav });
    };
    
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') tryCommit({ intent: 'enter' });
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') {
        e.preventDefault();
        navigating = true;
        tryCommit({ tab: true, shift: e.shiftKey === true });
        setTimeout(() => { navigating = false; }, 0);
      }
    });
    if (params.calendar !== false) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '📅';
      btn.style.marginLeft = '4px';
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const d = typeof value === 'string' ? parseByFormat(format, value) : (value instanceof Date ? value : null);
        const opened = openDateTimePopup({
          anchor: input,
          initialDate: d,
          format,
          i18n: resolveCalendarI18n(params.grid, params),
          grid: params.grid,
          onClear: () => {
            if (!mandatory) { input.value=''; commit({ value: '' }); } else { input.classList.add('invalid'); }
          }
        });
        // Hook Apply button from returned popup for robust time capture
        setTimeout(() => {
          const pop = opened?.el;
          const btnApply = pop?.querySelector('[data-role="apply"]');
          if (!btnApply) return;
          btnApply.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const sel = (opened && typeof opened.getSelectedDate === 'function') ? opened.getSelectedDate() : null;
            const base = sel || d || new Date();
            const t = (opened && typeof opened.getTime === 'function') ? opened.getTime() : '';
            let HH = 0, MI = 0, SS = 0;
            const m = /^([0-1]\\d|2[0-3]):([0-5]\\d)(?::([0-5]\\d))?$/.exec(t || '');
            if (m) { HH = Number(m[1]); MI = Number(m[2]); SS = Number(m[3] || 0); }
            const composed = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), HH, MI, SS));
            const formatted = formatByFmtUtil(format, composed);
            input.value = formatted;
            input.classList.remove('invalid');
            commit({ value: input.value });
          });
          const startTsDocDownDT = Date.now();
          const onDocDownDT = (e2) => {
            if (Date.now() - startTsDocDownDT < 200) return;
            const path = typeof e2.composedPath === 'function' ? e2.composedPath() : [];
            const t = e2.target;
            const cellEl = input.closest && input.closest('.grid-cell');
            const withinInput = path.includes(input);
            const withinCell = cellEl ? path.includes(cellEl) : false;
            const withinPopup = path.some((el) => el && el.classList && el.classList.contains('cg-date-popover')) || (pop && path.includes(pop));
            if (withinInput || withinCell || withinPopup) return;
            // Close by committing current value if valid, else empty
            const raw = String(input.value ?? '').trim();
            if (raw) {
              commit({ value: input.value });
            } else {
              commit({ value: '' });
            }
            document.removeEventListener('mousedown', onDocDownDT, true);
          };
          setTimeout(() => document.addEventListener('mousedown', onDocDownDT, true), 0);
        }, 0);
      });
      const wrapper = document.createElement('span');
      wrapper.style.display = 'inline-flex';
      wrapper.style.gap = '4px';
      wrapper.appendChild(input);
      wrapper.appendChild(btn);
      try { input.focus(); } catch {}
      return wrapper;
    }
    try { input.focus(); } catch {}
    return input;
  });

  // Textarea editor (multi-line)
  registry.register('textarea', ({ value, params = {}, commit, cancel }) => {
    const ta = document.createElement('textarea');
    ta.value = value ?? '';
    ta.rows = params.rows || 3;
    ta.style.resize = params.resize || 'vertical';
    ta.addEventListener('mousedown', (e) => e.stopPropagation());
    ta.addEventListener('click', (e) => e.stopPropagation());
    const tryCommit = (nav) => commit({ value: ta.value, navigate: nav });
    ta.addEventListener('blur', () => tryCommit(undefined));
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') {
        e.preventDefault();
        tryCommit({ tab: true, shift: e.shiftKey === true });
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        tryCommit({ intent: 'enter' });
      }
    });
    setTimeout(() => ta.focus(), 0);
    return ta;
  });
};


