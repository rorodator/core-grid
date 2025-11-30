import { CoreGridElement } from './grid-element.js';

if (!customElements.get('core-grid')) {
  customElements.define('core-grid', CoreGridElement);
}

export { CoreGridElement };

