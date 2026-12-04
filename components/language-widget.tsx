"use client";

import { isLanguageCode, languages, useLanguage } from "@/components/language-provider";

export function LanguageWidget() {
  const { language, setLanguage, text } = useLanguage();

  return (
    <label className="language-widget" title={text("language", "Language")}>
      <span className="language-widget-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      </span>
      <span className="language-widget-label">{text("language", "Language")}</span>
      <select
        aria-label={text("language", "Language")}
        value={language}
        onChange={(event) => {
          if (isLanguageCode(event.target.value)) setLanguage(event.target.value);
        }}
      >
        {languages.map((option) => (
          <option value={option.code} key={option.code}>{option.name}</option>
        ))}
      </select>
    </label>
  );
}
