import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { normalizeOptions, deriveOptionsFromRows } from './helpers/list-utils.js';
import { addFilterCloseButton } from './helpers/close-button.js';

/**
 * Registers the 'multi-checkbox' filter:
 * - Simple list of checkboxes, returns an array of values ('in' operator)
 * @param {import('../services/filter-registry.js').FilterRendererRegistry} registry
 */
export const registerSimpleMultiSelectFilter = (registry) => {
  registry.register('multi-checkbox', ({ column, currentValue = {}, apply, close, clear, labels = {}, params = {}, allRows = [] }) => {
    const preselected = Array.isArray(currentValue?.value) ? currentValue.value : [];
    const wrapper = createElement('div', 'filter-popover filter-multi-checkbox');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const list = createElement('div', 'filter-checkbox-list');
    const optionsSource = params.options && params.options.length
      ? params.options
      : deriveOptionsFromRows(allRows, column.field);
    const options = normalizeOptions(optionsSource);
    const selected = new Set(preselected);

    options.forEach((option) => {
      const row = createElement('label', 'filter-checkbox-item');
      const checkbox = createElement('input', null, {
        type: 'checkbox',
        value: option.value,
        checked: selected.has(option.value)
      });
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          selected.add(option.value);
        } else {
          selected.delete(option.value);
        }
      });
      row.append(checkbox, document.createTextNode(option.label));
      list.appendChild(row);
    });

    const submit = () => {
      apply({
        value: Array.from(selected),
        operator: 'in',
        type: column.filterType || 'multi-checkbox'
      });
    };

    const actions = createFilterActions({
      labels,
      onClear: () => {
        selected.clear();
        submit();
        clear();
        close();
      },
      onApply: () => {
        submit();
        close();
      }
    });

    wrapper.append(title, list, actions);
    setTimeout(() => {
      const firstInput = list.querySelector('input');
      firstInput?.focus();
    }, 0);
    return wrapper;
  });
};

