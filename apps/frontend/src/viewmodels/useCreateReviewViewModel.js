import { useCallback, useEffect, useState } from "react";
import { getMaintenanceById } from "../services/maintenanceService";
import { submitReview } from "../services/reviewService";

export function useCreateReviewViewModel(maintenanceId) {
  const [item, setItem] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!maintenanceId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError("");
      try {
        const data = await getMaintenanceById(maintenanceId);
        if (active) setItem(data);
      } catch (err) {
        if (active) setError(err.message || "Não foi possível carregar a manutenção.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [maintenanceId]);

  const submit = useCallback(async () => {
    setError("");
    setSuccess(false);

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      setError("Selecione uma nota de 1 a 5.");
      return false;
    }

    setIsLoading(true);
    try {
      await submitReview(maintenanceId, { rating: numericRating, comment: comment.trim() });
      setSuccess(true);
      return true;
    } catch (err) {
      setError(err.message || "Não foi possível enviar a avaliação.");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [comment, maintenanceId, rating]);

  return {
    rating,
    setRating,
    comment,
    setComment,
    submit,
    error,
    isLoading,
    success,
    item,
  };
}
