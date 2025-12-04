import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { addFilterCloseButton } from './helpers/close-button.js';

/**
 * Registers the 'number-range' filter:
 * - Two numeric inputs (min/max) using 'between' operator
 * @param {import('../services/filter-registry.js').FilterRendererRegistry} registry
 */
export const registerNumericRangeFilter = (registry) => {
  registry.register('number-range', ({ column, currentValue = {}, apply, close, clear, labels = {} }) => {
    const current = currentValue?.value || {};
    const wrapper = createElement('div', 'filter-popover filter-number-range');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const minInput = createElement('input', 'filter-input', {
      type: 'number',
      placeholder: labels.filter?.min || 'Min',
      value: current?.min ?? ''
    });
    const maxInput = createElement('input', 'filter-input', {
      type: 'number',
      placeholder: labels.filter?.max || 'Max',
      value: current?.max ?? ''
    });

    const submit = () => {
      apply({
        value: {
          min: minInput.value === '' ? null : Number(minInput.value),
          max: maxInput.value === '' ? null : Number(maxInput.value)
        },
        operator: 'between',
        type: column.filterType || 'number-range'
      });
    };

    const actions = createFilterActions({
      labels,
      onClear: () => {
        minInput.value = '';
        maxInput.value = '';
        submit();
        clear();
        close();
      },
      onApply: () => {
        submit();
        close();
      }
    });

    [minInput, maxInput].forEach((input) => {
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

    wrapper.append(title, minInput, maxInput, actions);
    setTimeout(() => minInput.focus(), 0);
    return wrapper;
  });
};

