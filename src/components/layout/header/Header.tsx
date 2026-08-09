"use client";
import { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { switchLocaleCookie } from "@/src/lib/switch-locale";
import scss from "./Header.module.scss";

const LOCALES = [
  { code: "ru", label: "РУ" },
  { code: "ky", label: "КЫ" },
];

interface HeaderProps {
  heroRef?: React.RefObject<HTMLDivElement | null>;
}

export function Header({ heroRef }: HeaderProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  // When no heroRef provided (admin page), header is always visible
  const [visible, setVisible] = useState(!heroRef);

  useEffect(() => {
    if (!heroRef) return;
    const el = heroRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting),
      { threshold: 0, rootMargin: "0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [heroRef]);

  const switchLocale = (code: string) => {
    if (code === locale) return;
    switchLocaleCookie(code);
  };

  return (
    <header className={`${scss.header} ${visible ? scss.visible : ""}`}>
      <div className={scss.inner}>
        <span className={scss.brand}>{t("appName")}</span>
        <div className={scss.lang}>
          {LOCALES.map(({ code, label }) => (
            <button
              key={code}
              className={`${scss.langBtn} ${locale === code ? scss.langActive : ""}`}
              onClick={() => switchLocale(code)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
