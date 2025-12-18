import DefaultTheme from 'vitepress/theme';
import './styles.css';
import { App, h } from 'vue';
import SiteControls from '../../components/SiteControls.vue';

export default {
  ...DefaultTheme,
  enhanceApp({ app }: { app: App }) {
    // no-op for now
  },
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => h(SiteControls)
    });
  }
};



