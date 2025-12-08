import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { addFilterCloseButton } from './helpers/close-button.js';
import { maskByFormat, parseByFormat, toIsoDate } from '../utils/date-format.js';

/**
 * Registers the 'date-range' filter:
 * - Two inputs (from/to) using 'dateBetween' operator
 * @param {import('../services/filter-registry.js').FilterRendererRegistry} registry
 */
export const registerDateRangeFilter = (registry) => {
  registry.register('date-range', ({ column, currentValue = {}, apply, close, clear, labels = {} }) => {
    const current = currentValue?.value || {};
    const wrapper = createElement('div', 'filter-popover filter-date-range');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const fmt = (column.filterParams && typeof column.filterParams.format === 'string') ? column.filterParams.format : 'YYYY-MM-DD';

    const fromInput = createElement('input', 'filter-input', {
      type: 'text',
      placeholder: fmt,
      value: current?.from ? maskByFormat(current.from, fmt) : ''
    });
    const fromBtn = createElement('button', 'filter-calendar-btn', { type: 'button', text: '📅', title: 'Calendrier' });
    fromBtn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    fromBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      import('../widgets/calendar-popup.js').then(({ openDatePopup, resolveCalendarI18n }) => {
        const initial = parseByFormat(fmt, fromInput.value);
        openDatePopup({
          anchor: fromInput,
          initialDate: initial,
          i18n: resolveCalendarI18n(null, {}),
          onPick: (picked) => { fromInput.value = maskByFormat(toIsoDate(picked), fmt); },
          onClear: () => { fromInput.value = ''; }
        });
      });
    });
    const toInput = createElement('input', 'filter-input', {
      type: 'text',
      placeholder: fmt,
      value: current?.to ? maskByFormat(current.to, fmt) : ''
    });
    const toBtn = createElement('button', 'filter-calendar-btn', { type: 'button', text: '📅', title: 'Calendrier' });
    toBtn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    toBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      import('../widgets/calendar-popup.js').then(({ openDatePopup, resolveCalendarI18n }) => {
        const initial = parseByFormat(fmt, toInput.value);
        openDatePopup({
          anchor: toInput,
          initialDate: initial,
          i18n: resolveCalendarI18n(null, {}),
          onPick: (picked) => { toInput.value = maskByFormat(toIsoDate(picked), fmt); },
          onClear: () => { toInput.value = ''; }
        });
      });
    });

    const submit = () => {
      const fromDt = parseByFormat(fmt, fromInput.value);
      const toDt = parseByFormat(fmt, toInput.value);
      apply({
        value: {
          from: fromDt ? toIsoDate(fromDt) : null,
          to: toDt ? toIsoDate(toDt) : null
        },
        operator: 'dateBetween',
        type: column.filterType || 'date-range'
      });
    };

    const actions = createFilterActions({
      labels,
      onClear: () => {
        fromInput.value = '';
        toInput.value = '';
        submit();
        clear();
        close();
      },
      onApply: () => {
        submit();
        close();
      }
    });

    [fromInput, toInput].forEach((input) => {
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          submit();
          close();
        }
        if (event.key === 'Escape') {
          close();
        }
      });
      input.addEventListener('input', () => { input.value = maskByFormat(input.value, fmt); });
    });

    const fromWrap = createElement('div', 'filter-input-with-icon');
    fromWrap.append(fromInput, fromBtn);
    const toWrap = createElement('div', 'filter-input-with-icon');
    toWrap.append(toInput, toBtn);
    wrapper.append(title, fromWrap, toWrap, actions);
    setTimeout(() => fromInput.focus(), 0);
    return wrapper;
  });
};

