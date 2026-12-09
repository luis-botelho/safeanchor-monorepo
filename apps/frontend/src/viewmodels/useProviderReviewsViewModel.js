import { useCallback, useEffect, useState } from "react";
import { getAccountProviders } from "../services/providerService";
import { getProviderReviews, submitReport } from "../services/reviewService";

function resolveProviderName(providers, partyId) {
  const list = Array.isArray(providers) ? providers : [];
  const match = list.find((provider) => provider.partyId === partyId);
  return match?.name || "";
}

export function useProviderReviewsViewModel(partyId) {
  const [data, setData] = useState(null);
  const [providerName, setProviderName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    if (!partyId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const [reviewsData, providers] = await Promise.all([
        getProviderReviews(partyId),
        getAccountProviders(),
      ]);
      setData(reviewsData || null);
      setProviderName(resolveProviderName(providers, partyId));
    } catch (err) {
      setError(err.message || "Não foi possível carregar as avaliações.");
    } finally {
      setIsLoading(false);
    }
  }, [partyId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const report = useCallback(
    async (reviewId, reason) => {
      setError("");
      setNotice("");
      try {
        await submitReport(reviewId, reason);
        setNotice("Denúncia registrada.");
        await refresh();
        return true;
      } catch (err) {
        setError(err.message || "Não foi possível registrar a denúncia.");
        return false;
      }
    },
    [refresh],
  );

  return {
    data,
    providerName,
    error,
    isLoading,
    report,
    notice,
  };
}
