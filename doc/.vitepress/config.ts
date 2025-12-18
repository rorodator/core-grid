import { defineConfig } from 'vitepress';

export default defineConfig({
  title: 'MyGRID',
  description: 'Interactive data grid — features, configuration and API',
  lang: 'en-US',
  head: [],
  markdown: { lineNumbers: false },
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Getting Started', link: '/getting-started' },
      { text: 'Concepts', link: '/concepts' },
      { text: 'Cookbook', link: '/cookbook' },
      { text: 'Keyboard', link: '/keyboard-shortcuts' },
      {
        text: 'Features',
        items: [
          { text: 'Columns & Formatting', link: '/features/columns' },
          { text: 'Column Visibility & Order', link: '/features/column-visibility-order' },
          { text: 'Selection', link: '/features/selection' },
          { text: 'Editing', link: '/features/editing' },
          { text: 'Filtering', link: '/features/filtering' },
          { text: 'Sorting & Pagination', link: '/features/sorting-pagination' },
          { text: 'Grouping', link: '/features/grouping' },
          { text: 'Master/Detail', link: '/features/master-detail' },
          { text: 'Pinning & Sizing', link: '/features/pinning-sizing' },
          { text: 'Infinite Scroll', link: '/features/infinite' },
          { text: 'Export', link: '/features/export' },
          { text: 'Themes & i18n', link: '/features/themes-i18n' },
          { text: 'Layout & Overlays', link: '/features/layout-overlays' }
        ]
      },
      { text: 'API', link: '/api/' }
    ],
    sidebar: {
      '/': [
        { text: 'Introduction', link: '/' },
        { text: 'Getting Started', link: '/getting-started' },
        { text: 'Concepts', link: '/concepts' },
        { text: 'Cookbook', link: '/cookbook' }
      ],
      '/features/': [
        { text: 'Columns & Formatting', link: '/features/columns' },
        { text: 'Column Visibility & Order', link: '/features/column-visibility-order' },
        { text: 'Selection', link: '/features/selection' },
        { text: 'Editing', link: '/features/editing' },
        { text: 'Filtering', link: '/features/filtering' },
        { text: 'Sorting & Pagination', link: '/features/sorting-pagination' },
        { text: 'Grouping', link: '/features/grouping' },
        { text: 'Master/Detail', link: '/features/master-detail' },
        { text: 'Pinning & Sizing', link: '/features/pinning-sizing' },
        { text: 'Infinite Scroll', link: '/features/infinite' },
        { text: 'Export', link: '/features/export' },
        { text: 'Themes & i18n', link: '/features/themes-i18n' }
      ],
      '/api/': [
        { text: 'API Overview', link: '/api/overview' },
        { text: 'Events Catalog', link: '/events' },
        { text: 'Themes & Tokens', link: '/themes-tokens' },
        { text: 'State & Persistence', link: '/state' },
        { text: 'Diagnostics & Toolbar', link: '/diagnostics-toolbar' },
        { text: 'Reference (JSDoc)', link: '/api/' }
      ]
    },
    outline: false,
    socialLinks: []
  },
  vite: {
    server: {
      fs: { strict: false }
    }
  }
});


