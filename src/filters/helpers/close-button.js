import { createElement } from './element.js';

export const addFilterCloseButton = (wrapper, onClose, label = 'Close') => {
  if (!(wrapper instanceof HTMLElement) || typeof onClose !== 'function') {
    return null;
  }
  const button = createElement('button', 'filter-close-button', {
    type: 'button',
    title: label,
    'aria-label': label,
    html: '&times;'
  });
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onClose();
  });
  wrapper.appendChild(button);
  return button;
};

