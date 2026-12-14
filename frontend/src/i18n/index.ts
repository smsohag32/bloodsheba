import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import bn from './bn.json';
import en from './en.json';

const STORAGE_KEY = 'bloodsheba-lang';
const savedLang = localStorage.getItem(STORAGE_KEY) === 'bn' ? 'bn' : 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    bn: { translation: bn },
  },
  lng: savedLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

document.documentElement.lang = savedLang;

/** Switches UI language and updates <html lang> so Bengali typography renders properly. */
export function setAppLanguage(lang: 'en' | 'bn'): void {
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  void i18n.changeLanguage(lang);
}

export default i18n;
