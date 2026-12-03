import { Link, Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import AppShell from "./AppShell";
import LoadingFallback from "./LoadingFallback";

export default function DirectorRoute() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <LoadingFallback label="Validando acesso da diretoria" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!["DIRECTOR", "ADMIN"].includes(user.roleKey)) {
    return (
      <main style={{ maxWidth: 560, margin: "48px auto", padding: "0 24px" }}>
        <div className="card card--padding" role="alert">
          <h1 className="page-header__title">Sem acesso à diretoria</h1>
          <p className="page-header__subtitle">
            Sua conta não tem o papel DIRECTOR ou ADMIN. Fale com a diretoria
            se precisar deste acesso.
          </p>
          <Link
            className="btn btn--primary btn--sm state-view__action"
            to="/dashboard"
          >
            Voltar ao painel
          </Link>
        </div>
      </main>
    );
  }

  return <AppShell />;
}
