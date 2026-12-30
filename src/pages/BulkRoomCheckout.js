import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Button,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, Checkbox, MenuItem, Select
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import API from "../API/API";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

// Bulk Room Payments Status & Check Outs: all rooms of one booking id. Advance / Credit / Check Out for one room
// or for the selected rooms together. Each room goes through the normal per-room endpoint (one call per room), so
// every report shows one row per room, exactly as if the rooms were done one by one.

const head = {
  bgcolor: "#0b1120 !important", color: "#00d7d7", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 1,
};
const cell = { color: "#fff", fontSize: "12px", border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.6, px: 1 };
const money = (v) => (parseFloat(v || 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const smallBtn = (bg, hover) => ({ minWidth: 0, px: 1.5, py: 0, height: 26, fontSize: "11px", fontWeight: "bold", color: "#000", bgcolor: bg, "&:hover": { bgcolor: hover }, "&.Mui-disabled": { bgcolor: "#3a4a6b", color: "#8faac8" } });
const FALLBACK_MODES = ["CASH", "UPI", "CARD"];

// amount boxes: grey, normal-case hint text (index.css forces dialog input text white / bold / uppercase)
const amountInputSx = {
  height: 36, bgcolor: "#070E1A", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", px: 1.2,
  fontWeight: "bold", fontSize: "15px", outline: "none",
  "&::placeholder": {
    color: "#6b7a99 !important", WebkitTextFillColor: "#6b7a99 !important", opacity: 1,
    fontWeight: "normal !important", textTransform: "none !important", fontSize: "13px",
  },
};

// one total split equally across n rooms, in paise; the last room takes the rounding remainder (3000/3 = 1000 each)
const splitEqually = (total, n) => {
  const paise = Math.round((parseFloat(total) || 0) * 100);
  if (n <= 0 || paise <= 0) return Array(Math.max(n, 0)).fill(0);
  const share = Math.floor(paise / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? paise - share * (n - 1) : share) / 100);
};

// one total over several rooms, room by room (in the listed order) up to each room's balance:
// 2800 over balances 900 / 1000 / 1000 -> 900, 1000, 900 (603 keeps 100 to pay).
// No balances at all -> split equally. More than all balances -> balances filled, the extra split equally.
const allocateByBalance = (total, balances) => {
  const n = balances.length;
  let left = Math.round((parseFloat(total) || 0) * 100);
  const bal = balances.map((b) => Math.max(0, Math.round((parseFloat(b) || 0) * 100)));
  const sumBal = bal.reduce((s, b) => s + b, 0);
  if (n === 0 || left <= 0) return { amounts: Array(n).fill(0), extra: 0 };
  if (sumBal === 0) return { amounts: splitEqually(left / 100, n), extra: 0 };
  const paid = bal.map((b) => {
    const take = Math.min(b, left);
    left -= take;
    return take;
  });
  const extra = left; // more than all balances together
  const extraShares = extra > 0 ? splitEqually(extra / 100, n).map((x) => Math.round(x * 100)) : Array(n).fill(0);
  return { amounts: paid.map((p, i) => (p + extraShares[i]) / 100), extra: extra / 100 };
};

// One room's new gross (whole stay, tax included) as the check-in update saves it: the tax is taken out at the room's
// own tax %, and the per-night charge is sent unrounded so charges + tax = gross to the paisa.
const grossPayload = (r, gross) => {
  const base = (r.gross || 0) - (r.total_tax || 0);
  const pct = r.gross > 0 && base > 0 ? Math.round(((r.total_tax || 0) / base) * 1000) / 10 : 5;
  const charges = Math.round((gross * 10000) / (100 + pct)) / 100;
  return { total_gross: gross, total_tax: Math.round((gross - charges) * 100) / 100, room_charges: charges / Math.max(1, r.nights || 1) };
};
const WALKIN = ["WALKIN", "OTAWALKIN", "HOUSEGUEST"];

// Company credit form: the Check-In Update page's fields (3 columns like that page)
// [key, label, type, optionsKey]; check_ins stores "Booking Type" in room_type and "Room Type" in booking_type
const CREDIT_FORM_COLUMNS = [
  [
    ["booking_guest_name", "Booking Guest Name", "text"],
    ["booking_phone_no", "Booking Guest Phone No", "text"],
    ["check_in_guest_name", "Check In Guest Name", "text"],
    ["guest_phone_no", "Check In Guest Ph No", "text"],
  ],
  [
    ["company_name", "Company Name", "select", "companies"],
    ["booking_id", "Booking ID", "text"],
    ["room_type", "Booking Type", "select", "roomTypes"],
    ["booking_type", "Room Type", "select", "bookingTypes"],
    ["ep_cp_plan", "Food Plan", "select", "foodPlans"],
    ["breakfast_shifted_to_today", "Shifted to Today", "yesno"],
    ["citizenship", "Citizen Ship", "select", "citizenships"],
    ["country_name", "Country Name", "select", "countries"],
    ["check_in_date", "Check In Date", "date"],
    ["check_in_time", "Check In Time", "time"],
    ["check_out_date", "Check Out Date", "date"],
    ["check_out_time", "Check Out Time", "time"],
  ],
  [
    ["cust_gst_company", "Guest GST Company Name", "text"],
    ["customer_gst_no", "Guest GST Company No", "text"],
    ["credit_company", "Credit Company *", "credit"],
    ["reference", "Reference Name", "text"],
    ["remarks", "Remark", "text"],
  ],
];
const ALWAYS_SENT = ["credit_company", "cust_gst_company", "customer_gst_no"];
const uniqUpper = (list) => [...new Set((list || []).map((x) => String(x || "").toUpperCase()).filter(Boolean))];

export default function BulkRoomCheckout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [search, setSearch] = useState(new URLSearchParams(location.search).get("booking_id") || "");
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState("");
  const [selected, setSelected] = useState([]); // check_in_ids
  const [busy, setBusy] = useState(false);
  const [advanceDlg, setAdvanceDlg] = useState(null); // { rooms: [{...row, amount}], mode }
  const [checkoutDlg, setCheckoutDlg] = useState(null); // { rooms, mode }
  // pay modes set up for the booking's company (Masters), same list as the Room Advance page
  const [payModes, setPayModes] = useState(FALLBACK_MODES);

  const [grossDlg, setGrossDlg] = useState(null); // { rooms, amount }
  // the room rate may be changed by Admin / Super Admin only (it is locked for User on the Check-In Update page)
  const canEditGross = (localStorage.getItem("role") || "").toLowerCase() !== "user";

  // company credit dialog (WALKIN / TREEBO-WALKIN / HOUSE GUEST): { rooms, credit_company, cust_gst_company, customer_gst_no }
  const [creditDlg, setCreditDlg] = useState(null);
  const [creditCompanies, setCreditCompanies] = useState([]);
  const [newCreditCompany, setNewCreditCompany] = useState(null); // text while adding a new one
  const [creditOptions, setCreditOptions] = useState({});

  const loadCreditOptions = useCallback(async () => {
    const get = async (url) => {
      try { const r = await api.get(url, null, true); return r?.data?.data || r?.data || []; } catch (e) { return []; }
    };
    const [comps, rooms, bookings, food, citizens, countries] = await Promise.all([
      get("api/company-masters"), get("api/room-types"), get("api/booking-types"),
      get("api/food-plans"), get("api/citizenships"), get("api/countries"),
    ]);
    setCreditOptions({
      companies: uniqUpper(["WALKIN", ...comps.map((c) => c.company_name || c.name)]),
      roomTypes: uniqUpper(rooms.map((r) => r.room_type || r.name || r)),
      bookingTypes: uniqUpper(bookings.map((b) => b.booking_type || b.name || b)),
      foodPlans: uniqUpper(food.map((f) => f.food_plan || f.name || f)),
      citizenships: uniqUpper(citizens.map((c) => c.citizenship || c.name || c)),
      countries: uniqUpper(countries.map((c) => c.name || c.country_name || c)),
    });
  }, []);

  const loadPayModes = useCallback(async (companyName) => {
    try {
      const res = await api.get(companyName ? `api/payment-modes?company_name=${encodeURIComponent(companyName)}` : "api/payment-modes", null, true);
      const list = (res?.data?.data || res?.data || [])
        .map((m) => String(m.mode_name || m.name || m.option_name || (typeof m === "string" ? m : "")).toUpperCase())
        .filter((m) => m && m !== "CREDIT");
      const unique = [...new Set(list)];
      setPayModes(unique.length ? unique : FALLBACK_MODES);
      return unique.length ? unique : FALLBACK_MODES;
    } catch (e) {
      setPayModes(FALLBACK_MODES);
      return FALLBACK_MODES;
    }
  }, []);

  const load = useCallback(async (bookingId) => {
    const q = (bookingId || "").trim();
    if (!q) return;
    setLoading(true);
    try {
      const res = await api.get(`api/bulk-rooms?booking_id=${encodeURIComponent(q)}`);
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setRows(list);
      setTotals(res?.data?.totals || {});
      setSearched(q);
      setSelected((prev) => prev.filter((id) => list.some((r) => r.check_in_id === id)));
    } catch (e) {
      toast.error("Failed to load rooms");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (search) load(search);
    // load the booking from the address once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRows = useMemo(() => rows.filter((r) => selected.includes(r.check_in_id)), [rows, selected]);
  const toggle = (id) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // a row button on a ticked row works on ALL ticked rooms; on an unticked row only on that room
  const targetsFor = (r) => (selected.includes(r.check_in_id) ? selectedRows : [r]);
  const allSelected = rows.length > 0 && selected.length === rows.length;

  // ---------- ADVANCE ----------
  const openAdvance = async (list) => {
    const rooms = list.filter((r) => !r.is_credit);
    if (rooms.length === 0) {
      toast.info("Selected rooms are on Credit: no advance needed.");
      return;
    }
    const modes = await loadPayModes(rooms[0].company_name);
    // one room: its own amount box; several rooms: ONE total amount, split equally between the rooms
    const totalBalance = rooms.reduce((s, r) => s + (r.balance || 0), 0);
    setAdvanceDlg({
      // amounts start empty (the balance is only shown as a hint)
      rooms: rooms.map((r) => ({ ...r, amount: "" })),
      total: "",
      equal: false,
      totalBalance: Math.round(totalBalance * 100) / 100,
      mode: modes.includes("UPI") ? "UPI" : modes[0],
      // payment date / time (default now; can be changed to when the money was actually received)
      date: dayjs().format("YYYY-MM-DD"),
      time: dayjs().format("HH:mm"),
    });
  };

  // amounts actually saved per room
  const advanceItems = (dlg) => {
    if (!dlg) return [];
    if (dlg.rooms.length === 1) return dlg.rooms;
    // "Split equally to all rooms" ticked: the same share for every room; otherwise room by room up to each balance
    const amounts = dlg.equal
      ? splitEqually(dlg.total, dlg.rooms.length)
      : allocateByBalance(dlg.total, dlg.rooms.map((r) => r.balance)).amounts;
    return dlg.rooms.map((r, i) => ({ ...r, amount: String(amounts[i]) }));
  };

  const saveAdvance = async () => {
    const items = advanceItems(advanceDlg).filter((r) => parseFloat(r.amount) > 0);
    if (items.length === 0) { toast.error("Enter an amount for at least one room"); return; }
    if (items.some((r) => !r.reservation_id)) { toast.error("A room has no reservation link; take its advance from the Room Advance page."); return; }
    if (!advanceDlg.date || !advanceDlg.time) { toast.error("Select the payment date and time"); return; }
    const payDate = advanceDlg.date;
    const payTime = advanceDlg.time.length === 5 ? `${advanceDlg.time}:00` : advanceDlg.time;
    setBusy(true);
    const done = []; const failed = [];
    for (const r of items) {
      try {
        await api.post("api/advances", {
          reservation_id: r.reservation_id,
          room_number: r.room_no,
          advance_amount: parseFloat(r.amount),
          pay_mode: advanceDlg.mode,
          advance_type: "ROOM ADVANCE",
          date: payDate,
          time: payTime,
        }, true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(`${r.room_no}: ${e?.response?.data?.message || "failed"}`);
      }
    }
    setBusy(false);
    setAdvanceDlg(null);
    if (done.length) toast.success(`Advance saved for room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Not saved: ${failed.join(" | ")}`);
    load(searched);
  };

  // ---------- GROSS AMOUNT ----------
  // the entered amount becomes the gross of EVERY room in the dialog (not split between them)
  const newGross = Math.round((parseFloat(grossDlg?.amount) || 0) * 100) / 100;

  const saveGross = async () => {
    if (newGross <= 0) { toast.error("Enter the new gross amount"); return; }
    const rooms = grossDlg.rooms.filter((r) => Math.abs(r.gross - newGross) >= 0.005);
    if (rooms.length === 0) { toast.info("These rooms already have this gross amount."); return; }
    setBusy(true);
    const done = []; const failed = [];
    for (const r of rooms) {
      try {
        await api.put(`api/check-ins/${r.check_in_id}`, grossPayload(r, newGross), true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(`${r.room_no}: ${e?.response?.data?.error || e?.response?.data?.message || "failed"}`);
      }
    }
    setBusy(false);
    setGrossDlg(null);
    if (done.length) toast.success(`Gross amount ${money(newGross)}: room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Not updated: ${failed.join(" | ")}`);
    load(searched);
  };

  // ---------- CREDIT ----------
  const doCredit = async (list, cancel = false) => {
    const rooms = cancel ? list.filter((r) => r.is_credit) : list.filter((r) => !r.is_credit && r.balance > 0);
    if (rooms.length === 0) {
      toast.info(cancel ? "No credited room selected." : "No room with a balance to move to credit.");
      return;
    }
    if (!cancel) {
      // same as the single Check Out page: booking companies (TREEBO, BREVISTAY, ...) go straight to credit;
      // WALKIN / TREEBO-WALKIN / HOUSE GUEST have no company to bill, so a Credit Company (and GST details)
      // must be chosen first, like the Check-In Update page
      const companyNorm = (rooms[0].company_name || "").toUpperCase().replace(/[\s-]/g, "");
      if (!companyNorm || companyNorm.includes("WALKIN") || companyNorm === "HOUSEGUEST") {
        try {
          const res = await api.get("api/credit-companies", null, true);
          setCreditCompanies(res?.data?.data || res?.data || []);
        } catch (e) {
          setCreditCompanies([]);
        }
        setNewCreditCompany(null);
        loadCreditOptions();
        // the form starts with the (first) room's own values, like the Check-In Update page
        setCreditDlg({ rooms, form: { ...(rooms[0].stay || {}) }, touched: {} });
        return;
      }
    }
    const msg = cancel
      ? `Cancel credit and move back to balance for room(s) ${rooms.map((r) => r.room_no).join(", ")}?`
      : `Move balance to CREDIT for room(s) ${rooms.map((r) => r.room_no).join(", ")}?\nTotal ${money(rooms.reduce((s, r) => s + r.balance, 0))}`;
    if (!await appConfirm(msg)) return;
    setBusy(true);
    const done = []; const failed = [];
    for (const r of rooms) {
      try {
        await api.post(`api/room-wise-ledgers/toggle-credit-by-checkin/${r.check_in_id}`, {}, true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(r.room_no);
      }
    }
    setBusy(false);
    if (done.length) toast.success(`${cancel ? "Credit cancelled" : "Moved to credit"}: room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Failed for room(s) ${failed.join(", ")}`);
    load(searched);
  };

  const addCreditCompany = async () => {
    const name = (newCreditCompany || "").trim().toUpperCase();
    if (!name) return;
    try {
      await api.post("api/credit-companies", { company_name: name }, true);
      const res = await api.get("api/credit-companies", null, true);
      setCreditCompanies(res?.data?.data || res?.data || []);
      setCreditDlg((p) => ({ ...p, form: { ...p.form, credit_company: name }, touched: { ...p.touched, credit_company: true } }));
      setNewCreditCompany(null);
      toast.success(`Credit company ${name} added`);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to add credit company");
    }
  };

  // company credit: each room saved with the Credit Company + GST details (same as the Check-In Update page),
  // which moves its balance to that company's credit
  const setCreditField = (key, value) =>
    setCreditDlg((p) => ({ ...p, form: { ...p.form, [key]: value }, touched: { ...p.touched, [key]: true } }));

  const saveCompanyCredit = async () => {
    const f = creditDlg.form;
    if (!f.credit_company) { toast.error("Select a Credit Company"); return; }
    // credit company + GST always; other fields only when changed in this form, so every room keeps
    // its own guest names / dates unless they were edited here
    const payload = {};
    ALWAYS_SENT.forEach((k) => { payload[k] = f[k] || ""; });
    Object.keys(creditDlg.touched).forEach((k) => { if (!ALWAYS_SENT.includes(k)) payload[k] = f[k]; });
    setBusy(true);
    const done = []; const failed = [];
    for (const r of creditDlg.rooms) {
      try {
        await api.put(`api/check-ins/${r.check_in_id}`, payload, true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(`${r.room_no}: ${e?.response?.data?.error || e?.response?.data?.message || "failed"}`);
      }
    }
    setBusy(false);
    setCreditDlg(null);
    if (done.length) toast.success(`Credit to ${f.credit_company}: room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Failed: ${failed.join(" | ")}`);
    load(searched);
  };

  // ---------- PRINT BILL ----------
  // Same flag as the Check-In Update page's "Print Bill" box, saved room by room
  const allPrintBill = rows.length > 0 && rows.every((r) => r.print_bill);
  const somePrintBill = rows.some((r) => r.print_bill);

  const setPrintBill = async (list, value) => {
    const rooms = list.filter((r) => !!r.print_bill !== value);
    if (rooms.length === 0) return;
    if (rooms.length > 1 && !await appConfirm(`Print Bill ${value ? "YES" : "NO"} for room(s) ${rooms.map((r) => r.room_no).join(", ")}?`)) return;
    setBusy(true);
    const done = []; const failed = [];
    for (const r of rooms) {
      try {
        await api.put(`api/check-ins/${r.check_in_id}`, { print_bill: value }, true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(`${r.room_no}: ${e?.response?.data?.error || e?.response?.data?.message || "failed"}`);
      }
    }
    setBusy(false);
    if (done.length) toast.success(`Print Bill ${value ? "YES" : "NO"}: room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Not updated: ${failed.join(" | ")}`);
    load(searched);
  };

  // ---------- CHECK OUT ----------
  const checkoutState = (r) => {
    if (r.service_balance > 0) return { ok: false, note: `Additional services balance ${money(r.service_balance)} pending` };
    if (r.refund_due > 0) return { ok: false, note: `Refund ${money(r.refund_due)} due: use the room's Check Out page` };
    if (r.is_credit) return { ok: true, note: `Credit ${money(r.credit)}` };
    if (r.balance > 0) return { ok: true, collect: true, note: `Collect balance ${money(r.balance)}` };
    return { ok: true, note: "Fully paid" };
  };

  const openCheckout = async (list) => {
    const modes = await loadPayModes(list[0]?.company_name);
    setCheckoutDlg({ rooms: list, mode: modes.includes("UPI") ? "UPI" : modes[0] });
  };

  const doCheckout = async () => {
    const rooms = checkoutDlg.rooms.filter((r) => checkoutState(r).ok);
    if (rooms.length === 0) { toast.error("No selected room can be checked out."); return; }
    setBusy(true);
    const done = []; const failed = [];
    for (const r of rooms) {
      const st = checkoutState(r);
      const companyNorm = (r.company_name || "").toUpperCase().replace(/[\s-]/g, "");
      try {
        // corporate credit: credit account first (same as the single Check Out page)
        if (r.is_credit && companyNorm && !companyNorm.includes("WALKIN") && !WALKIN.includes(companyNorm)) {
          try { await api.post("api/credit-accounts", { check_in_id: r.check_in_id, invoice_no: `INV-${r.check_in_id}` }, true); } catch (e) { /* already credited */ }
        }
        const scheduledOut = dayjs(r.check_out_date, "DD-MM-YYYY");
        await api.post(`api/check-ins/${r.check_in_id}/checkout`, {
          amount_paid: st.collect ? r.balance : 0,
          pay_mode: r.is_credit ? "CREDIT" : (st.collect ? checkoutDlg.mode : "CLEAR"),
          room_charges: r.room_charges,
          no_of_nights: r.nights,
          total_tax: r.total_tax,
          total_gross: r.gross,
          balance_amt: r.balance,
          check_out_date: scheduledOut.isValid() && !scheduledOut.isAfter(dayjs(), "day") ? scheduledOut.format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
          check_out_time: dayjs().format("HH:mm:ss"),
        }, true);
        done.push(r.room_no);
      } catch (e) {
        failed.push(`${r.room_no}: ${e?.response?.data?.error || e?.response?.data?.message || "failed"}`);
      }
    }
    setBusy(false);
    setCheckoutDlg(null);
    setSelected([]);
    if (done.length) toast.success(`Checked out room(s) ${done.join(", ")}`);
    if (failed.length) toast.error(`Not checked out: ${failed.join(" | ")}`);
    load(searched);
  };

  return (
    <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 2 }}>
      {/* Header + search */}
      <Box sx={{ bgcolor: "#111c31", border: "1px solid #1c2b4d", borderRadius: "8px", p: 2, mb: 2, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
        <Typography sx={{ color: "#ffd700", fontWeight: 900, fontSize: "20px", flex: 1, minWidth: 260 }}>
          BULK ROOM PAYMENTS STATUS &amp; CHECK OUTS
        </Typography>
        <Typography sx={{ color: "#8faac8", fontWeight: "bold", fontSize: "13px" }}>Search ID:</Typography>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load(search)}
          placeholder="BOOKING ID"
          style={{ background: "#070E1A", color: "#fff", border: "1px solid #3a4a6b", borderRadius: 4, height: 36, padding: "0 10px", width: 260, fontWeight: "bold" }}
        />
        <Button variant="contained" onClick={() => load(search)} disabled={loading} sx={{ height: 36, fontWeight: "bold", bgcolor: "#1a73e8" }}>SEARCH</Button>
        <Button onClick={() => navigate("/room-master")} sx={{ height: 36, fontWeight: "bold", color: "#fff", bgcolor: "#d32f2f", "&:hover": { bgcolor: "#b71c1c" } }}>CLOSE</Button>
      </Box>

      {/* working on rooms: a small spinner (actions are on the rows; a ticked row's button works on all ticked rooms) */}
      {busy && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <CircularProgress size={18} sx={{ color: "#ffd700" }} />
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Saving...</Typography>
        </Box>
      )}

      {loading ? (
        <Box sx={{ py: 8, textAlign: "center" }}><CircularProgress sx={{ color: "#ffd700" }} /></Box>
      ) : (
        <TableContainer component={Paper} sx={{ bgcolor: "#111c31", border: "1px solid #1c2b4d" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {["Room No", "Guest Name", "Company Name", "Booking ID", "Persons", "Check In Dt", "Check Out Dt", "Nights",
                  "Gross Amt", "Advance", "Balance", "Credit", "Gross Amount", "Payment", "Actions"].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
                <TableCell sx={head}>
                  <Checkbox size="small" checked={allSelected} indeterminate={selected.length > 0 && !allSelected}
                    onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.check_in_id))} sx={{ color: "#00d7d7", p: 0 }} />
                  <div>Select</div>
                </TableCell>
                {/* Print Bill for every room at once, in the column header (like Select) */}
                <TableCell sx={head}>
                  <Checkbox size="small" disabled={busy || rows.length === 0} checked={allPrintBill} indeterminate={somePrintBill && !allPrintBill}
                    onChange={(e) => setPrintBill(rows, e.target.checked)}
                    sx={{ p: 0, color: "#00d7d7", "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#4caf50" } }} />
                  <div>Print Bill</div>
                </TableCell>
                <TableCell sx={head}>Check Out</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={18} sx={{ ...cell, py: 4, color: "#8faac8" }}>
                  {searched ? `No checked-in rooms for "${searched}"` : "Enter a booking ID and press SEARCH"}
                </TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.check_in_id} sx={{ "& td": selected.includes(r.check_in_id) ? { bgcolor: "rgba(0,215,215,0.10)" } : {} }}>
                  <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_no}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "left" }}>{r.guest_name}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "left" }}>{r.company_name}</TableCell>
                  <TableCell sx={cell}>{r.booking_id}</TableCell>
                  <TableCell sx={cell}>{r.persons}</TableCell>
                  <TableCell sx={cell}>{r.check_in_date}</TableCell>
                  <TableCell sx={cell}>{r.check_out_date}</TableCell>
                  <TableCell sx={cell}>{r.nights}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.gross)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.advance)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right", color: r.balance > 0 ? "#ff6b6b" : "#fff", fontWeight: "bold" }}>{money(r.balance)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right", color: r.credit > 0 ? "#ffc107" : "#fff" }}>
                    {r.credit > 0 ? money(r.credit) : ""}
                    {r.credit_company && <div style={{ fontSize: "10px", color: "#8faac8" }}>{r.credit_company}</div>}
                  </TableCell>
                  <TableCell sx={cell}>
                    <Button disabled={busy || !canEditGross} onClick={() => setGrossDlg({ rooms: targetsFor(r), amount: "" })} sx={smallBtn("#ce93d8", "#ba68c8")}>Gross Amt</Button>
                  </TableCell>
                  <TableCell sx={cell}>
                    <Button disabled={busy || r.is_credit} onClick={() => openAdvance(targetsFor(r))} sx={smallBtn("#4fc3f7", "#29b6f6")}>Advance</Button>
                  </TableCell>
                  <TableCell sx={cell}>
                    {r.is_credit
                      ? <Button disabled={busy} onClick={() => doCredit(targetsFor(r), true)} sx={smallBtn("#ffcc80", "#ffb74d")}>Cancel Credit</Button>
                      : <Button disabled={busy || r.balance <= 0} onClick={() => doCredit(targetsFor(r))} sx={smallBtn("#ffc107", "#ffb300")}>Credit</Button>}
                  </TableCell>
                  <TableCell sx={cell}>
                    <Checkbox size="small" checked={selected.includes(r.check_in_id)} onChange={() => toggle(r.check_in_id)} sx={{ color: "#00d7d7", p: 0 }} />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Checkbox size="small" disabled={busy} checked={!!r.print_bill} onChange={(e) => setPrintBill([r], e.target.checked)}
                      sx={{ p: 0, color: "#8faac8", "&.Mui-checked": { color: "#4caf50" } }} />
                  </TableCell>
                  <TableCell sx={cell}>
                    <Button disabled={busy} onClick={() => openCheckout(targetsFor(r))} sx={smallBtn("#4caf50", "#43a047")}>Check Out</Button>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length > 0 && (
                <TableRow sx={{ "& td": { bgcolor: "#0b1120", fontWeight: "bold" } }}>
                  <TableCell colSpan={8} sx={{ ...cell, textAlign: "right", color: "#00d7d7" }}>TOTAL ({rows.length} ROOMS)</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right" }}>{money(totals.gross)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right" }}>{money(totals.advance)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right", color: "#ff6b6b" }}>{money(totals.balance)}</TableCell>
                  <TableCell sx={{ ...cell, textAlign: "right", color: "#ffc107" }}>{money(totals.credit)}</TableCell>
                  <TableCell colSpan={6} sx={cell} />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* ADVANCE dialog: one advance per room */}
      <Dialog open={!!advanceDlg} onClose={() => !busy && setAdvanceDlg(null)} maxWidth="md" fullWidth>
        {advanceDlg && (
          <>
            <DialogTitle>Room Advance ({advanceDlg.rooms.length} room{advanceDlg.rooms.length > 1 ? "s" : ""})</DialogTitle>
            <DialogContent>
              {/* the selected rooms' details */}
              <TableContainer sx={{ mb: 2, border: "1px solid #1c2b4d", maxHeight: 220 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      {["Room", "Guest Name", "Booking ID", "Check In", "Check Out", "Nights", "Gross", "Advance", "Balance"].map((h) => (
                        <TableCell key={h} sx={{ ...head, py: 0.6 }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {advanceDlg.rooms.map((r) => (
                      <TableRow key={r.check_in_id}>
                        <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_no}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{r.guest_name}</TableCell>
                        <TableCell sx={cell}>{r.booking_id}</TableCell>
                        <TableCell sx={cell}>{r.check_in_date}</TableCell>
                        <TableCell sx={cell}>{r.check_out_date}</TableCell>
                        <TableCell sx={cell}>{r.nights}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.gross)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.advance)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right", color: r.balance > 0 ? "#ff6b6b" : "#fff", fontWeight: "bold" }}>{money(r.balance)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <Typography sx={{ fontSize: "13px" }}>Pay Mode:</Typography>
                <Select size="small" value={advanceDlg.mode} onChange={(e) => setAdvanceDlg((p) => ({ ...p, mode: e.target.value }))} sx={{ minWidth: 120 }}>
                  {payModes.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                </Select>
                {/* payment date & time: the advance is saved as paid at this date / time */}
                <Typography sx={{ fontSize: "13px", ml: 2 }}>Date:</Typography>
                <Box
                  component="input"
                  type="date" value={advanceDlg.date || ""}
                  onChange={(e) => setAdvanceDlg((p) => ({ ...p, date: e.target.value }))}
                  sx={{ ...amountInputSx, width: 150, fontSize: "13px", colorScheme: "dark" }}
                />
                <Typography sx={{ fontSize: "13px", ml: 1 }}>Time:</Typography>
                <Box
                  component="input"
                  type="time" value={advanceDlg.time || ""}
                  onChange={(e) => setAdvanceDlg((p) => ({ ...p, time: e.target.value }))}
                  sx={{ ...amountInputSx, width: 120, fontSize: "13px", colorScheme: "dark" }}
                />
              </Box>
              {advanceDlg.rooms.length > 1 && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
                  <Typography sx={{ fontWeight: "bold" }}>Total Amount:</Typography>
                  <Box
                    component="input"
                    type="number" min={0} autoFocus value={advanceDlg.total}
                    placeholder={advanceDlg.totalBalance > 0 ? `Balance ${money(advanceDlg.totalBalance)}` : "Amount"}
                    onChange={(e) => setAdvanceDlg((p) => ({ ...p, total: e.target.value }))}
                    sx={{ ...amountInputSx, width: 180 }}
                  />
                  <Box component="label" sx={{ display: "flex", alignItems: "center", gap: 0.5, cursor: "pointer", userSelect: "none" }}>
                    <Checkbox size="small" checked={!!advanceDlg.equal}
                      onChange={(e) => setAdvanceDlg((p) => ({ ...p, equal: e.target.checked }))}
                      sx={{ color: "#00d7d7", p: 0.5 }} />
                    <Typography sx={{ fontSize: "12px", color: advanceDlg.equal ? "#00d7d7" : "#8faac8", fontWeight: advanceDlg.equal ? "bold" : "normal" }}>
                      Split equally to all rooms
                    </Typography>
                  </Box>
                </Box>
              )}
              {advanceDlg.rooms.length > 1 && (
                <Typography sx={{ mt: -1, mb: 1.5, fontSize: "11px", color: "#8faac8" }}>
                  {advanceDlg.equal ? "Same amount for every room." : "Filled room by room up to each room's balance."}
                </Typography>
              )}
              {advanceDlg.rooms.length > 1 && !advanceDlg.equal && allocateByBalance(advanceDlg.total, advanceDlg.rooms.map((r) => r.balance)).extra > 0 && (
                <Typography sx={{ mb: 1.5, fontSize: "12px", fontWeight: "bold", color: "#ff6b6b" }}>
                  {money(allocateByBalance(advanceDlg.total, advanceDlg.rooms.map((r) => r.balance)).extra)} more than the total balance:
                  split equally, these rooms will have a refund due.
                </Typography>
              )}
              {advanceItems(advanceDlg).map((r, i) => (
                <Box key={r.check_in_id} sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                  <Typography sx={{ width: 70, fontWeight: "bold" }}>{r.room_no}</Typography>
                  <Typography sx={{ width: 140, fontSize: "12px", color: "#8faac8" }}>Balance {money(r.balance)}</Typography>
                  {advanceDlg.rooms.length === 1 ? (
                    <Box
                      component="input"
                      type="number" min={0} autoFocus value={r.amount}
                      placeholder={r.balance > 0 ? `Balance ${money(r.balance)}` : "Amount"}
                      onChange={(e) => setAdvanceDlg((p) => ({ ...p, rooms: p.rooms.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) }))}
                      sx={{ ...amountInputSx, width: 160 }}
                    />
                  ) : (
                    <>
                      <Typography sx={{ width: 100, fontWeight: "bold", color: parseFloat(r.amount) > 0 ? "#4fc3f7" : "#5d6b85" }}>
                        {parseFloat(r.amount) > 0 ? money(r.amount) : "-"}
                      </Typography>
                      {(() => {
                        const after = Math.round(((r.balance || 0) - (parseFloat(r.amount) || 0)) * 100) / 100;
                        return (
                          <Typography sx={{ fontSize: "12px", fontWeight: "bold", color: after > 0 ? "#ffd700" : (after < 0 ? "#ff6b6b" : "#4caf50") }}>
                            {after > 0 ? `Balance left ${money(after)}` : (after < 0 ? `Refund ${money(-after)}` : "Fully paid")}
                          </Typography>
                        );
                      })()}
                    </>
                  )}
                </Box>
              ))}
              <Typography sx={{ mt: 1.5, fontSize: "13px", fontWeight: "bold", color: "#ffd700" }}>
                Total: {money(advanceItems(advanceDlg).reduce((s, r) => s + (parseFloat(r.amount) || 0), 0))} ({advanceDlg.mode}) · saved as one advance per room
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setAdvanceDlg(null)} disabled={busy} sx={{ color: "#fff" }}>CANCEL</Button>
              <Button variant="contained" onClick={saveAdvance} disabled={busy}>{busy ? "SAVING..." : "SAVE ADVANCE"}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* GROSS AMOUNT dialog: the same new gross for every room listed */}
      <Dialog open={!!grossDlg} onClose={() => !busy && setGrossDlg(null)} maxWidth="sm" fullWidth>
        {grossDlg && (
          <>
            <DialogTitle>Gross Amount ({grossDlg.rooms.length} room{grossDlg.rooms.length > 1 ? "s" : ""})</DialogTitle>
            <DialogContent>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 0.5 }}>
                <Typography sx={{ fontWeight: "bold" }}>New Gross (each room):</Typography>
                <Box component="input" type="number" min={0} autoFocus value={grossDlg.amount} placeholder="Amount"
                  onChange={(e) => setGrossDlg((p) => ({ ...p, amount: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && !busy && saveGross()}
                  sx={{ ...amountInputSx, width: 160 }} />
              </Box>
              <Typography sx={{ mb: 1.5, fontSize: "11px", color: "#8faac8" }}>
                Whole stay amount with tax (all nights), same as the Gross Amt column.
              </Typography>
              <TableContainer sx={{ border: "1px solid #1c2b4d", maxHeight: 320 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      {["Room", "Nights", "Old Gross", "New Gross", "Advance", "After Change"].map((h) => <TableCell key={h} sx={{ ...head, py: 0.6 }}>{h}</TableCell>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {grossDlg.rooms.map((r) => {
                      const after = Math.round((newGross - r.advance) * 100) / 100;
                      return (
                        <TableRow key={r.check_in_id}>
                          <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_no}</TableCell>
                          <TableCell sx={cell}>{r.nights}</TableCell>
                          <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.gross)}</TableCell>
                          <TableCell sx={{ ...cell, textAlign: "right", color: "#ffd700", fontWeight: "bold" }}>{newGross > 0 ? money(newGross) : "-"}</TableCell>
                          <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.advance)}</TableCell>
                          <TableCell sx={{ ...cell, textAlign: "right", fontWeight: "bold", color: after < 0 ? "#ff6b6b" : (r.is_credit ? "#ffc107" : "#fff") }}>
                            {newGross <= 0 ? "-" : (after < 0 ? `Refund ${money(-after)}` : `${r.is_credit ? "Credit" : "Balance"} ${money(after)}`)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setGrossDlg(null)} disabled={busy} sx={{ color: "#fff" }}>CANCEL</Button>
              <Button variant="contained" onClick={saveGross} disabled={busy || newGross <= 0}>{busy ? "UPDATING..." : "UPDATE"}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* COMPANY CREDIT dialog: WALKIN / TREEBO-WALKIN / HOUSE GUEST */}
      <Dialog open={!!creditDlg} onClose={() => !busy && setCreditDlg(null)} maxWidth="md" fullWidth
        PaperProps={{ sx: { maxWidth: 880 } }}>
        {creditDlg && (
          <>
            <DialogTitle>Credit ({creditDlg.rooms.length} room{creditDlg.rooms.length > 1 ? "s" : ""}: {creditDlg.rooms.map((r) => r.room_no).join(", ")})</DialogTitle>
            <DialogContent>
              <Typography sx={{ fontSize: "12px", color: "#8faac8", mb: 2 }}>
                {creditDlg.rooms[0].company_name || "WALKIN"} has no company to bill. Select the Credit Company the balance goes to.
                Balance {money(creditDlg.rooms.reduce((s, r) => s + r.balance, 0))} moves to that company's credit.
                {creditDlg.rooms.length > 1 && " Fields you change here are applied to every selected room; the others keep each room's own value."}
              </Typography>
              <Box sx={{
                display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.4fr 1fr" }, gap: 1.5,
                // smaller text in this form (index.css makes dialog inputs large / bold)
                "& .MuiInputBase-root": { height: 32, fontSize: "12px !important" },
                "& .MuiSelect-select, & .MuiInputBase-input, & input": { fontSize: "12px !important", fontWeight: "600 !important", py: "4px !important" },
                "& input": { height: "32px !important" },
                "& .MuiSelect-select em": { fontSize: "12px", fontStyle: "normal", fontWeight: "normal" },
                "& .MuiButton-root": { fontSize: "10px !important", minHeight: 32, py: 0, lineHeight: 1.1 },
              }}>
                {CREDIT_FORM_COLUMNS.map((col, ci) => (
                  <Box key={ci} sx={{ border: "1px solid #1c2b4d", borderRadius: "6px", p: 1.5,
                    display: ci === 1 ? "grid" : "block", gridTemplateColumns: "1fr 1fr", columnGap: 1.5, alignContent: "start" }}>
                    {col.map(([key, label, type, optKey]) => {
                      const value = creditDlg.form[key];
                      const changed = !!creditDlg.touched[key];
                      const labelEl = (
                        <Typography sx={{ fontSize: "12px", color: changed ? "#ffd700" : "#7BA8D5", mb: 0.5 }}>
                          {label}{changed && " (changed)"}
                        </Typography>
                      );
                      const wide = ci === 1 && ["company_name", "booking_id", "citizenship", "country_name"].includes(key);
                      let field;
                      if (type === "credit") {
                        field = newCreditCompany === null ? (
                          <Box sx={{ display: "flex", gap: 1 }}>
                            <Select size="small" displayEmpty value={value || ""} onChange={(e) => setCreditField(key, e.target.value)} sx={{ flex: 1 }}>
                              <MenuItem value=""><em>Select Credit Company</em></MenuItem>
                              {creditCompanies.map((c) => <MenuItem key={c.id || c.company_name} value={c.company_name}>{c.company_name}</MenuItem>)}
                            </Select>
                            <Button onClick={() => setNewCreditCompany("")} sx={{ bgcolor: "#2e7d32", color: "#fff", fontWeight: "bold", fontSize: "11px", "&:hover": { bgcolor: "#1b5e20" } }}>NEW ADD</Button>
                          </Box>
                        ) : (
                          <Box sx={{ display: "flex", gap: 1 }}>
                            <Box component="input" autoFocus value={newCreditCompany} placeholder="New credit company name"
                              onChange={(e) => setNewCreditCompany(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && addCreditCompany()}
                              sx={{ ...amountInputSx, flex: 1, minWidth: 0, fontSize: "14px" }} />
                            <Button onClick={addCreditCompany} sx={{ bgcolor: "#2e7d32", color: "#fff", fontWeight: "bold", fontSize: "11px" }}>ADD</Button>
                            <Button onClick={() => setNewCreditCompany(null)} sx={{ color: "#fff", fontSize: "11px" }}>X</Button>
                          </Box>
                        );
                      } else if (type === "select") {
                        const opts = uniqUpper([...(creditOptions[optKey] || []), value]);
                        field = (
                          <Select fullWidth size="small" displayEmpty value={String(value || "").toUpperCase()} onChange={(e) => setCreditField(key, e.target.value)}>
                            <MenuItem value=""><em>-</em></MenuItem>
                            {opts.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                          </Select>
                        );
                      } else if (type === "yesno") {
                        field = (
                          <Select fullWidth size="small" value={value ? "YES" : "NO"} onChange={(e) => setCreditField(key, e.target.value === "YES")}>
                            <MenuItem value="NO">NO</MenuItem>
                            <MenuItem value="YES">YES</MenuItem>
                          </Select>
                        );
                      } else {
                        field = (
                          <Box component="input" type={type} step={type === "time" ? 60 : undefined} value={value || ""}
                            onChange={(e) => setCreditField(key, type === "time" && e.target.value.length === 5 ? `${e.target.value}:00` : e.target.value)}
                            sx={{ ...amountInputSx, width: "100%", boxSizing: "border-box", fontSize: "14px", colorScheme: "dark" }} />
                        );
                      }
                      return (
                        <Box key={key} sx={{ mb: 1.2, gridColumn: wide ? "1 / span 2" : "auto" }}>
                          {labelEl}
                          {field}
                        </Box>
                      );
                    })}
                  </Box>
                ))}
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCreditDlg(null)} disabled={busy} sx={{ color: "#fff" }}>CANCEL</Button>
              <Button variant="contained" onClick={saveCompanyCredit} disabled={busy || !creditDlg.form.credit_company}
                sx={{ bgcolor: "#ffc107", color: "#000", fontWeight: "bold", "&:hover": { bgcolor: "#ffb300" } }}>
                {busy ? "SAVING..." : "MOVE TO CREDIT"}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* CHECK OUT dialog */}
      <Dialog open={!!checkoutDlg} onClose={() => !busy && setCheckoutDlg(null)} maxWidth="sm" fullWidth>
        {checkoutDlg && (
          <>
            <DialogTitle>Check Out ({checkoutDlg.rooms.length} room{checkoutDlg.rooms.length > 1 ? "s" : ""})</DialogTitle>
            <DialogContent>
              {checkoutDlg.rooms.map((r) => {
                const st = checkoutState(r);
                return (
                  <Box key={r.check_in_id} sx={{ display: "flex", gap: 1.5, alignItems: "center", py: 0.6, borderBottom: "1px solid #1c2b4d" }}>
                    <Typography sx={{ width: 60, fontWeight: "bold" }}>{r.room_no}</Typography>
                    <Typography sx={{ flex: 1, fontSize: "12px", color: st.ok ? (st.collect ? "#ffd700" : "#4caf50") : "#ff6b6b" }}>
                      {st.ok ? "✔ " : "✖ "}{st.note}
                    </Typography>
                  </Box>
                );
              })}
              {checkoutDlg.rooms.some((r) => checkoutState(r).collect) && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 2 }}>
                  <Typography sx={{ fontSize: "13px" }}>Collect balance by:</Typography>
                  <Select size="small" value={checkoutDlg.mode} onChange={(e) => setCheckoutDlg((p) => ({ ...p, mode: e.target.value }))} sx={{ minWidth: 120 }}>
                    {payModes.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                  </Select>
                </Box>
              )}
              <Typography sx={{ mt: 2, fontSize: "12px", color: "#8faac8" }}>
                Please collect key cards / products of these rooms. Rooms marked ✖ are skipped.
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCheckoutDlg(null)} disabled={busy} sx={{ color: "#fff" }}>CANCEL</Button>
              <Button variant="contained" color="success" onClick={doCheckout} disabled={busy || !checkoutDlg.rooms.some((r) => checkoutState(r).ok)}>
                {busy ? "CHECKING OUT..." : "CONFIRM CHECK OUT"}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
