import { createInstance } from "i18next";
import { galleryEn, galleryAr } from "./galleryMessages";
const en = {
  ...galleryEn,
  title: "Preferences",
  language: "Language",
  appearance: "Appearance",
  en: "English",
  ar: "العربية",
  system: "Use device setting",
  light: "Light",
  dark: "Dark",
  readError: "Your saved preferences could not be loaded.",
  writeError: "Your change could not be saved.",
  retry: "Try again",
};
const ar: Record<keyof typeof en, string> = {
  ...galleryAr,
  title: "التفضيلات",
  language: "اللغة",
  appearance: "المظهر",
  en: "English",
  ar: "العربية",
  system: "استخدام إعداد الجهاز",
  light: "فاتح",
  dark: "داكن",
  readError: "تعذّر تحميل تفضيلاتك المحفوظة.",
  writeError: "تعذّر حفظ التغيير.",
  retry: "إعادة المحاولة",
};
export const i18n = createInstance();
void i18n.init({
  lng: "en",
  fallbackLng: "en",
  resources: { en: { translation: en }, ar: { translation: ar } },
  initAsync: false,
  interpolation: { escapeValue: false },
});
