export class EditorRegistry {
  constructor() {
    this.editors = new Map();
    this.defaultType = 'text';
  }
  register(type, renderer) {
    if (!type) throw new Error('Editor type is required');
    if (typeof renderer !== 'function') throw new Error('Editor renderer must be a function');
    this.editors.set(String(type), renderer);
  }
  get(type) {
    return this.editors.get(type) || this.editors.get(this.defaultType);
  }
}

export const registerDefaultEditors = (registry) => {
  // Text editor with constraints
  registry.register('text', ({ value, params = {}, commit, cancel }) => {
    const input = document.createElement('input');
    const textType = params.textType || 'any'; // 'any'|'number'|'integer'|'custom'
    if (params.inputType) input.type = params.inputType;
    else if (textType === 'number' || textType === 'integer') input.type = 'text';
    input.value = value ?? '';
    // prevent bubbling to row click
    input.addEventListener('mousedown', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    const parseNumber = (v) => {
      const n = Number(String(v).trim());
      return Number.isFinite(n) ? n : NaN;
    };
    const isValid = (v) => {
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
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryCommit({ tab: false, shift: false });
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') {
        e.preventDefault();
        tryCommit({ tab: true, shift: e.shiftKey === true });
      }
    });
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
    select.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commit({ value: select.value, navigate: { tab: false, shift: false } });
      if (e.key === 'Escape') cancel();
      if (e.key === 'Tab') {
        e.preventDefault();
        commit({ value: select.value, navigate: { tab: true, shift: e.shiftKey === true } });
      }
    });
    setTimeout(() => select.focus(), 0);
    return select;
  });
};


