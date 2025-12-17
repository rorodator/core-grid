import { createElement } from './element.js';

/**
 * Creates common filter action buttons (Clear / Apply).
 * @param {{ labels: object, onClear: Function, onApply: Function }} params
 * @returns {HTMLElement}
 */
export const createFilterActions = ({ labels, onClear, onApply }) => {
  const actions = createElement('div', 'filter-actions');
  const clearBtn = createElement('button', null, { type: 'button', text: labels.filter?.clear || 'Clear' });
  const applyBtn = createElement('button', null, { type: 'button', text: labels.filter?.apply || 'Apply' });

  clearBtn.addEventListener('click', onClear);
  applyBtn.addEventListener('click', onApply);

  actions.append(clearBtn, applyBtn);
  return actions;
};

