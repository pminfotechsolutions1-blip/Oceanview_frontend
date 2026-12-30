import React, { useEffect, useMemo, useState } from "react";
import { Box, Typography, CircularProgress, Collapse, Dialog, Button } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { colorBtn } from "./mobileButton";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// ---- row edit (same rules as the web report's Edit Record) ----
// report row id -> key the shift-record update API understands
const toShiftUniqueKey = (row) => {
  const id = String(row.id || "");
  const d = up(row.entry_details || row.entrey_details);
  let m;
  if ((m = id.match(/^TX-(\d+)$/))) return `DAY_TX_${m[1]}`;
  if ((m = id.match(/^CI-UPD-(\d+)$/))) return `CHK_IN_UPD_${m[1]}`;
  if ((m = id.match(/^CI-(\d+)$/))) return `CHK_IN_${m[1]}`;
  if ((m = id.match(/^CO-(\d+)$/))) return `CHK_OUT_${m[1]}`;
  if ((m = id.match(/^GAS-(\d+)$/))) return `DAY_TX_SRV-${m[1]}`;
  if ((m = id.match(/^RS-(\d+)$/))) return `ROOM_SHIFT_${m[1]}`;
  if ((m = id.match(/^MNT-(\d+)/))) return `MNT-${m[1]}`;
  if ((m = id.match(/^RES-(\d+)$/))) return d.includes("NO SHOW") ? `RES_NOSHOW_${m[1]}` : `RES_${m[1]}`;
  return "";
};
// audit entries anyone may delete: Check In Remove, Reservation (Edit), Tariff (change), Price Approval, Reservation (Delete)
const isDeletableAudit = (row) => {
  const id = String(row.id || "");
  const d = up(row.entry_details || row.entrey_details).replace(/\s+/g, " ");
  if (/^RES-\d+$/.test(id)) return d.includes("RESERVATION (DELETE)");
  if (!/^TX-\d+$/.test(id)) return false;
  return d.includes("REMOVE") || d.includes("RESERVATION (EDIT)") || d.includes("RESERVATION EDIT") || d.includes("PRICE APPROVAL")
    || d.replace(/\s/g, "").includes("TARIFF(CHANGE)");
};
const isSuperAdmin = () => {
  let role = localStorage.getItem("role") || "";
  try { role = JSON.parse(localStorage.getItem("user") || "{}")?.role || role; } catch (_) { /* keep stored role */ }
  return String(role).toLowerCase() === "superadmin";
};
// Super Admin: delete the real record behind any row (the warning names it)
const getFullDeleteTarget = (row) => {
  const id = String(row.id || "");
  const amt = parseFloat(row.payment || row.payment_amt || row.advance_amt || row.advance || 0) || 0;
  let m;
  if ((m = id.match(/^TX-(\d+)$/))) return { key: `DAY_TX_${m[1]}`, warning: `This permanently deletes the payment / transaction entry${amt ? ` (Rs. ${amt.toFixed(2)})` : ""}.\nThe guest's advance and balance amounts are NOT changed.` };
  if ((m = id.match(/^CI-UPD-(\d+)$/))) return { key: `CHK_IN_UPD_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record (guest details, stay, amounts, credit), not just this edit entry." };
  if ((m = id.match(/^CI-(\d+)$/))) return { key: `CHK_IN_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record (guest details, stay, amounts, credit)." };
  if ((m = id.match(/^CO-(\d+)$/))) return { key: `CHK_OUT_${m[1]}`, warning: "This permanently deletes the guest's whole CHECK-IN record of this check-out (guest details, stay, amounts, credit)." };
  if ((m = id.match(/^GAS-(\d+)$/))) return { key: `SRV-${m[1]}`, warning: "This permanently deletes the additional service entry." };
  if ((m = id.match(/^RS-(\d+)$/))) return { key: `ROOM_SHIFT_${m[1]}`, warning: "This permanently deletes the room shift record." };
  if ((m = id.match(/^MNT-(\d+)/))) return { key: `MNT-${m[1]}`, warning: "This permanently deletes the maintenance record." };
  if ((m = id.match(/^RES-(\d+)$/))) return { reservationId: m[1], warning: "This deletes the reservation and frees its booked rooms." };
  return null;
};

// Mobile "User Date Wise Entry Report" (Mobile App menu, phones only).
// Same data and filters as the web report: api/reports/user-report (+ /search)
//   user | status filter | date or this month | booking id / phone search | pay mode
// Read only: editing a row's user / time stays on the web report.

const STATUS_OPTIONS = [
  ["", "ALL STATUS"], ["available", "AVAILABLE"], ["notready", "NOT READY"], ["checkin", "CHECK IN"],
  ["checkout", "CHECK OUT"], ["advance", "ADVANCE"], ["balance", "BALANCE"], ["beverages", "BEVERAGES"],
];
const PAY_OPTIONS = [["", "ALL PAY MODE"], ["cash", "CASH"], ["upi", "UPI"], ["card", "CARD"], ["bank", "BANK"], ["cheque", "CHEQUE"], ["credit", "CREDIT"]];
const PAY_WORDS = { cash: ["CASH"], upi: ["UPI", "GPAY", "PHONEPE", "PAYTM"], card: ["CARD"], bank: ["BANK", "NEFT", "RTGS", "IMPS"], cheque: ["CHEQUE", "CHQ"] };

const up = (v) => String(v || "").toUpperCase().trim();
const num = (v) => parseFloat(v || 0) || 0;
const money = (v) => num(v).toFixed(2);
const details = (r) => up(r.entry_details || r.entrey_details || r.status);
const isSettlement = (r) => details(r).includes("(SETTLEMENT)");

// ---- the same row rules as the web report ----
const matchesPayMode = (r, mode) => {
  if (isSettlement(r)) return false;
  const pm = up(r.pay_mode || r.payment_mode);
  const hasAmt = num(r.payment || r.payment_amt) > 0 || num(r.advance_amt || r.advance) > 0;
  return num(r[mode]) > 0 || (hasAmt && (PAY_WORDS[mode] || []).some((w) => pm.includes(w)));
};
const isAvailable = (r) => {
  const s = details(r).toLowerCase(); const g = String(r.guest_name || "").toLowerCase(); const all = `${s} ${g}`;
  if (all.includes("not ready") || all.includes("notready") || all.includes("dirty")) return false;
  return s.includes("available") || s.includes("room ready") || s.includes("vacant") || g.includes("available") || g.includes("room ready");
};
const isNotReady = (r) => {
  const all = `${details(r)} ${up(r.guest_name)}`.toLowerCase();
  return ["not ready", "notready", "dirty", "cleaning", "unclean"].some((w) => all.includes(w));
};
const isCheckIn = (r) => {
  const s = details(r).toLowerCase(); const all = `${s} ${String(r.guest_name || "").toLowerCase()}`;
  if (all.includes("check out") || all.includes("checkout")) return false;
  if (s.includes("credit") || s.includes("update") || s.includes("continue")) return false;
  return ["check in", "checkin", "occupied", "checked in", "checked-in"].some((w) => s.includes(w));
};
const isCheckOut = (r) => {
  if (String(r.id || "").startsWith("GAS-")) return false;
  const all = `${details(r)} ${up(r.guest_name)}`.toLowerCase();
  return ["check out", "checkout", "checked out", "checked-out"].some((w) => all.includes(w));
};
const isPlainCheckInRow = (r) => {
  const d = details(r); const p = up(r.payment_type || r.adv_type);
  return (["CHECK IN", "CHECK-IN", "CHECKIN"].includes(d) || /^CHECK[ -]?IN \(/.test(d)) && !d.includes("ADVANCE") && !p.includes("ADVANCE");
};
const rowAdvance = (r) => (isPlainCheckInRow(r) || isSettlement(r)) ? 0 : num(r.advance_amt || r.advance || r.total_adv);
const rowBalance = (r) => {
  const d = details(r);
  if (d.includes("RESERVATION") || (isPlainCheckInRow(r) && d.includes("CREDIT"))) return 0;
  if (isPlainCheckInRow(r)) {
    return (r.balance !== undefined && r.balance !== null && r.balance !== "")
      ? num(r.balance) : Math.max(0, num(r.gross_amt || r.gross_amount) - num(r.payment || r.payment_amt));
  }
  if (r.balance !== undefined && r.balance !== null) return num(r.balance);
  if (r.balance_amt !== undefined && r.balance_amt !== null) return num(r.balance_amt);
  return num(r.gross_amt || r.gross_amount) - num(r.advance_amt || r.advance || r.total_adv) - num(r.credit);
};
const statusColor = (r) => {
  const d = details(r);
  if (d === "CHECK IN") return "#ff5c5c";
  if (d.includes("CONTINUE")) return "#4fb3ff";
  if (d === "CHECK OUT") return "#3ddc5a";
  return "#ffffff";
};
const rowTime = (r) => {
  const raw = r.action_time || r.created_at || r.transaction_time;
  if (raw && dayjs(raw).isValid()) return dayjs(raw).format("DD-MM-YY hh:mm A");
  return r.entry_date_time || r.entrey_date_time || "";
};

const COLS = [
  ["Room", (r) => (details(r).includes("RESERVATION") ? "--" : (r.room_no || r.room_number || "--"))],
  ["Guest Name", (r) => (String(r.id || "").startsWith("MNT-") ? "MAINTENANCE" : (r.guest_name || "")), "left"],
  ["Status", (r) => r.entry_details || r.entrey_details || r.status || "", "left"],
  ["Gross", (r) => money(r.gross_amt || r.gross_amount), "right"],
  ["Payment", (r) => money(r.payment || r.payment_amt), "right"],
  ["Advance", (r) => money(rowAdvance(r)), "right"],
  ["Pay Mode", (r) => (isSettlement(r) ? "" : (r.pay_mode || r.payment_mode || ""))],
  ["Balance", (r) => money(rowBalance(r)), "right"],
  ["Credit", (r) => money(r.credit), "right"],
  ["Refund", (r) => money(r.refund), "right"],
  ["Company", (r) => r.company_name || "", "left"],
  ["Booking ID", (r) => r.booking_id || "", "left"],
  ["Room Shift", (r) => r.room_shift || r.room_shhft || "--"],
  ["Nights", (r) => r.no_of_nights || r.nights || ""],
  ["User", (r) => r.user_name || ""],
  ["Date / Time", (r) => rowTime(r)],
];

export default function MobileUserDateWiseReport() {
  const today = dayjs().format("YYYY-MM-DD");
  const user = "ALL"; // every user (no user filter on the phone)
  const [status, setStatus] = useState("");
  const [payMode, setPayMode] = useState("");
  const [period, setPeriod] = useState("today"); // today | yesterday | month | date (a picked date)
  const [date, setDate] = useState(today);
  const choosePeriod = (p) => {
    setPeriod(p);
    if (p === "today" || p === "month") setDate(today);
    if (p === "yesterday") setDate(dayjs().subtract(1, "day").format("YYYY-MM-DD"));
  };
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [showTotals, setShowTotals] = useState(false); // totals panel opens / closes on tap
  const [users, setUsers] = useState([]); // for the edit form's User Name list
  const [reload, setReload] = useState(0);
  const [edit, setEdit] = useState(null); // { unique_key, user_name, transaction_time, can_delete, full_delete, label }
  const [busy, setBusy] = useState(false);

  // tap a row to select it, tap it again to edit (as double click on the web)
  const tapRow = (idx, row) => {
    if (selected !== idx) { setSelected(idx); return; }
    const uniqueKey = toShiftUniqueKey(row);
    const fullDelete = isSuperAdmin() ? getFullDeleteTarget(row) : null;
    if (!uniqueKey && !fullDelete) { toast.info("This record cannot be edited here."); return; }
    const raw = row.action_time || "";
    const t = raw && dayjs(raw).isValid() ? dayjs(raw) : dayjs(row.entry_date_time, "DD-MM-YYYY hh:mm A");
    const audit = isDeletableAudit(row);
    setEdit({
      unique_key: uniqueKey,
      user_name: up(row.user_name),
      transaction_time: (t && t.isValid() ? t : dayjs()).format("YYYY-MM-DDTHH:mm:ss"),
      can_delete: audit || !!fullDelete,
      full_delete: audit ? null : fullDelete,
      label: `${row.room_no || ""} ${row.entry_details || ""}`.trim(),
    });
  };

  const saveEdit = async () => {
    if (!edit?.unique_key) return;
    setBusy(true);
    try {
      const res = await api.post("api/shifts/records/update", {
        unique_key: edit.unique_key,
        user_name: edit.user_name,
        transaction_time: dayjs(edit.transaction_time).format("YYYY-MM-DD HH:mm:ss"),
      });
      toast.success(res?.data?.message || "Record updated successfully!");
      setEdit(null);
      setReload((n) => n + 1);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update record");
    } finally {
      setBusy(false);
    }
  };

  const deleteEdit = async () => {
    if (!edit?.can_delete) return;
    const full = edit.full_delete;
    if (!full && !edit.unique_key) return;
    const question = full
      ? `WARNING - SUPER ADMIN DELETE\n\n${edit.label}\n\n${full.warning}\nThis cannot be undone. Delete?`
      : `Delete this record?\n${edit.label}`;
    if (!await appConfirm(question)) return;
    setBusy(true);
    try {
      const res = full?.reservationId
        ? await api.delete(`api/reservations/${full.reservationId}`)
        : await api.post("api/shifts/records/delete", { unique_key: full ? full.key : edit.unique_key });
      toast.success(res?.data?.message || "Record deleted successfully!");
      setEdit(null);
      setReload((n) => n + 1);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete record");
    } finally {
      setBusy(false);
    }
  };

  // edit form time as parts: date, hh, mm, ss, AM/PM (saved as "YYYY-MM-DDTHH:mm:ss")
  const tx = dayjs(edit?.transaction_time);
  const parts = tx.isValid()
    ? { date: tx.format("YYYY-MM-DD"), hh: tx.format("hh"), mm: tx.format("mm"), ss: tx.format("ss"), ampm: tx.format("A") }
    : { date: today, hh: "12", mm: "00", ss: "00", ampm: "AM" };
  const setPart = (patch) => {
    const p = { ...parts, ...patch };
    if (!p.date) return;
    const h24 = (parseInt(p.hh, 10) % 12) + (p.ampm === "PM" ? 12 : 0);
    setEdit((e) => ({ ...e, transaction_time: `${p.date}T${String(h24).padStart(2, "0")}:${p.mm}:${p.ss}` }));
  };

  const range = period === "month"
    ? { from: dayjs(date).startOf("month").format("YYYY-MM-DD"), to: dayjs(date).add(1, "month").startOf("month").format("YYYY-MM-DD") }
    : { from: date, to: date };

  useEffect(() => {
    let alive = true;
    const q = search.trim();
    const run = async () => {
      setLoading(true);
      try {
        let res;
        if (q) {
          res = await api.get(`api/reports/user-report/search?search=${encodeURIComponent(q)}&from_date=${range.from}&to_date=${range.to}`);
        } else {
          let qs = `?from_date=${range.from}&to_date=${range.to}`;
          if (user !== "ALL") qs += `&selected_user=${encodeURIComponent(user)}&user_name=${encodeURIComponent(user)}`;
          if (status) qs += `&status=${encodeURIComponent(status)}`;
          if (payMode) qs += `&pay_mode=${encodeURIComponent(payMode)}`;
          res = await api.get(`api/reports/user-report${qs}`);
        }
        if (!alive) return;
        const d = res?.data || res || {};
        setRows(Array.isArray(d.data) ? d.data : []);
        setSummary(d.summary || {});
        if (Array.isArray(d.users_list) && d.users_list.length > 0) setUsers(d.users_list.filter((u) => u && u !== "ALL"));
        setSelected(null);
      } catch (e) {
        if (alive) { setRows([]); setSummary({}); }
      } finally {
        if (alive) setLoading(false);
      }
    };
    // typing a search waits a moment; filters load at once
    const t = setTimeout(run, q ? 450 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [user, status, payMode, period, date, search, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // same client-side filters as the web report
  // 1-4 digits = a room number: only that room's rows (the server also matches them inside booking ids)
  const roomSearch = /^\d{1,4}$/.test(search.trim()) ? search.trim() : null;
  const shown = useMemo(() => rows.filter((r) => {
    if (roomSearch && String(r.room_no || r.room_number || "").trim() !== roomSearch) return false;
    if (user !== "ALL" && up(r.user_name) !== up(user)) return false;
    if (payMode && !matchesPayMode(r, payMode)) return false;
    if (status === "available") return isAvailable(r);
    if (status === "notready") return isNotReady(r);
    if (status === "checkin") return isCheckIn(r);
    if (status === "checkout") return isCheckOut(r);
    if (status === "advance") return rowAdvance(r) > 0;
    if (status === "beverages") return String(r.id || "").startsWith("STK-");
    return true;
  }), [rows, user, payMode, status, roomSearch]);

  // summary tiles: backend totals, or the shown rows when a filter is on (as on the web)
  const totals = useMemo(() => {
    const pick = (a, b) => num(summary[a] ?? summary[b]);
    let t = {
      balance: pick("total_balance", "balance"), cash: pick("total_cash", "cash"), upi: pick("total_upi", "upi"),
      card: pick("total_card", "card"), bank: pick("total_bank", "bank"), cheque: pick("total_cheque", "cheque"),
      credit: pick("total_credit", "credit"), refund: pick("total_refund", "refund"),
    };
    if (status || payMode || user !== "ALL" || roomSearch) {
      t = { balance: 0, cash: 0, upi: 0, card: 0, bank: 0, cheque: 0, credit: 0, refund: 0 };
      shown.forEach((r) => {
        if (!details(r).includes("RESERVATION")) { const b = rowBalance(r); if (b > 0) t.balance += b; }
        ["cash", "upi", "card", "bank", "cheque", "credit", "refund"].forEach((k) => { t[k] += num(r[k]); });
      });
    }
    return t;
  }, [summary, shown, status, payMode, user, roomSearch]);

  // ---------- styles ----------
  const field = {
    height: '40px', border: '1.5px solid #4a9fd8', borderRadius: '6px', padding: '0 8px',
    background: '#0b2230', color: '#ffffff', fontSize: '14px', fontWeight: 'bold', colorScheme: 'dark',
    boxSizing: 'border-box', minWidth: 0, width: '100%', fontFamily: 'inherit', outline: 'none',
  };
  const card = { border: '1.5px solid #1d5680', borderRadius: '6px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)' };
  const th = { px: '8px', py: '8px', fontSize: '12px', fontWeight: 'bold', color: '#7cc3ff', whiteSpace: 'nowrap', borderBottom: '1px solid #1d5680', bgcolor: '#0a1c2a', position: 'sticky', top: 0, zIndex: 1 };
  const td = { px: '8px', py: '8px', fontSize: '12px', color: '#ffffff', whiteSpace: 'nowrap', borderBottom: '1px solid rgba(124,195,255,0.15)' };
  const lbl = { fontSize: '12px', color: '#8faac8', mb: '4px' };
  const TILES = [
    ["BALANCE", totals.balance, '#ff5c5c'], ["CASH", totals.cash], ["UPI", totals.upi], ["CARD", totals.card],
    ["BANK", totals.bank], ["CHEQUE", totals.cheque], ["CREDIT", totals.credit], ["REFUND", totals.refund, '#ff5c5c'],
    ["BEVERAGES", summary.total_beverages, '#3ddcc0'],
  ];

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1.5, boxSizing: 'border-box' }}>
      <style>{`
        .udw-date::-webkit-calendar-picker-indicator {
          width: 22px; height: 22px; padding: 0; margin: 0; cursor: pointer; opacity: 1; filter: none;
          background: no-repeat center / 22px 22px url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%237cc3ff' d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 16h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'/></svg>");
        }
        .udw-sel option { background: #0b2230; color: #ffffff; }
      `}</style>

      {/* filters */}
      <Box sx={{ ...card, p: 1.25, mb: 1.25, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <select className="udw-sel" value={period} onChange={(e) => choosePeriod(e.target.value)} style={field}>
          <option value="today">TODAY</option>
          <option value="yesterday">YESTERDAY</option>
          <option value="month">THIS MONTH</option>
          {period === "date" && <option value="date">{dayjs(date).format("DD-MM-YYYY")}</option>}
        </select>
        <select className="udw-sel" value={status} onChange={(e) => setStatus(e.target.value)} style={field}>
          {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {/* picking a date shows that day (the period box then shows the date) */}
        <input className="udw-date" type="date" value={date} max={today}
          onChange={(e) => { if (e.target.value) { setDate(e.target.value); setPeriod("date"); } }} style={field} />
        <select className="udw-sel" value={payMode} onChange={(e) => setPayMode(e.target.value)} style={field}>
          {PAY_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input placeholder="BOOKING ID / ROOM NO" value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ ...field, gridColumn: '1 / -1' }} />
      </Box>

      {/* totals: a bar that opens into the 9 tiles */}
      <Box sx={{ ...card, mb: 1.25 }}>
        <Box onClick={() => setShowTotals((s) => !s)}
          sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.5, py: '10px', cursor: 'pointer',
            background: 'linear-gradient(180deg, #123f5e 0%, #0d2a3d 100%)', userSelect: 'none',
            WebkitTapHighlightColor: 'transparent', '&:active': { filter: 'brightness(1.15)' },
          }}>
          <Typography sx={{ fontSize: '14px', fontWeight: 'bold', color: '#e8f4ff', letterSpacing: '1px' }}>TOTALS</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* closed: show the balance so the key number is still in view */}
            <Typography sx={{
              fontSize: '13px', fontWeight: 'bold', color: '#ff5c5c', fontVariantNumeric: 'tabular-nums',
              opacity: showTotals ? 0 : 1, transition: 'opacity 0.25s ease',
            }}>
              BAL {money(totals.balance)}
            </Typography>
            <Box component="svg" viewBox="0 0 24 24" sx={{
              width: 22, height: 22, fill: '#7cc3ff',
              transform: showTotals ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
            }}>
              <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
            </Box>
          </Box>
        </Box>
        <Collapse in={showTotals} timeout={350} easing={{ enter: 'cubic-bezier(0.4, 0, 0.2, 1)', exit: 'cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderTop: '1px solid #1d5680' }}>
        {TILES.map(([l, v, c], i) => (
          <Box key={l} sx={{
            textAlign: 'center', py: '7px', px: '4px',
            borderRight: (i % 3) < 2 ? '1px solid rgba(124,195,255,0.15)' : 'none',
            borderBottom: i < 6 ? '1px solid rgba(124,195,255,0.15)' : 'none',
          }}>
            <Typography sx={{ fontSize: '10.5px', fontWeight: 'bold', color: c || '#8faac8', letterSpacing: '0.5px' }}>{l}</Typography>
            <Typography sx={{ fontSize: '14px', fontWeight: 'bold', color: c || '#ffffff', fontVariantNumeric: 'tabular-nums' }}>{money(v)}</Typography>
          </Box>
        ))}
        </Box>
        </Collapse>
      </Box>

      {/* rows */}
      <Box sx={card}>
        <Box sx={{ overflow: 'auto', maxHeight: showTotals ? 'calc(100vh - 470px)' : 'calc(100vh - 330px)', transition: 'max-height 0.35s ease', minHeight: '180px', WebkitOverflowScrolling: 'touch' }}>
          <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: '100%' }}>
            <thead>
              <tr>{COLS.map(([h]) => <Box component="th" key={h} sx={th}>{h}</Box>)}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 4, textAlign: 'left', pl: '40vw' }}><CircularProgress size={22} sx={{ color: '#7cc3ff' }} /></Box></tr>
              ) : shown.length === 0 ? (
                <tr><Box component="td" colSpan={COLS.length} sx={{ ...td, py: 3, color: '#8faac8', textAlign: 'left', pl: '30vw' }}>No records</Box></tr>
              ) : shown.map((r, idx) => (
                <Box component="tr" key={`${r.id}-${idx}`} onClick={() => tapRow(idx, r)}
                  sx={{ cursor: 'pointer', '& td': selected === idx ? { bgcolor: '#1a73e8', fontWeight: 'bold' } : {} }}>
                  {COLS.map(([h, get, align]) => (
                    <Box component="td" key={h} sx={{
                      ...td, textAlign: align || 'center',
                      ...(h === 'Status' && selected !== idx ? { color: statusColor(r) } : {}),
                      ...(h === 'Guest Name' && String(r.id || "").startsWith("MNT-") && selected !== idx ? { color: '#ff5c5c', fontWeight: 'bold' } : {}),
                      ...(h === 'Balance' && rowBalance(r) > 0 && selected !== idx ? { color: '#ffba00' } : {}),
                    }}>
                      {get(r)}
                    </Box>
                  ))}
                </Box>
              ))}
            </tbody>
          </Box>
        </Box>
      </Box>

      {/* Edit Record (same as the web report): user name + transaction date / time */}
      <style>{`
        .MuiDialog-paper.udw-dlg { border: 1.5px solid #1d5680 !important; border-radius: 6px !important; box-shadow: 0 0 10px rgba(29,86,128,0.55) !important; }
        /* index.css inverts every dialog's calendar icon (light blue turned orange): white icon, no invert */
        .MuiDialog-paper.udw-dlg input.udw-date::-webkit-calendar-picker-indicator {
          filter: none !important;
          background: no-repeat center / 22px 22px url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%23ffffff' d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 16h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'/></svg>");
        }
      `}</style>
      <Dialog open={!!edit} onClose={() => !busy && setEdit(null)}
        PaperProps={{ className: 'udw-dlg', sx: { bgcolor: '#0e1729', color: '#e0e6f0', width: '94vw', maxWidth: '440px', m: 1, backgroundImage: 'none' } }}>
        <Box sx={{ px: 1.5, pt: 1.5, pb: 0.5 }}>
          <Typography sx={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff' }}>Edit Record</Typography>
          <Typography sx={{ fontSize: '12px', color: '#8faac8', mt: '2px' }}>{edit?.label}</Typography>
        </Box>
        <Box sx={{ p: 1.5, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
          <Box>
            <Typography sx={lbl}>User Name</Typography>
            <select className="udw-sel" value={edit?.user_name || ''} onChange={(e) => setEdit((x) => ({ ...x, user_name: e.target.value }))} style={field}>
              {[...new Set([...(edit?.user_name ? [edit.user_name] : []), ...users.map((u) => up(u))])].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Box>
          <Box>
            <Typography sx={lbl}>Transaction Date</Typography>
            <input className="udw-date" type="date" value={parts.date} onChange={(e) => setPart({ date: e.target.value })} style={field} />
          </Box>
          <Box sx={{ gridColumn: '1 / -1' }}>
            <Typography sx={lbl}>Time</Typography>
            <Box sx={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              {[
                ['hh', Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))],
                ['mm', Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))],
                ['ss', Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))],
                ['ampm', ['AM', 'PM']],
              ].map(([k, opts], i) => (
                <React.Fragment key={k}>
                  {i > 0 && i < 3 && <Typography sx={{ color: '#ffffff', fontWeight: 'bold' }}>:</Typography>}
                  <select className="udw-sel" value={parts[k]} onChange={(e) => setPart({ [k]: e.target.value })}
                    style={{ ...field, flex: 1, textAlign: 'center', padding: '0 4px' }}>
                    {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </React.Fragment>
              ))}
            </Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, p: 1.5, pt: 0.5 }}>
          {edit?.can_delete && <Button sx={colorBtn('#0eceff')} disabled={busy} onClick={deleteEdit}>Delete</Button>}
          <Button sx={colorBtn('#ff0000')} disabled={busy} onClick={() => setEdit(null)}>Close</Button>
          {edit?.unique_key && <Button sx={colorBtn('#00be0d')} disabled={busy} onClick={saveEdit}>{busy ? 'Wait...' : 'Update'}</Button>}
        </Box>
      </Dialog>
    </Box>
  );
}
