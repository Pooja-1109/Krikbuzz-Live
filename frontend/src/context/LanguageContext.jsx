import { createContext, useContext, useEffect } from "react";
import { TRANSLATIONS } from "../i18n/translations.js";

const LEGACY_LANG_STORAGE_KEY = "krikbuzz_lang";

function resolveNested(obj, path) {
  return String(path || "")
    .split(".")
    .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function interpolate(template, params) {
  if (typeof template !== "string" || !params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    params[key] !== undefined && params[key] !== null ? String(params[key]) : ""
  );
}

function translate(key, params) {
  const val = resolveNested(TRANSLATIONS.en, key) ?? key;
  if (Array.isArray(val)) return val;
  return interpolate(val, params);
}

const ENGLISH_VALUE = {
  lang: "en",
  locale: "en-IN",
  t: translate,
};

const LanguageContext = createContext(ENGLISH_VALUE);

export function LanguageProvider({ children }) {
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = "en";
    }
    try {
      window.localStorage.removeItem(LEGACY_LANG_STORAGE_KEY);
    } catch {
      // Ignore storage errors (private mode, tests)
    }
  }, []);

  return (
    <LanguageContext.Provider value={ENGLISH_VALUE}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
