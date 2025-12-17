import { createElement } from './element.js';

/**
 * Adds a close button to a filter popover wrapper.
 * @param {HTMLElement} wrapper
 * @param {Function} onClose
 * @param {string} [label='Close']
 * @returns {HTMLElement|null}
 */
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

