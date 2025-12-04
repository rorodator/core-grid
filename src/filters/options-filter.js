import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { normalizeOptions, deriveOptionsFromRows } from './helpers/list-utils.js';
import { addFilterCloseButton } from './helpers/close-button.js';

/**
 * Registers the 'options' filter (simple select).
 * - If `params.options` is not provided, derives unique values from `allRows`.
 * @param {import('../services/filter-registry.js').FilterRendererRegistry} registry
 */
export const registerOptionsFilter = (registry) => {
  registry.register('options', ({ column, currentValue, apply, close, clear, labels = {}, params = {}, allRows = [] }) => {
    const activeValue = currentValue?.value ?? '';
    const wrapper = createElement('div', 'filter-popover filter-options');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const select = createElement('select', 'filter-select');
    const options = params.options && params.options.length
      ? params.options
      : deriveOptionsFromRows(allRows, column.field);
    const normalizedOptions = normalizeOptions(options);
    select.appendChild(createOption('', labels.filter?.all || 'All'));
    normalizedOptions.forEach((option) => {
      select.appendChild(createOption(option.value, option.label));
    });

    if (activeValue) {
      select.value = String(activeValue);
    }

    const submit = () => {
      apply({
        value: select.value || null,
        operator: 'equals',
        type: column.filterType || 'options'
      });
    };

    const actions = createFilterActions({
      labels,
      onClear: () => {
        select.value = '';
        submit();
        clear();
        close();
      },
      onApply: () => {
        submit();
        close();
      }
    });

    select.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        submit();
        close();
      }
      if (event.key === 'Escape') {
        close();
      }
    });

    wrapper.append(title, select, actions);
    setTimeout(() => select.focus(), 0);
    return wrapper;
  });
};

const createOption = (value, label) => {
  return createElement('option', null, { value, text: label });
};

