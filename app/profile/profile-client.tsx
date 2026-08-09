"use client";

import { useState } from "react";
import axios from "axios";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { ProfileResponse } from "@/src/features/profile/profile-types";
import { ChangePinDialog } from "./change-pin-dialog";
import scss from "./page.module.scss";

interface ProfileClientProps { profile: ProfileResponse }

export function ProfileClient({ profile }: ProfileClientProps) {
  const t = useTranslations("profile");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = profile;
  const [showChangePin, setShowChangePin] = useState(false);
  const initials = `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();

  const logout = async () => {
    if (!window.confirm(t("logoutConfirm"))) return;
    await axios.post("/api/logout"); queryClient.clear(); router.replace("/login"); router.refresh();
  };

  return <main className={scss.page}>
    <div className={scss.shell}>
      <header className={scss.header}>
        <button type="button" onClick={() => router.back()} aria-label={t("back")}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span>{t("title")}</span>
      </header>
      <section className={scss.identity}>
        <div className={scss.avatar}>{initials}</div><div><h1>{user.firstName} {user.lastName}</h1><p>{user.role === "admin" ? t("directorRole") : t("teacherRole")}</p></div>
        <span className={scss.status}>{t("active")}</span>
        <dl><div><dt>{t("phone")}</dt><dd>{user.phone}</dd></div></dl>
      </section>
      <section className={scss.security}>
        <span className={scss.securityIcon} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <rect x="5" y="10" width="14" height="10" rx="3" />
            <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10M12 14v2" />
          </svg>
        </span>
        <div className={scss.securityCopy}>
          <span className={scss.eyebrow}>{t("security")}</span>
          <h2>{t("pinCode")}</h2>
          <p>{t("pinSecurityHint")}</p>
        </div>
        <button type="button" className={scss.changePinButton} onClick={() => setShowChangePin(true)}>
          {t("changePinAction")}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" /></svg>
        </button>
      </section>
      <button className={scss.logout} onClick={logout}>{t("logout")}</button>
    </div>
    <ChangePinDialog open={showChangePin} onClose={() => setShowChangePin(false)} />
  </main>;
}
