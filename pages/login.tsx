import React from "react";
import { Link, Navigate } from "react-router-dom";
import { AuthScreen } from "../components/AuthScreen";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { useAuth } from "../helpers/useAuth";
import { useI18n } from "../helpers/i18n";

export default function LoginPage() {
  const { t } = useI18n();
  const { authState } = useAuth();
  if (authState.type === "authenticated") return <Navigate to="/" replace />;
  return (
    <>
      <title>{`${t.signIn} | Fight Forge`}</title>
      <AuthScreen
        title={t.signIn}
        footer={
          <>
            {t.noAccount} <Link to="/register">{t.createAccount}</Link>
          </>
        }
      >
        <PasswordLoginForm />
      </AuthScreen>
    </>
  );
}