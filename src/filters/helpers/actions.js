import { createElement } from './element.js';

export const createFilterActions = ({ labels, onClear, onApply }) => {
  const actions = createElement('div', 'filter-actions');
  const clearBtn = createElement('button', null, { type: 'button', text: labels.filter?.clear || 'Clear' });
  const applyBtn = createElement('button', null, { type: 'button', text: labels.filter?.apply || 'Apply' });

  clearBtn.addEventListener('click', onClear);
  applyBtn.addEventListener('click', onApply);

  actions.append(clearBtn, applyBtn);
  return actions;
};

