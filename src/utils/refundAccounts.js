// Account and pay mode of a refund (Day Transaction voucher, reservation refund, check-out refund; web and mobile).
// The account is chosen first; the modes are only the ones it has in Masters > Expenses > Account Names.
const up = (s) => String(s || "").trim().toUpperCase();
const findAccount = (accounts, id) => accounts.find((a) => String(a.id) === String(id));

// no accounts in Masters: CASH / UPI as before. No account chosen yet: only the mode already saved (if any)
export const refundModes = (accounts, accountId, current = "") => {
  if (!accounts.length) return ["CASH", "UPI"];
  const account = findAccount(accounts, accountId);
  if (!account) return current ? [current] : [];
  return String(account.pay_mode || "").split(",").map(up).filter(Boolean);
};

// mode after the account is chosen: the current one when the account has it, else its only mode, else empty
export const refundModeFor = (accounts, accountId, current = "") => {
  const modes = refundModes(accounts, accountId, current);
  if (modes.includes(current)) return current;
  return modes.length === 1 ? modes[0] : "";
};

// new refund: the account the guest's payment went to, else the only account
export const defaultRefundAccount = (accounts, name) =>
  (accounts.find((a) => up(a.account_name) === up(name)) || (accounts.length === 1 ? accounts[0] : null))?.id || "";

// message when something is missing, else ""
export const refundChoiceError = (accounts, accountId, mode) => {
  if (accounts.length && !findAccount(accounts, accountId)) return "Select the Account Name";
  if (!mode) return "Select the Refund Mode";
  return refundModes(accounts, accountId).includes(mode) ? "" : "Select a mode of this account";
};

// Account Name column: a REFUND row shows "RAMESH (UPI)"
export const accountLabel = (row) => (row?.refund_mode ? `${row.account_name || "-"} (${row.refund_mode})` : row?.account_name || "-");
