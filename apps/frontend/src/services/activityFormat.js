export const ACTIVITY_META = {
  maintenance: { label: "Manutenção", tone: "warning", icon: "wrench" },
  inspection: { label: "Inspeção", tone: "info", icon: "check" },
  document: { label: "Documento", tone: "info", icon: "doc" },
};

const UNKNOWN_META = { label: "Atividade", tone: "neutral", icon: "doc" };

export function formatActivityDate(value) {
  if (!value) return "";

  if (/^\d{2}\/\d{2}\/\d{4}/.test(value)) {
    return value.slice(0, 10);
  }

  const datePart = value.slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(datePart)
    ? datePart.split("-").reverse().join("/")
    : "";

  if (!date) return "";

  if (value.includes("T")) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    return date;
  }

  return date;
}

function activityDetail(row) {
  if (row.type === "maintenance") return row.status || "";
  if (row.type === "inspection") return row.actor || "Inspeção";

  if (row.type === "document") {
    return row.expiresAt ? `vence ${formatActivityDate(row.expiresAt)}` : "";
  }

  return "";
}

export function buildActivityItem(row) {
  const detail = activityDetail(row);

  return {
    ...row,
    subtitle: [row.vesselName, detail].filter(Boolean).join(" · "),
    time: formatActivityDate(row.occurredAt),
    meta: ACTIVITY_META[row.type] || UNKNOWN_META,
  };
}
