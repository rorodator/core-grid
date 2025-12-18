import { ref, readonly } from 'vue';

const siteLanguage = ref<'en' | 'fr'>('en');
const siteThemePreset = ref<'light' | 'dark' | 'bnp'>('light');

export function useSiteState() {
  return {
    siteLanguage,
    siteThemePreset,
    readonlyLanguage: readonly(siteLanguage),
    readonlyTheme: readonly(siteThemePreset)
  };
}



