// Shared status metadata for reservation reports / slips
const STATUS_META = {
  confirmed: { label: "CONFIRMED", title: "RESERVATION CONFIRMED", color: "#16a34a", icon: "✔", emoji: "✅" },
  cancelled: { label: "CANCELLED", title: "RESERVATION CANCELLED", color: "#dc2626", icon: "✖", emoji: "❌" },
  noshow: { label: "NO SHOW", title: "NO SHOW", color: "#ea580c", icon: "!", emoji: "⚠️" },
  refund: { label: "REFUND", title: "RESERVATION REFUNDED", color: "#7c3aed", icon: "₹", emoji: "💸" },
  checkedin: { label: "CHECKED-IN", title: "GUEST CHECKED-IN", color: "#2563eb", icon: "➜", emoji: "🏨" },
  partiallycheckedin: { label: "PARTIALLY CHECKED-IN", title: "PARTIALLY CHECKED-IN", color: "#0891b2", icon: "➜", emoji: "🏨" },
  checkedout: { label: "CHECKED-OUT", title: "GUEST CHECKED-OUT", color: "#475569", icon: "✔", emoji: "🧳" },
  partiallycheckedout: { label: "PARTIALLY CHECKED-OUT", title: "PARTIALLY CHECKED-OUT", color: "#64748b", icon: "✔", emoji: "🧳" },
  deleted: { label: "DELETED", title: "RESERVATION DELETED", color: "#6b7280", icon: "✖", emoji: "🗑️" },
};

export const statusKey = (status) => (status || "").toLowerCase().replace(/[^a-z]/g, "");

export const getStatusMeta = (status) => {
  const meta = STATUS_META[statusKey(status)];
  if (meta) return meta;
  const label = (status || "UNKNOWN").toUpperCase();
  return { label, title: `RESERVATION ${label}`, color: "#6b7280", icon: "•", emoji: "📋" };
};

export const isDeletedReservation = (row) => statusKey(row?.status) === "deleted";

// Whole booking's amounts: the API's booking_* values include the checked-in / checked-out rooms, while the
// reservation's own total / advance / balance become 0 after check-in.
export const bookingAmounts = (row) => {
  const num = (v) => parseFloat(v || 0) || 0;
  if (row.booking_gross !== undefined && row.booking_gross !== null) {
    return { total: num(row.booking_gross), advance: num(row.booking_paid), credit: num(row.booking_credit), balance: num(row.booking_balance) };
  }
  const total = num(row.total_gross_amt || row.gross_amount);
  const advance = num(row.advance_amt || row.advance);
  const saved = row.balance_amt !== undefined && row.balance_amt !== null && row.balance_amt !== "";
  return { total, advance, credit: 0, balance: saved ? num(row.balance_amt) : total - advance };
};
