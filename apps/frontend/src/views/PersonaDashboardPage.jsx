import { useAuth } from "../context/AuthContext";
import DashboardPage from "./DashboardPage";
import ProviderDashboardPage from "./ProviderDashboardPage";
import MarinaDashboardPage from "./MarinaDashboardPage";

export default function PersonaDashboardPage() {
  const { user } = useAuth();
  const isDemoPersona =
    user?.persona === "SERVICE_PROVIDER" || user?.persona === "MARINA";

  let dashboard = <DashboardPage />;

  if (user?.persona === "SERVICE_PROVIDER") {
    dashboard = <ProviderDashboardPage />;
  } else if (user?.persona === "MARINA") {
    dashboard = <MarinaDashboardPage />;
  }

  return (
    <>
      {isDemoPersona && (
        <div className="alert" role="status" style={{ marginBottom: 16 }}>
          Perfil de demonstração: trocar de persona altera apenas a navegação.
          Permissões continuam definidas por papel (role) e vínculo (Party).
        </div>
      )}
      {dashboard}
    </>
  );
}