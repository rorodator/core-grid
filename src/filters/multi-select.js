import { createElement } from './helpers/element.js';
import { createFilterActions } from './helpers/actions.js';
import { normalizeOptions, deriveOptionsFromRows } from './helpers/list-utils.js';
import { addFilterCloseButton } from './helpers/close-button.js';

/**
 * Registers the 'multi-select-advanced' filter:
 * - Search input to filter options
 * - Inline "Select all / Clear all"
 * - Returns an array of selected values using operator 'in'
 * @param {import('../services/filter-registry.js').FilterRendererRegistry} registry
 */
export const registerMultiSelectFilter = (registry) => {
  registry.register('multi-select-advanced', ({ column, currentValue = {}, apply, close, clear, labels = {}, params = {}, allRows = [] }) => {
    const preselected = Array.isArray(currentValue?.value) ? currentValue.value : [];
    const wrapper = createElement('div', 'filter-popover filter-multi-select-advanced');
    const closeLabel = labels.filter?.closeButton || labels.filter?.close || 'Close';
    addFilterCloseButton(wrapper, () => close(), closeLabel);
    const title = createElement('div', 'filter-title', {
      text: `${labels.filter?.title || 'Filter'}: ${column.headerName || column.field}`
    });
    const searchInput = createElement('input', 'filter-input', {
      type: 'text',
      placeholder: labels.filter?.search || 'Search...'
    });
    const resultsContainer = createElement('div', 'filter-options-container');
    const sourceOptions = params.options && params.options.length
      ? params.options
      : deriveOptionsFromRows(allRows, column.field);
    const options = normalizeOptions(sourceOptions);
    let filteredOptions = options.slice();
    const selectedValues = new Set(preselected);

    const renderOptions = () => {
      resultsContainer.innerHTML = '';
      filteredOptions.forEach((option) => {
        const item = createElement('label', 'filter-option-item');
        const checkbox = createElement('input', null, {
          type: 'checkbox',
          value: option.value,
          checked: selectedValues.has(option.value)
        });
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) {
            selectedValues.add(option.value);
          } else {
            selectedValues.delete(option.value);
          }
        });
        item.append(checkbox, document.createTextNode(option.label));
        resultsContainer.appendChild(item);
      });
    };

    searchInput.addEventListener('input', () => {
      const query = searchInput.value.toLowerCase();
      filteredOptions = options.filter((option) => option.label.toLowerCase().includes(query));
      renderOptions();
    });

    const selectAll = createElement('button', null, { type: 'button', text: labels.filter?.selectAll || 'Select all' });
    selectAll.addEventListener('click', () => {
      filteredOptions.forEach((option) => selectedValues.add(option.value));
      renderOptions();
    });
    const clearAll = createElement('button', null, { type: 'button', text: labels.filter?.clearAll || 'Clear all' });
    clearAll.addEventListener('click', () => {
      selectedValues.clear();
      renderOptions();
    });
    const actionsInline = createElement('div', 'filter-inline-actions');
    actionsInline.append(selectAll, clearAll);

    const submit = () => {
      apply({
        value: Array.from(selectedValues),
        operator: 'in',
        type: column.filterType || 'multi-select-advanced'
      });
    };

    const actions = createFilterActions({
      labels,
      onClear: () => {
        selectedValues.clear();
        submit();
        clear();
        close();
      },
      onApply: () => {
        submit();
        close();
      }
    });

    wrapper.append(title, searchInput, actionsInline, resultsContainer, actions);
    renderOptions();
    setTimeout(() => searchInput.focus(), 0);
    return wrapper;
  });
};

