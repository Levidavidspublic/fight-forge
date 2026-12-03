import React from "react";
import { Link, Navigate } from "react-router-dom";
import { AuthScreen } from "../components/AuthScreen";
import { PasswordRegisterForm } from "../components/PasswordRegisterForm";
import { useAuth } from "../helpers/useAuth";
import { useI18n } from "../helpers/i18n";

export default function RegisterPage() {
  const { t } = useI18n();
  const { authState } = useAuth();
  if (authState.type === "authenticated") return <Navigate to="/" replace />;
  return (
    <>
      <title>{`${t.createAccount} | Fight Forge`}</title>
      <AuthScreen
        title={t.createAccount}
        footer={
          <>
            {t.haveAccount} <Link to="/login">{t.signIn}</Link>
          </>
        }
      >
        <PasswordRegisterForm />
      </AuthScreen>
    </>
  );
}