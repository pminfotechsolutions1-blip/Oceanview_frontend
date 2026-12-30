import React, { useEffect, useState } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, Select, MenuItem, IconButton, Checkbox,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, LABEL_COLOR, PANEL_BG, PANEL_BORDER, headBar, glassBtn } from "../../components/common/formTheme";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Credit Clearance: OTA / company transfers (e.g. MakeMyTrip NEFT) saved against the credit bookings they pay.
// Report (default): one row per cleared credit booking (room, a clearance saved for it) — charges, commission, OTA Pending (= Total Summary's
// Ota Payments), OTA Payment received, Balance, and the transfer(s) that paid it; View shows the stay's details.
// Transactions: the saved transfers (View / Delete). + NEW opens the Credit Receipts form.

const darkInputStyle = {
  bgcolor: "transparent",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "28px",
  "& .MuiInputBase-root": { height: "28px", color: "#fff", fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" },
  "& .MuiSelect-icon": { color: "#8faac8" },
  "& .MuiSelect-select": { color: "#fff", fontSize: "12px", py: "4px" },
  // no up/down spinner arrows on number boxes
  "& input[type=number]": { MozAppearance: "textfield" },
  "& input[type=number]::-webkit-outer-spin-button, & input[type=number]::-webkit-inner-spin-button": { WebkitAppearance: "none", margin: 0 },
};

const head = {
  bgcolor: "#0b3d63 !important", color: "#fff", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 1.5,
};
const cell = { color: "#fff", fontSize: "11px", fontWeight: 500, border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.5 };
const num = (v) => parseFloat(v || 0) || 0;
const money = (v) => num(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dash = (v) => (num(v) ? money(v) : "-");
const fmtDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");
const fmtTime = (t) => (t ? dayjs(`2000-01-01 ${t}`).format("hh:mm A") : "");
const greenBtn = { bgcolor: "#1e7e34", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#196c2c" } };
const tealBtn = { bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#006666" } };
const smallBtn = { minWidth: 0, px: 1, py: 0, height: 22, fontSize: "10px", fontWeight: "bold" };
const PAY_MODES = ["BANK", "UPI", "CHEQUE", "CASH"];
// Credit Receipts form: same look as the Reservation Page (teal head bar, dark boxes, glass buttons)
const fInput = {
  background: FIELD_BG, boxShadow: FIELD_SHADOW, border: FIELD_BORDER, borderRadius: "0px", height: "32px", boxSizing: "border-box",
  "& .MuiInputBase-root": { height: "30px", color: "#fff", fontSize: "12px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "2px 8px", color: "#fff", WebkitTextFillColor: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& ::-webkit-calendar-picker-indicator": { filter: "brightness(0) invert(1)", cursor: "pointer" },
  "& .MuiSvgIcon-root": { color: FIELD_ICON },
  "& .MuiSelect-select": { color: "#fff", fontSize: "12px", padding: "2px 8px !important", display: "flex", alignItems: "center" },
  "& input[type=number]": { MozAppearance: "textfield" },
  "& input[type=number]::-webkit-outer-spin-button, & input[type=number]::-webkit-inner-spin-button": { WebkitAppearance: "none", margin: 0 },
};
const fLbl = { color: LABEL_COLOR, fontSize: "12px", whiteSpace: "nowrap" };
const fSet = { border: PANEL_BORDER, borderRadius: 0, px: 1.5, pb: 1.5, pt: 0.5, m: 0, bgcolor: "rgba(8,22,39,0.4)" };
const fLeg = { color: "#3ff0f0", fontSize: "12px", fontWeight: 600, px: 0.5 };
const dHead = { ...head, bgcolor: "transparent !important", background: "linear-gradient(180deg,#1fa3a3 0%,#11666d 50%,#0b3c47 100%) !important", color: "#fff", borderColor: "#1d4f5e" };

const REPORT_HEADS = [
  "Invoice No", "Company Name", "Booking ID", "Room No", "Check In-Out Date", "Booking Guest Name", "R-Charges", "Tax",
  "Gross Amt", "Advance", "Balance", "Percentage", "Commission", "OTA Pending", "OTA Payment", "Balance", "Trans No",
  "Trans Date", "Receipt Amt", "Pay Mode", "Receipt No", "Trans Total Amt", "Trans Bal Amt", "Credit Company", "User Name", "Actions",
];

// Trans. Date and Pay Mode start empty: staff must pick them for every receipt
const emptyForm = () => ({ amount: "", trans_date: "", trans_no: "", pay_mode: "" });

// One value per payment (a booking paid by two transfers shows two lines)
const PayLines = ({ list, render }) => list.map((p, i) => <div key={i}>{render(p)}</div>);

export default function CreditClearanceReport() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("report"); // report | list

  // Report
  const [repFrom, setRepFrom] = useState("");
  const [repTo, setRepTo] = useState("");
  const [status, setStatus] = useState("ALL");
  const [company, setCompany] = useState("ALL");
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState("");
  const [report, setReport] = useState([]);
  const [detail, setDetail] = useState(null);

  // Transactions
  const [fromDate, setFromDate] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [viewing, setViewing] = useState(null);

  const [loading, setLoading] = useState(false);

  // NEW form
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [bookingQ, setBookingQ] = useState("");
  const [items, setItems] = useState([]); // rows of the Payable Details table, each with ota_pay
  const [matches, setMatches] = useState([]); // several bookings matched → pick one
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  // Trans. No already saved: its remaining amount is allotted to more bookings
  const [existingTrans, setExistingTrans] = useState(null);
  const [lookingUp, setLookingUp] = useState(false);
  // Credit Company in the form: SHOW adds all its bookings that still have a balance
  const [formCompanies, setFormCompanies] = useState([]);
  const [formCompany, setFormCompany] = useState("");
  const [loadingCompany, setLoadingCompany] = useState(false);

  const fetchReport = async (comp = company) => {
    setLoading(true);
    try {
      const params = { status, company: comp };
      if (repFrom) params.from = repFrom;
      if (repTo) params.to = repTo;
      if (search.trim()) params.search = search.trim();
      const res = await api.get("api/credit-clearances/report", params, true);
      setReport(res?.data?.data || []);
      setCompanies(res?.data?.companies || []);
    } catch (e) {
      toast.error("Failed to load the credit clearance report");
      setReport([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/credit-clearances?from=${fromDate}&to=${toDate}`, null, true);
      setRows(res?.data?.data || []);
      setTotals(res?.data?.totals || {});
    } catch (e) {
      toast.error("Failed to load credit clearances");
      setRows([]);
      setTotals({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchTab = (t) => {
    setTab(t);
    if (t === "report") fetchReport();
    else fetchList();
  };

  const refresh = () => (tab === "report" ? fetchReport() : fetchList());

  const exportCsv = () => {
    if (report.length === 0) return toast.info("No rows to export");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [REPORT_HEADS.slice(0, -1).map(esc).join(",")];
    report.forEach((r) => {
      const pays = r.payments.length ? r.payments : [{}];
      pays.forEach((p) => {
        lines.push([
          r.invoice_no, r.company_name, r.booking_id, r.room_number, `${fmtDate(r.check_in_date)} - ${fmtDate(r.check_out_date)}`,
          r.booking_guest_name, num(r.r_charges).toFixed(2), num(r.tax).toFixed(2), num(r.gross_amount).toFixed(2),
          num(r.advance).toFixed(2), num(r.balance).toFixed(2), `${num(r.comm_per)}%`, num(r.total_commission).toFixed(2),
          num(r.ota_pending).toFixed(2), num(r.ota_payment).toFixed(2), num(r.ota_balance).toFixed(2), p.trans_no,
          fmtDate(p.trans_date), p.receipt_amt != null ? num(p.receipt_amt).toFixed(2) : "", p.pay_mode, p.receipt_no,
          p.trans_total != null ? num(p.trans_total).toFixed(2) : "", p.trans_balance != null ? num(p.trans_balance).toFixed(2) : "",
          p.credit_company || r.credit_company, p.user_name,
        ].map(esc).join(","));
      });
    });
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `credit_clearance_report_${dayjs().format("YYYY-MM-DD")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const openNew = () => {
    setForm(emptyForm());
    setBookingQ("");
    setItems([]);
    setMatches([]);
    setExistingTrans(null);
    setFormCompany("");
    setOpen(true);
    api.get("api/credit-clearances/companies", null, true)
      .then((res) => setFormCompanies(res?.data?.data || []))
      .catch(() => setFormCompanies(companies));
  };

  const showCompany = async () => {
    if (!formCompany) {
      toast.warning("Select a Credit Company");
      return;
    }
    setLoadingCompany(true);
    try {
      const res = await api.get("api/credit-clearances/search-booking", { company: formCompany }, true);
      const list = res?.data?.data || [];
      const have = new Set(items.map((i) => i.check_in_id));
      const fresh = list.filter((r) => !have.has(r.check_in_id) && num(r.balance) > 0);
      if (list.length === 0) {
        toast.info(`No pending credit bookings for ${formCompany}`);
        return;
      }
      if (fresh.length === 0) {
        toast.info(`All pending bookings of ${formCompany} are already added.`);
        return;
      }
      setItems((prev) => [...prev, ...fresh.map((r) => ({ ...r, ota_pay: "" }))]);
      setMatches([]);
      toast.success(`${fresh.length} pending booking(s) of ${formCompany} added`);
    } catch (e) {
      toast.error("Failed to load the company's bookings");
    } finally {
      setLoadingCompany(false);
    }
  };

  // Trans. No entered: when it is already saved, load it (amount, date, pay mode, where it was allotted
  // and what is left) so the remaining amount can be allotted to more bookings
  const lookupTransNo = async () => {
    const t = form.trans_no.trim();
    if (!t) { setExistingTrans(null); return; }
    if (existingTrans && existingTrans.trans_no === t) return;
    setLookingUp(true);
    try {
      const res = await api.get("api/credit-clearances/by-trans-no", { trans_no: t }, true);
      const d = res?.data?.data;
      if (d) {
        setExistingTrans(d);
        setForm((f) => ({ ...f, amount: String(d.amount), trans_date: d.trans_date || f.trans_date, pay_mode: d.pay_mode || f.pay_mode }));
        toast.info(`Trans. No ${d.trans_no} is already saved — remaining ${money(d.remaining)} can be allotted.`);
      } else {
        setExistingTrans(null);
      }
    } catch (e) {
      setExistingTrans(null);
    } finally {
      setLookingUp(false);
    }
  };

  const addRows = (list) => {
    const have = new Set(items.map((i) => i.check_in_id));
    const fresh = list.filter((r) => !have.has(r.check_in_id));
    const usable = fresh.filter((r) => num(r.balance) > 0);
    if (fresh.length === 0) {
      toast.info("This booking is already added.");
      return;
    }
    if (usable.length === 0) {
      toast.info("This booking's credit is already fully cleared.");
      return;
    }
    setItems((prev) => [...prev, ...usable.map((r) => ({ ...r, ota_pay: "" }))]);
    setMatches([]);
    setBookingQ("");
  };

  const showBooking = async () => {
    const q = bookingQ.trim();
    if (!q) {
      toast.warning("Enter a Booking ID");
      return;
    }
    setSearching(true);
    try {
      const res = await api.get("api/credit-clearances/search-booking", { booking_id: q }, true);
      const list = res?.data?.data || [];
      if (list.length === 0) {
        toast.warning(`No credit booking found for "${q}"`);
        setMatches([]);
        return;
      }
      // One booking (one or more rooms) → add it; several different bookings → let the user pick.
      const ids = [...new Set(list.map((r) => r.booking_id))];
      if (ids.length === 1) addRows(list);
      else setMatches(list);
    } catch (e) {
      toast.error("Failed to search the booking");
    } finally {
      setSearching(false);
    }
  };

  const setOtaPay = (id, value) => setItems((prev) => prev.map((r) => (r.check_in_id === id ? { ...r, ota_pay: value } : r)));
  const removeItem = (id) => setItems((prev) => prev.filter((r) => r.check_in_id !== id));

  // remaining balance of the added bookings after their OTA Pay
  const totalBalance = items.reduce((s, r) => s + (num(r.balance) - num(r.ota_pay)), 0);
  const totalPayable = items.reduce((s, r) => s + num(r.ota_pay), 0);
  // what can still be allotted: the transfer amount, or what is left of an already saved one
  const available = existingTrans ? num(existingTrans.remaining) : num(form.amount);
  const unallocated = available - totalPayable;

  const save = async () => {
    if (num(form.amount) <= 0) return toast.warning("Enter the transferred Amount");
    if (!form.trans_date) return toast.warning("Select the Trans. Date");
    if (!form.pay_mode) return toast.warning("Select the Pay Mode");
    if (items.length === 0) return toast.warning("Add at least one booking");
    const zero = items.find((r) => num(r.ota_pay) <= 0);
    if (zero) return toast.warning(`Enter OTA Pay for room ${zero.room_number} (${zero.booking_id})`);
    if (unallocated < -0.009) return toast.warning(existingTrans
      ? `Total Payable Amt is more than the remaining ${money(existingTrans.remaining)} of Trans. No ${existingTrans.trans_no}`
      : "Total Payable Amt is more than the transferred Amount");
    const over = items.find((r) => num(r.ota_pay) - num(r.balance) > 0.009);
    if (over && !await appConfirm(`OTA Pay for room ${over.room_number} is more than its balance (${money(over.balance)}). Save anyway?`)) return;

    setSaving(true);
    try {
      await api.post("api/credit-clearances", {
        amount: num(form.amount),
        trans_date: form.trans_date,
        trans_no: form.trans_no.trim(),
        pay_mode: form.pay_mode,
        items: items.map((r) => ({ check_in_id: r.check_in_id, paid_amount: num(r.ota_pay) })),
      }, true);
      toast.success(existingTrans ? `Added to Trans. No ${existingTrans.trans_no}` : "Credit clearance saved");
      setOpen(false);
      refresh();
    } catch (e) {
      const d = e?.response?.data;
      const firstErr = d?.errors ? Object.values(d.errors)[0]?.[0] : null;
      toast.error(firstErr || d?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r) => {
    if (!await appConfirm(`Delete ${r.trans_no ? `Trans. No ${r.trans_no}` : r.receipt_no} (${money(r.amount)})? Its bookings' balances will come back.`)) return;
    try {
      await api.delete(`api/credit-clearances/${r.id}`, null, true);
      toast.success("Deleted");
      fetchList();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to delete");
    }
  };

  const DetailLine = ({ k, v, red }) => (
    <Box sx={{ display: "flex", gap: 1.5, py: 0.25 }}>
      <Typography sx={{ color: "#8faac8", fontSize: "13px", width: 170, textAlign: "right", flexShrink: 0 }}>{k} :</Typography>
      <Typography sx={{ color: red ? "#ff5252" : "#fff", fontSize: "13px", fontWeight: red ? "bold" : 500 }}>{v}</Typography>
    </Box>
  );
  const CommLine = ({ k, v, red }) => (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 0.25 }}>
      <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>{k}</Typography>
      <Typography sx={{ color: red ? "#ff5252" : "#fff", fontSize: "13px", fontWeight: red ? "bold" : 500 }}>{v}</Typography>
    </Box>
  );

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", p: 1 }}>
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Credit Company Amt Clearance
          </Typography>
        </Box>
      </Box>

      {/* Filters + totals */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, mb: 1.5, borderRadius: "8px", border: "1px solid #1c2b4d" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
          <Button variant="contained" onClick={() => switchTab(tab === "report" ? "list" : "report")}
            sx={{ fontSize: "10px", fontWeight: "bold", height: "26px", px: 1.5, color: "#fff",
              bgcolor: "#1976d2", "&:hover": { bgcolor: "#1565c0" } }}>
            {tab === "report" ? "TRANSACTIONS" : "BACK TO REPORT"}
          </Button>
          {tab === "report" ? (
            <>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Trans. From:</Typography>
                <TextField type="date" size="small" value={repFrom} onChange={(e) => setRepFrom(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>To:</Typography>
                <TextField type="date" size="small" value={repTo} onChange={(e) => setRepTo(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Credit Company:</Typography>
                <Select size="small" value={company} onChange={(e) => { setCompany(e.target.value); fetchReport(e.target.value); }}
                  sx={{ ...darkInputStyle, width: "170px" }}>
                  <MenuItem value="ALL">ALL</MenuItem>
                  {companies.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                </Select>
              </Box>
              <Select size="small" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ ...darkInputStyle, width: "120px" }}>
                <MenuItem value="ALL">ALL</MenuItem>
                <MenuItem value="FULL">FULL PAID</MenuItem>
                <MenuItem value="PART">PART PAID</MenuItem>
              </Select>
              <TextField size="small" value={search} placeholder="Booking ID / Guest / Room / Invoice"
                onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") fetchReport(); }}
                sx={{ ...darkInputStyle, width: "230px" }} />
              <Button variant="contained" onClick={() => fetchReport()} disabled={loading} sx={{ ...greenBtn, bgcolor: "#28a745" }}>SHOW</Button>
              <Button variant="contained" onClick={exportCsv} sx={{ ...greenBtn, bgcolor: "#2e7d32" }}>EXCEL</Button>
            </>
          ) : (
            <>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Trans. From:</Typography>
                <TextField type="date" size="small" value={fromDate} onChange={(e) => setFromDate(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>To:</Typography>
                <TextField type="date" size="small" value={toDate} onChange={(e) => setToDate(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
              </Box>
              <Button variant="contained" onClick={fetchList} disabled={loading} sx={{ ...greenBtn, bgcolor: "#28a745" }}>SHOW</Button>
            </>
          )}
          <Button variant="contained" onClick={openNew} sx={{ ...greenBtn, bgcolor: "#ffc107", color: "#000", "&:hover": { bgcolor: "#ffb300" } }}>+ NEW</Button>
          <Button variant="contained" onClick={() => navigate("/room-master")} sx={tealBtn}>CLOSE</Button>
        </Box>
        {tab === "list" && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 4, mt: 1.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Received: <b style={{ color: "#fff" }}>{money(totals.amount)}</b></Typography>
            <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Allotted to Bookings: <b style={{ color: "#4caf50" }}>{money(totals.paid)}</b></Typography>
            <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Not Allotted: <b style={{ color: "#ffa726" }}>{money(totals.unallocated)}</b></Typography>
          </Box>
        )}
      </Box>

      {/* Report / list */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <TableContainer sx={{ maxHeight: "calc(100vh - 280px)", overflowX: "auto" }}>
          {tab === "report" ? (
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  {REPORT_HEADS.map((h, i) => <TableCell key={i} sx={head}>{h}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={REPORT_HEADS.length} sx={{ ...cell, py: 4 }}><CircularProgress size={24} sx={{ color: "#ffd700" }} /></TableCell></TableRow>
                ) : report.length === 0 ? (
                  <TableRow><TableCell colSpan={REPORT_HEADS.length} sx={{ ...cell, py: 4, color: "#8faac8" }}>No cleared bookings yet. Click + NEW to save a credit clearance.</TableCell></TableRow>
                ) : report.map((r) => {
                  const pays = r.payments || [];
                  const sel = detail?.check_in_id === r.check_in_id;
                  return (
                    <TableRow key={r.check_in_id}
                      sx={sel ? { "& td": { bgcolor: "rgba(255, 215, 0, 0.15) !important" } } : { "&:hover td": { bgcolor: "rgba(255, 0, 0, 0.12)" } }}>
                      <TableCell sx={cell}>{r.invoice_no}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.company_name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.booking_id}</TableCell>
                      <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_number}</TableCell>
                      <TableCell sx={cell}>{fmtDate(r.check_in_date)} - {fmtDate(r.check_out_date)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.booking_guest_name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.r_charges)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.tax)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.gross_amount)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{dash(r.advance)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.balance)}</TableCell>
                      <TableCell sx={cell}>{num(r.comm_per)}%</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.total_commission)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.ota_pending)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#4caf50" }}>{num(r.ota_payment) ? money(r.ota_payment) : ""}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#ff5252", fontWeight: "bold" }}>{money(r.ota_balance)}</TableCell>
                      <TableCell sx={cell}><PayLines list={pays} render={(p) => p.trans_no} /></TableCell>
                      <TableCell sx={cell}><PayLines list={pays} render={(p) => fmtDate(p.trans_date)} /></TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}><PayLines list={pays} render={(p) => money(p.receipt_amt)} /></TableCell>
                      <TableCell sx={cell}><PayLines list={pays} render={(p) => p.pay_mode} /></TableCell>
                      <TableCell sx={cell}><PayLines list={pays} render={(p) => p.receipt_no} /></TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}><PayLines list={pays} render={(p) => money(p.trans_total)} /></TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#ffa726", fontWeight: "bold" }}><PayLines list={pays} render={(p) => money(p.trans_balance)} /></TableCell>
                      <TableCell sx={cell}>{pays.length ? <PayLines list={pays} render={(p) => p.credit_company} /> : r.credit_company}</TableCell>
                      <TableCell sx={cell}><PayLines list={pays} render={(p) => p.user_name} /></TableCell>
                      <TableCell sx={cell}>
                        <Button onClick={() => setDetail(r)} sx={{ ...smallBtn, color: "#000", bgcolor: "#ffc107", "&:hover": { bgcolor: "#ffb300" } }}>View</Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  {["Trans. Date", "Trans. No", "Receipt No", "Pay Mode", "Amount", "Bookings", "Allotted", "Not Allotted", "User Name", "Saved At", "Action"].map((h) => (
                    <TableCell key={h} sx={head}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={11} sx={{ ...cell, py: 4 }}><CircularProgress size={24} sx={{ color: "#ffd700" }} /></TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={11} sx={{ ...cell, py: 4, color: "#8faac8" }}>No credit clearances in the selected dates. Click + NEW to add one.</TableCell></TableRow>
                ) : rows.map((r) => (
                  <TableRow key={r.id} sx={{ "&:hover td": { bgcolor: "rgba(255, 0, 0, 0.12)" } }}>
                    <TableCell sx={cell}>{fmtDate(r.trans_date)}</TableCell>
                    <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.trans_no}</TableCell>
                    <TableCell sx={cell}>{r.receipt_no}</TableCell>
                    <TableCell sx={cell}>{r.pay_mode}</TableCell>
                    <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.amount)}</TableCell>
                    <TableCell sx={cell}>{r.bookings}</TableCell>
                    <TableCell sx={{ ...cell, textAlign: "right", color: "#4caf50" }}>{money(r.total_paid)}</TableCell>
                    <TableCell sx={{ ...cell, textAlign: "right", color: num(r.unallocated) > 0 ? "#ffa726" : "#fff" }}>{money(r.unallocated)}</TableCell>
                    <TableCell sx={cell}>{r.user_name}</TableCell>
                    <TableCell sx={cell}>{r.saved_at ? dayjs(r.saved_at).format("DD-MM-YYYY hh:mm A") : ""}</TableCell>
                    <TableCell sx={cell}>
                      <Button onClick={() => setViewing(r)} sx={{ ...smallBtn, color: "#000", bgcolor: "#ffc107", mr: 0.5, "&:hover": { bgcolor: "#ffb300" } }}>View</Button>
                      <Button onClick={() => remove(r)} sx={{ ...smallBtn, color: "#fff", bgcolor: "#c62828", "&:hover": { bgcolor: "#a51f1f" } }}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      </Box>

      {/* Report → View: the stay's details and commission split */}
      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { bgcolor: "#111c31", border: "1px solid #3a4a6b" } }}>
        {detail && (
          <>
            <DialogTitle sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "15px", bgcolor: "#000", py: 1 }}>
              Room {detail.room_number} · {detail.booking_id}
            </DialogTitle>
            <DialogContent sx={{ pt: "12px !important" }}>
              <DetailLine k="Invoice No" v={detail.invoice_no || "-"} />
              <DetailLine k="Room No" v={detail.room_number} />
              <DetailLine k="Booking Name / Ph No" v={`${detail.booking_guest_name || ""} ${detail.booking_phone_no || ""}`} />
              <DetailLine k="Check In Name / Ph No" v={`${detail.check_in_guest_name || ""} ${detail.guest_phone_no || ""}`} />
              <DetailLine k="Company Name" v={detail.company_name} />
              <DetailLine k="Booking ID" v={detail.booking_id} />
              <DetailLine k="Booking Type" v={detail.stay_type} />
              <DetailLine k="Room Type" v={detail.room_category} />
              <DetailLine k="Check In Dt" v={`${fmtDate(detail.check_in_date)} / ${fmtTime(detail.check_in_time)}`} />
              <DetailLine k="Check Out Dt" v={`${fmtDate(detail.check_out_date)} / ${fmtTime(detail.check_out_time)}`} />
              <DetailLine k="Pax" v={detail.pax} />
              <DetailLine k="Food Plan" v={detail.food_plan} />
              <DetailLine k="Reference" v={detail.reference} />
              <DetailLine k="Remark" v={detail.remarks} />
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3, mt: 1.5, pt: 1.5, borderTop: "1px solid #3a4a6b" }}>
                <Box sx={{ flex: "1 1 260px" }}>
                  <DetailLine k="Room Charge" v={money(detail.room_charge)} />
                  <DetailLine k="No of Nights" v={detail.nights} />
                  <DetailLine k="Total Room Charge" v={money(detail.r_charges)} />
                  <DetailLine k="Tax" v={money(detail.tax)} />
                  <DetailLine k="Gross Amount" v={money(detail.gross_amount)} red />
                  <DetailLine k="Commission" v={money(detail.total_commission)} />
                  <DetailLine k="Advance / Pay @ Hotel" v={money(detail.advance)} />
                  <DetailLine k="Balance / Commission" v={money(detail.balance)} red />
                </Box>
                <Box sx={{ flex: "0 1 200px" }}>
                  <CommLine k="Percentage" v={`${num(detail.comm_per)}%`} />
                  <CommLine k="Commission" v={money(detail.commission)} />
                  <CommLine k="GST 18%" v={money(detail.gst18)} />
                  <CommLine k="TCS 0.5%" v={money(detail.tcs05)} />
                  <CommLine k="TCS 0.1%" v={money(detail.tcs01)} />
                  <CommLine k="T-Commission" v={money(detail.total_commission)} red />
                  <Box sx={{ mt: 1.5, pt: 1, borderTop: "1px dashed #3a4a6b" }}>
                    <CommLine k="OTA Pending" v={money(detail.ota_pending)} />
                    <CommLine k="OTA Payment" v={money(detail.ota_payment)} />
                    <CommLine k="Balance" v={money(detail.ota_balance)} red />
                  </Box>
                </Box>
              </Box>
              {detail.payments?.length > 0 && (
                <Box sx={{ mt: 1.5, pt: 1, borderTop: "1px solid #3a4a6b" }}>
                  <Typography sx={{ color: "#ffa726", fontSize: "12px", mb: 0.5 }}>Payments received</Typography>
                  {detail.payments.map((p, i) => (
                    <Typography key={i} sx={{ color: "#fff", fontSize: "12px" }}>
                      {p.receipt_no} · Trans No {p.trans_no || "-"} · {fmtDate(p.trans_date)} · {p.pay_mode} · {money(p.receipt_amt)} (of {money(p.trans_total)}) · {p.user_name}
                    </Typography>
                  ))}
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ bgcolor: "#0b1120" }}>
              <Button variant="contained" onClick={() => setDetail(null)} sx={tealBtn}>CLOSE</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Transactions → View: a saved transfer's bookings with the balance before / after and the balance now */}
      <Dialog open={!!viewing} onClose={() => setViewing(null)} maxWidth="lg" fullWidth
        PaperProps={{ sx: { bgcolor: "#111c31", border: "1px solid #1c2b4d" } }}>
        {viewing && (
          <>
            <DialogTitle sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "15px", bgcolor: "#000" }}>
              {viewing.receipt_no} · Trans. No {viewing.trans_no || "-"} · {fmtDate(viewing.trans_date)} · {viewing.pay_mode} · Amount {money(viewing.amount)}
            </DialogTitle>
            <DialogContent sx={{ p: 0 }}>
              <TableContainer sx={{ maxHeight: "60vh", overflowX: "auto" }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      {["Receipt No", "Room No", "Company Name", "Booking Guest Name", "Booking ID", "Gross Amt", "Advance", "Balance", "OTA Pay", "Remaining", "Balance Now"].map((h) => (
                        <TableCell key={h} sx={head}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {viewing.items.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell sx={cell}>{i.receipt_no}</TableCell>
                        <TableCell sx={{ ...cell, fontWeight: "bold" }}>{i.room_number}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.company_name}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.guest_name}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.booking_id}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(i.gross_amount)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(i.advance_amount)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(i.balance_before)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right", color: "#4caf50", fontWeight: "bold" }}>{money(i.paid_amount)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right" }}>{money(i.balance_after)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right", color: num(i.current_balance) > 0 ? "#ff5252" : "#fff", fontWeight: "bold" }}>{money(i.current_balance)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={8} sx={{ ...cell, textAlign: "right", color: "#8faac8" }}>Total OTA Pay</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#4caf50", fontWeight: "bold" }}>{money(viewing.total_paid)}</TableCell>
                      <TableCell colSpan={2} sx={{ ...cell, textAlign: "left", color: "#ffa726" }}>Not Allotted: {money(viewing.unallocated)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
            </DialogContent>
            <DialogActions sx={{ bgcolor: "#0b1120" }}>
              <Button variant="contained" onClick={() => setViewing(null)} sx={tealBtn}>CLOSE</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* NEW: Credit Receipts Page */}
      <Dialog open={open} onClose={() => !saving && setOpen(false)} maxWidth="lg" fullWidth
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: "#e0e6f0", border: PANEL_BORDER, borderRadius: 0 } }}>
        <Box sx={{ ...headBar, py: 0.8, px: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography sx={{ color: "#fff", fontSize: "15px", fontWeight: 500 }}>Credit Receipts Page</Typography>
          <Box onClick={() => !saving && setOpen(false)} sx={{ cursor: "pointer", color: "#fff", fontSize: "18px", lineHeight: 1, "&:hover": { color: "#ff5555" } }}>✕</Box>
        </Box>
        <DialogContent sx={{ pt: "16px !important" }}>
          <Box component="fieldset" sx={{ ...fSet, mb: 2.5 }}>
            <Box component="legend" sx={fLeg}>Transferred Details</Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Amount:</Typography>
                <TextField size="small" type="number" value={form.amount} autoFocus
                  InputProps={{ readOnly: !!existingTrans }}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })} sx={{ ...fInput, width: "130px" }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Trans. Date:</Typography>
                <TextField size="small" type="date" value={form.trans_date}
                  InputProps={{ readOnly: !!existingTrans }}
                  onChange={(e) => setForm({ ...form, trans_date: e.target.value })} sx={{ ...fInput, width: "150px" }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Trans. No:</Typography>
                <TextField size="small" value={form.trans_no}
                  onChange={(e) => {
                    setForm({ ...form, trans_no: e.target.value });
                    // a different Trans. No is a new transfer again
                    if (existingTrans && e.target.value.trim() !== existingTrans.trans_no) {
                      setExistingTrans(null);
                      setForm((f) => ({ ...f, amount: "" }));
                    }
                  }}
                  onBlur={lookupTransNo}
                  onKeyDown={(e) => { if (e.key === "Enter") lookupTransNo(); }}
                  sx={{ ...fInput, width: "180px" }} />
                {lookingUp && <CircularProgress size={14} sx={{ color: "#ffd700" }} />}
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Pay Mode:</Typography>
                <Select size="small" value={form.pay_mode} displayEmpty disabled={!!existingTrans} onChange={(e) => setForm({ ...form, pay_mode: e.target.value })} sx={{ ...fInput, width: "110px" }}>
                  <MenuItem value="" disabled><em>SELECT</em></MenuItem>
                  {PAY_MODES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                </Select>
              </Box>
            </Box>

            {/* Already saved Trans. No: where its amount went and what is left */}
            {existingTrans && (
              <Box sx={{ mt: 1.5, border: "1px dashed #ffa726", borderRadius: "4px", p: 1 }}>
                <Typography sx={{ color: "#ffa726", fontSize: "12px", fontWeight: "bold", mb: 0.5 }}>
                  {existingTrans.receipt_no} · Trans. No {existingTrans.trans_no || "-"} · Amount {money(existingTrans.amount)} ·
                  Allotted {money(existingTrans.total_paid)} · Remaining {money(existingTrans.remaining)}
                </Typography>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {["Room No", "Booking ID", "Booking Guest Name", "Company Name", "Allotted (OTA Pay)", "Booking Balance Now"].map((h) => (
                        <TableCell key={h} sx={{ ...dHead, py: 0.25 }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {existingTrans.items.map((i, idx) => (
                      <TableRow key={idx}>
                        <TableCell sx={{ ...cell, fontWeight: "bold" }}>{i.room_number}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.booking_id}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.guest_name}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "left" }}>{i.company_name}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right", color: "#4caf50", fontWeight: "bold" }}>{money(i.paid_amount)}</TableCell>
                        <TableCell sx={{ ...cell, textAlign: "right", color: num(i.current_balance) > 0 ? "#ff5252" : "#fff" }}>{money(i.current_balance)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}
          </Box>

          <Box component="fieldset" sx={fSet}>
            <Box component="legend" sx={fLeg}>Payable Details</Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Booking ID:</Typography>
                <TextField size="small" value={bookingQ} placeholder="e.g. 0189777576"
                  onChange={(e) => setBookingQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") showBooking(); }}
                  sx={{ ...fInput, width: "200px" }} />
                <Button onClick={showBooking} disabled={searching} sx={{ ...glassBtn("#00be0d", "30px"), minWidth: 70 }}>
                  {searching ? <CircularProgress size={14} sx={{ color: "#fff" }} /> : "SHOW"}
                </Button>
              </Box>
              {/* Credit Company: SHOW adds all its credit bookings that still have a balance */}
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Credit Company Name:</Typography>
                <Select size="small" value={formCompany} displayEmpty onChange={(e) => setFormCompany(e.target.value)}
                  sx={{ ...fInput, width: "220px" }}
                  MenuProps={{ PaperProps: { sx: { bgcolor: "#1a2635", color: "#fff", maxHeight: 320 } } }}>
                  <MenuItem value="" disabled>Select Company</MenuItem>
                  {formCompanies.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                </Select>
                <Button onClick={showCompany} disabled={loadingCompany} sx={{ ...glassBtn("#00be0d", "30px"), minWidth: 70 }}>
                  {loadingCompany ? <CircularProgress size={14} sx={{ color: "#fff" }} /> : "SHOW"}
                </Button>
              </Box>
            </Box>

            {matches.length > 0 && (
              <Box sx={{ border: "1px dashed #ffc107", borderRadius: "4px", p: 1, mb: 1.5 }}>
                <Typography sx={{ color: "#ffc107", fontSize: "12px", mb: 0.5 }}>Several bookings match — click ADD on the right one:</Typography>
                {matches.map((m) => (
                  <Box key={m.check_in_id} sx={{ display: "flex", alignItems: "center", gap: 2, py: 0.25 }}>
                    <Typography sx={{ color: "#fff", fontSize: "12px", flex: 1 }}>
                      {m.booking_id} · Room {m.room_number} · {m.guest_name} · Balance {money(m.balance)}
                    </Typography>
                    <Button onClick={() => addRows(matches.filter((x) => x.booking_id === m.booking_id))}
                      sx={{ ...glassBtn("#ffc107", "24px"), minWidth: 56 }}>
                      ADD
                    </Button>
                  </Box>
                ))}
              </Box>
            )}

            <TableContainer sx={{ border: "1px solid #3a4a6b", minHeight: "240px", maxHeight: "45vh", overflowX: "auto" }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    {["Room No", "Company Name", "Booking Guest Name", "Booking ID", "Gross Amt", "Commission", "Advance", "Pending", "Payment", "Balance", "OTA Pay", ""].map((h, i) => (
                      <TableCell key={i} sx={{ ...dHead }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow><TableCell colSpan={12} sx={{ ...cell, py: 4, color: "#8faac8" }}>Enter a Booking ID and click SHOW to add it.</TableCell></TableRow>
                  ) : items.map((r) => (
                    <TableRow key={r.check_in_id}>
                      <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_number}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.company_name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.guest_name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.booking_id}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.gross_amount)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right" }}>
                        {money(r.commission)}
                        {num(r.comm_per) > 0 && <div style={{ color: "#8faac8", fontSize: "10px" }}>{num(r.comm_per)}% + GST/TCS</div>}
                      </TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#4fc3f7" }}>{money(r.advance_amount)}</TableCell>
                      {/* Pending = what the OTA owes; Payment = already received by earlier transfers */}
                      <TableCell sx={{ ...cell, textAlign: "right", fontWeight: "bold" }}>{money(r.pending ?? r.credit_amount)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#4fc3f7" }}>{money(r.cleared_amount)}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", color: "#ff5252", py: 0 }}>
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 0.5 }}>
                          {/* remaining after this OTA Pay (the due before it shown small) */}
                          <Box sx={{ textAlign: "right", lineHeight: 1.1 }}>
                            <div>{money(num(r.balance) - num(r.ota_pay))}</div>
                            {num(r.ota_pay) > 0 && (
                              <div style={{ color: "#8faac8", fontSize: "10px" }}>of {money(r.balance)}</div>
                            )}
                          </Box>
                          {/* tick → OTA Pay = full balance; untick → clear */}
                          <Checkbox size="small"
                            checked={r.ota_pay !== "" && Math.abs(num(r.ota_pay) - num(r.balance)) < 0.005}
                            onChange={(e) => setOtaPay(r.check_in_id, e.target.checked ? num(r.balance).toFixed(2) : "")}
                            sx={{ p: 0.25, color: "#8faac8", "&.Mui-checked": { color: "#4caf50" } }} />
                        </Box>
                      </TableCell>
                      <TableCell sx={{ ...cell, p: 0.25 }}>
                        <TextField size="small" type="number" value={r.ota_pay}
                          onChange={(e) => setOtaPay(r.check_in_id, e.target.value)}
                          sx={{ ...fInput, width: "100px", "& input": { textAlign: "right" } }} />
                      </TableCell>
                      <TableCell sx={{ ...cell, p: 0 }}>
                        <IconButton size="small" onClick={() => removeItem(r.check_in_id)} sx={{ color: "#ff5252" }}>
                          <CloseIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3, justifyContent: "flex-end", alignItems: "center", mt: 1.5 }}>
              <Typography sx={{ ...fLbl, color: unallocated < -0.009 ? "#ff5252" : "#ffa726" }}>
                {unallocated < -0.009 ? `Over by ${money(-unallocated)}` : `Not Allotted: ${money(unallocated)}`}
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Total Balance Amt</Typography>
                <TextField size="small" value={money(totalBalance)} InputProps={{ readOnly: true }} sx={{ ...fInput, width: "120px", "& input": { textAlign: "right" } }} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography sx={fLbl}>Total Payable Amt</Typography>
                <TextField size="small" value={money(totalPayable)} InputProps={{ readOnly: true }} sx={{ ...fInput, width: "120px", "& input": { textAlign: "right" } }} />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", gap: 2, px: 3, pb: 2, borderTop: PANEL_BORDER, pt: 1.5 }}>
          <Button onClick={() => setOpen(false)} disabled={saving} sx={{ ...glassBtn("#ff0000", "34px"), minWidth: 110 }}>CLOSE</Button>
          <Button onClick={save} disabled={saving} sx={{ ...glassBtn("#00be0d", "34px"), minWidth: 110 }}>
            {saving ? <CircularProgress size={14} sx={{ color: "#fff" }} /> : "SAVE"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
