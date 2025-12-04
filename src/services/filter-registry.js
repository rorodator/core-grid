import { createElement } from '../filters/helpers/element.js';
import { addFilterCloseButton } from '../filters/helpers/close-button.js';
import { registerNumericRangeFilter } from '../filters/range-number.js';
import { registerDateRangeFilter } from '../filters/range-date.js';
import { registerOptionsFilter } from '../filters/options-filter.js';
import { registerMultiSelectFilter } from '../filters/multi-select.js';
import { registerSimpleMultiSelectFilter } from '../filters/simple-multi-select.js';

const toNumber = (value) => {
  const number = Number(value);
  return Number.isNaN(number) ? null : number;
};

const toTimestamp = (value) => {
  if (!value) return null;
  const date = new Date(value);
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
};

/**
 * Registre des renderers de filtres (UI).
 * - `register(type, renderer)` pour enregistrer un renderer custom
 * - `get(type)` pour récupérer un renderer (fallback sur `text`)
 */
export class FilterRendererRegistry {
  constructor() {
    this.renderers = new Map();
    this.defaultType = 'text';
  }

  /**
   * Enregistre un renderer de filtre.
   * @param {string} type
   * @param {(ctx: object) => HTMLElement} renderer
   */
  register(type, renderer) {
    if (typeof renderer !== 'function') {
      throw new Error('Filter renderer must be a function');
    }
    this.renderers.set(type, renderer);
  }

  /**
   * Récupère un renderer de filtre pour `type` (fallback sur `text`).
   * @param {string} type
   * @returns {(ctx: object) => HTMLElement}
   */
  get(type) {
    return this.renderers.get(type) || this.renderers.get(this.defaultType);
  }
}

/**
 * Registre des opérateurs de filtres (logique).
 * `evaluate(name, payload)` applique l'opérateur.
 */
export class FilterOperatorRegistry {
  constructor() {
    this.operators = new Map();
    this.register('contains', ({ value, filterValue }) => String(value ?? '').toLowerCase().includes(String(filterValue ?? '').toLowerCase()));
    this.register('equals', ({ value, filterValue }) => value === filterValue);
    this.register('greaterThan', ({ value, filterValue }) => Number(value) > Number(filterValue));
    this.register('lessThan', ({ value, filterValue }) => Number(value) < Number(filterValue));
    this.register('between', ({ value, filterValue }) => {
      if (value === undefined || value === null) return false;
      const number = toNumber(value);
      if (number === null) return false;
      const min = filterValue?.min ?? null;
      const max = filterValue?.max ?? null;
      if (min !== null && number < Number(min)) return false;
      if (max !== null && number > Number(max)) return false;
      return true;
    });
    this.register('dateBetween', ({ value, filterValue }) => {
      if (!value) return false;
      const ts = toTimestamp(value);
      if (ts === null) return false;
      const from = toTimestamp(filterValue?.from);
      const to = toTimestamp(filterValue?.to);
      if (from !== null && ts < from) return false;
      if (to !== null && ts > to) return false;
      return true;
    });
    this.register('in', ({ value, filterValue }) => {
      const list = Array.isArray(filterValue) ? filterValue : [];
      if (!list.length) return false;
      return list.some((item) => String(item) === String(value));
    });
  }

  /**
   * Enregistre un opérateur de filtre.
   * @param {string} name
   * @param {(payload: { value:any, filterValue:any, row?:object, field?:string, filter?:object }) => boolean} handler
   */
  register(name, handler) {
    if (typeof handler !== 'function') {
      throw new Error('Filter operator must be a function');
    }
    this.operators.set(name, handler);
  }

  /**
   * Évalue un opérateur sur le payload fourni.
   * @param {string} name
   * @param {object} payload
   * @returns {boolean}
   */
  evaluate(name, payload) {
    const handler = this.operators.get(name || 'contains');
    if (!handler) {
      return true;
    }
    try {
      return handler(payload);
    } catch {
      return true;
    }
  }
}

/**
 * Enregistre les renderers de filtres par défaut (texte, ranges, options, multi).
 * @param {FilterRendererRegistry} registry
 */
export const registerDefaultFilterRenderers = (registry) => {
  registry.register('text', ({ column, currentValue, params = {}, apply, close, clear, labels = {} }) => {
    const wrapper = createElement('div', 'filter-popover filter-text');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const input = createElement('input', 'filter-input', {
      type: params.inputType || 'text',
      placeholder: params.placeholder || column.headerName || column.field,
      value: currentValue?.value ?? ''
    });
    const actions = createElement('div', 'filter-actions');
    const applyChange = () => {
      apply({
        value: input.value,
        operator: params.operator || 'contains',
        type: column.filterType || 'text'
      });
    };
    const closeIfNeeded = (fn) => {
      fn();
      close();
    };
    const clearBtn = createElement('button', null, { type: 'button', text: labels.filter?.clear || 'Clear' });
    clearBtn.addEventListener('click', () => {
      input.value = '';
      closeIfNeeded(() => {
        apply({
          value: '',
          operator: params.operator || 'contains',
          type: column.filterType || 'text'
        });
        clear();
      });
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        closeIfNeeded(applyChange);
      }
      if (event.key === 'Escape') {
        close();
      }
    });
    const applyBtn = createElement('button', null, { type: 'button', text: labels.filter?.apply || 'Apply' });
    applyBtn.addEventListener('click', () => {
      closeIfNeeded(applyChange);
    });
    actions.append(clearBtn, applyBtn);
    wrapper.append(title, input, actions);
    setTimeout(() => input.focus(), 0);
    return wrapper;
  });
  registerNumericRangeFilter(registry);
  registerDateRangeFilter(registry);
  registerOptionsFilter(registry);
  registerMultiSelectFilter(registry);
  registerSimpleMultiSelectFilter(registry);
};

