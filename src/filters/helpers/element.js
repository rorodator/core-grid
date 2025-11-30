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

