/**
 * Entry point module that registers the <my-grid> custom element.
 * Also re-exports the class for programmatic usage.
 */
import { MyGridElement } from './my-grid-element.js';

if (!customElements.get('my-grid')) {
  customElements.define('my-grid', MyGridElement);
}

export { MyGridElement };

