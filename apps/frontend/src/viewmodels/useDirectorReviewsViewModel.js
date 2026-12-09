import { useCallback, useEffect, useState } from "react";
import {
  getDirectorReviews,
  updateDirectorReview,
} from "../services/directorService";

export function useDirectorReviewsViewModel() {
  const [reviews, setReviews] = useState([]);
  const [filters, setFilters] = useState({ status: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async (nextFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const data = await getDirectorReviews(nextFilters);
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Não foi possível carregar as avaliações.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    refresh(filters);
  }, []); // carrega uma vez; filtros atualizam pela ação explícita

  const applyFilters = useCallback(
    async (nextFilters) => {
      setFilters(nextFilters);
      await refresh(nextFilters);
    },
    [refresh],
  );

  const setStatus = useCallback(
    async (id, status) => {
      setSaving(true);
      setError("");
      setNotice("");
      try {
        await updateDirectorReview(id, status);
        setNotice("Status da avaliação atualizado.");
        await refresh(filters);
        return true;
      } catch (err) {
        setError(err.message || "Não foi possível atualizar a avaliação.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [filters, refresh],
  );

  return {
    reviews,
    filters,
    applyFilters,
    setStatus,
    saving,
    loading,
    error,
    notice,
    refresh,
  };
}
