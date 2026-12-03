import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { LanguageToggle } from "../components/LanguageToggle";
import { useAuth } from "../helpers/useAuth";
import { useI18n } from "../helpers/i18n";
import styles from "./account.module.css";

export default function AccountPage() {
  const { t } = useI18n();
  const { authState, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const user = authState.type === "authenticated" ? authState.user : null;
  if (authState.type === "loading") {
    return (
      <>
        <title>{`${t.account} | Fight Forge`}</title>
        <h1 className={styles.title}>{t.account}</h1>
        <p className={styles.muted}>{t.loadingAccount}</p>
      </>
    );
  }
  return (
    <>
      <title>{`${t.account} | Fight Forge`}</title>
      <h1 className={styles.title}>{t.account}</h1>
      <dl className={styles.list}>
        <div className={styles.row}>
          <dt>{t.signedInAs}</dt>
          <dd>
            <strong>{user?.displayName}</strong>
            <span className={styles.muted}>{user?.email}</span>
          </dd>
        </div>
        <div className={styles.row}>
          <dt>{t.language}</dt>
          <dd>
            <LanguageToggle />
          </dd>
        </div>
        <div className={styles.row}>
          <dt>{t.aiTitle}</dt>
          <dd className={styles.muted}>{t.aiBody}</dd>
        </div>
      </dl>
      <p className={styles.muted}>{t.privacy}</p>
      <p className={styles.muted}>{t.internalNote}</p>
      <Button
        variant="outline"
        disabled={signingOut}
        aria-busy={signingOut}
        onClick={async () => {
          setSigningOut(true);
          try {
            await logout();
          } catch (error) {
            // logout() already cleared the session in the UI; a failed server
            // call should not leave the button stuck or throw unhandled.
            console.error("Sign-out request failed", error);
          } finally {
            setSigningOut(false);
            navigate("/login");
          }
        }}
      >
        {signingOut ? `${t.signOut}…` : t.signOut}
      </Button>
    </>
  );
}