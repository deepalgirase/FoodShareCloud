export function getExpiryInfo(expiryAt) {
  if (!expiryAt) {
    return {
      isExpired: false,
      isExpiringSoon: false,
      label: "No deadline set",
      warningText: null,
    };
  }

  // Firestore Timestamps have .toDate(); also handle Date objects or ISO strings safely
  const expiryDate =
    typeof expiryAt.toDate === "function" ? expiryAt.toDate() : new Date(expiryAt);

  if (Number.isNaN(expiryDate.getTime())) {
    return {
      isExpired: false,
      isExpiringSoon: false,
      label: "Invalid deadline",
      warningText: null,
    };
  }

  const now = Date.now();
  const diffMs = expiryDate.getTime() - now;
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMs <= 0) {
    return {
      isExpired: true,
      isExpiringSoon: false,
      label: `Expired at ${expiryDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      warningText: "Safe-consumption deadline has passed — do not claim or distribute.",
    };
  }

  if (diffMinutes <= 60) {
    return {
      isExpired: false,
      isExpiringSoon: true,
      label: `Safe until ${expiryDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      warningText: `Expiring soon (${diffMinutes} min left) — prioritize fast pickup!`,
    };
  }

  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  const remainingText = hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;

  return {
    isExpired: false,
    isExpiringSoon: false,
    label: `Safe until ${expiryDate.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`,
    warningText: `${remainingText} before safe-consumption deadline.`,
  };
}