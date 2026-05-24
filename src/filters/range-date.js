import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { addFilterCloseButton } from './helpers/close-button.js';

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
    const fromInput = createElement('input', 'filter-input', {
      type: 'date',
      value: current?.from ?? ''
    });
    const toInput = createElement('input', 'filter-input', {
      type: 'date',
      value: current?.to ?? ''
    });

    const submit = () => {
      apply({
        value: {
          from: fromInput.value || null,
          to: toInput.value || null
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
    });

    wrapper.append(title, fromInput, toInput, actions);
    setTimeout(() => fromInput.focus(), 0);
    return wrapper;
  });
};

