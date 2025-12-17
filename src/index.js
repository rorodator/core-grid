/**
 * Entry point module that registers the <core-grid> custom element.
 * Also re-exports the class for programmatic usage.
 */
import { CoreGridElement } from './grid-element.js';

if (!customElements.get('core-grid')) {
  customElements.define('core-grid', CoreGridElement);
}

export { CoreGridElement };

