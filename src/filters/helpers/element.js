/**
 * Creates an HTMLElement with optional className and convenience props.
 * Supported props:
 *  - text: textContent
 *  - html: innerHTML
 *  - standard DOM properties (id, type, value...) set directly when possible
 *  - other keys are applied as attributes
 * @param {string} tag
 * @param {string} [className]
 * @param {object} [props]
 * @returns {HTMLElement}
 */
export const createElement = (tag, className, props = {}) => {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  Object.entries(props).forEach(([key, value]) => {
    if (key === 'text') {
      element.textContent = value;
    } else if (key === 'html') {
      element.innerHTML = value;
    } else if (key in element) {
      element[key] = value;
    } else {
      element.setAttribute(key, value);
    }
  });
  return element;
};

