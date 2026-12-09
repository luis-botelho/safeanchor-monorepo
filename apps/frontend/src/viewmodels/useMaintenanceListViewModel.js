import { useCallback, useEffect, useState } from "react";
import {
  getMaintenanceHistory,
  getUpcomingMaintenance,
  patchMaintenance,
} from "../services/maintenanceService";

export function useMaintenanceListViewModel() {
  const [upcoming, setUpcoming] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [nextUpcoming, nextHistory] = await Promise.all([
        getUpcomingMaintenance(),
        getMaintenanceHistory(),
      ]);
      setUpcoming(Array.isArray(nextUpcoming) ? nextUpcoming : []);
      setHistory(Array.isArray(nextHistory) ? nextHistory : []);
    } catch (err) {
      setError(err.message || "Não foi possível carregar as manutenções.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const complete = useCallback(
    async (id) => {
      setError("");
      try {
        await patchMaintenance(id, { status: "COMPLETED" });
        await refresh();
        return true;
      } catch (err) {
        setError(err.message || "Não foi possível concluir a manutenção.");
        return false;
      }
    },
    [refresh],
  );

  return {
    upcoming,
    history,
    isLoading,
    error,
    complete,
    refresh,
  };
}
