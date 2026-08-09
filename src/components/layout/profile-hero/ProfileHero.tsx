"use client";
import { useLocale, useTranslations } from "next-intl";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import Link from "next/link";
import { switchLocaleCookie } from "@/src/lib/switch-locale";
import { useMe } from "@/src/api/use-me";
import scss from "./ProfileHero.module.scss";

const LOCALES = [
  { code: "ru", label: "РУ" },
  { code: "ky", label: "КЫ" },
];

export function ProfileHero() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const { data: meData } = useMe();

  const user = meData?.user;

  const initials = user
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "—";

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t("greetingMorning")
      : hour < 17
        ? t("greetingDay")
        : t("greetingEvening");

  const dateLabel = format(new Date(), "EEEE, d MMMM", { locale: ru });

  const switchLocale = (code: string) => {
    if (code === locale) return;
    switchLocaleCookie(code);
  };

  return (
    <div className={scss.hero}>
      <div className={scss.inner}>
        <div className={scss.info}>
          {user ? (
            <>
              <span className={scss.name}>
                {greeting}, {user.firstName}!
              </span>
              <span className={scss.date}>{dateLabel}</span>
            </>
          ) : (
            <>
              <span className={scss.nameSkeleton} />
              <span className={scss.dateSkeleton} />
            </>
          )}
        </div>

        <div className={scss.side}>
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
          <Link href="/profile" className={scss.avatar} aria-label="Открыть профиль">{initials}</Link>
        </div>
      </div>
    </div>
  );
}
