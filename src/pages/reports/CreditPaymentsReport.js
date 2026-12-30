import React, { useEffect, useState } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, Select, MenuItem,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

// Credit & Payments Clear Report: every credit booking (room) with Gross / Advance / Commission / OTA Pay
// (what the OTA owes) / Payments (received through Credit Clearance) / Balance. View lists the booking's
// credit clearance transactions.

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
};
const head = {
  bgcolor: "#0b3d63 !important", color: "#fff", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 1.5,
};
const cell = { color: "#fff", fontSize: "11px", fontWeight: 500, border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.5 };
const right = { ...cell, textAlign: "right" };
const totalCell = { ...right, fontWeight: "bold", bgcolor: "#0d2a45 !important", position: "sticky", bottom: 0 };
const num = (v) => parseFloat(v || 0) || 0;
const money = (v) => num(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dash = (v) => (num(v) ? money(v) : "-");
const fmtDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");
const greenBtn = { bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#1e7e34" } };
const tealBtn = { bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px", "&:hover": { bgcolor: "#006666" } };

const HEADS = [
  "Room No", "Guest Name", "Phone No", "Booking ID", "No of Rooms", "No of Persons", "Ch-In Dt - Ch-Out Dt",
  "Gross Amt", "Advance", "Commission", "OTA Pay", "Payments", "Balance", "Details",
];

export default function CreditPaymentsReport() {
  const navigate = useNavigate();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("ALL");
  const [company, setCompany] = useState("ALL");
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [loading, setLoading] = useState(false);
  const [viewing, setViewing] = useState(null);

  const fetchReport = async (comp = company, st = status) => {
    setLoading(true);
    try {
      const params = { status: st, company: comp };
      if (from) params.from = from;
      if (to) params.to = to;
      if (search.trim()) params.search = search.trim();
      const res = await api.get("api/credit-clearances/payments-report", params, true);
      setRows(res?.data?.data || []);
      setTotals(res?.data?.totals || {});
      setCompanies(res?.data?.companies || []);
    } catch (e) {
      toast.error("Failed to load the Credit & Payments Clear Report");
      setRows([]);
      setTotals({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = () => {
    if (rows.length === 0) return toast.info("No rows to export");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [HEADS.slice(0, -1).map(esc).join(",")];
    rows.forEach((r) => {
      lines.push([
        r.room_number, r.guest_name, r.phone_no, r.booking_id, r.no_of_rooms, r.no_of_persons,
        `${fmtDate(r.check_in_date)} - ${fmtDate(r.check_out_date)}`, num(r.gross_amount).toFixed(2), num(r.advance).toFixed(2),
        num(r.commission).toFixed(2), num(r.ota_pay).toFixed(2), num(r.payments).toFixed(2), num(r.balance).toFixed(2),
      ].map(esc).join(","));
    });
    lines.push(["TOTAL", "", "", "", "", "", "", num(totals.gross).toFixed(2), num(totals.advance).toFixed(2),
      num(totals.commission).toFixed(2), num(totals.ota_pay).toFixed(2), num(totals.payments).toFixed(2),
      num(totals.balance).toFixed(2)].map(esc).join(","));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `credit_payments_clear_report_${dayjs().format("YYYY-MM-DD")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const txTotal = (viewing?.transactions || []).reduce((s, t) => s + num(t.paid_amount), 0);

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", p: 1 }}>
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Credit &amp; Payments Clear Report
          </Typography>
        </Box>
      </Box>

      {/* Filters */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, mb: 1.5, borderRadius: "8px", border: "1px solid #1c2b4d" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Ch-Out From:</Typography>
            <TextField type="date" size="small" value={from} onChange={(e) => setFrom(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>To:</Typography>
            <TextField type="date" size="small" value={to} onChange={(e) => setTo(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Credit Company:</Typography>
            <Select size="small" value={company} onChange={(e) => { setCompany(e.target.value); fetchReport(e.target.value); }}
              sx={{ ...darkInputStyle, width: "170px" }}>
              <MenuItem value="ALL">ALL</MenuItem>
              {companies.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </Select>
          </Box>
          <Select size="small" value={status} onChange={(e) => { setStatus(e.target.value); fetchReport(company, e.target.value); }}
            sx={{ ...darkInputStyle, width: "130px" }}>
            <MenuItem value="ALL">ALL</MenuItem>
            <MenuItem value="PENDING">BALANCE PENDING</MenuItem>
            <MenuItem value="CLEARED">FULLY CLEARED</MenuItem>
          </Select>
          <TextField size="small" value={search} placeholder="Booking ID / Guest / Room / Phone / Trans No"
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") fetchReport(); }}
            sx={{ ...darkInputStyle, width: "260px" }} />
          <Button variant="contained" onClick={() => fetchReport()} disabled={loading} sx={greenBtn}>SHOW</Button>
          <Button variant="contained" onClick={exportCsv} sx={{ ...greenBtn, bgcolor: "#2e7d32" }}>EXCEL</Button>
          <Button variant="contained" onClick={() => navigate("/room-master")} sx={tealBtn}>CLOSE</Button>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 4, mt: 1.5 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Bookings: <b style={{ color: "#fff" }}>{rows.length}</b></Typography>
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>OTA Pay: <b style={{ color: "#fff" }}>{money(totals.ota_pay)}</b></Typography>
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Payments: <b style={{ color: "#4caf50" }}>{money(totals.payments)}</b></Typography>
          <Typography sx={{ color: "#8faac8", fontSize: "13px" }}>Balance: <b style={{ color: "#ff5252" }}>{money(totals.balance)}</b></Typography>
        </Box>
      </Box>

      {/* Report */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <TableContainer sx={{ maxHeight: "calc(100vh - 260px)", overflowX: "auto" }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>{HEADS.map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={HEADS.length} sx={{ ...cell, py: 4 }}><CircularProgress size={24} sx={{ color: "#ffd700" }} /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={HEADS.length} sx={{ ...cell, py: 4, color: "#8faac8" }}>No credit bookings found.</TableCell></TableRow>
              ) : (
                <>
                  {rows.map((r) => (
                    <TableRow key={r.check_in_id} sx={{ "&:hover": { bgcolor: "#16233d" } }}>
                      <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.room_number}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.guest_name}</TableCell>
                      <TableCell sx={cell}>{r.phone_no}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.booking_id}</TableCell>
                      <TableCell sx={cell}>{r.no_of_rooms}</TableCell>
                      <TableCell sx={cell}>{r.no_of_persons}</TableCell>
                      <TableCell sx={cell}>{fmtDate(r.check_in_date)} - {fmtDate(r.check_out_date)}</TableCell>
                      <TableCell sx={right}>{money(r.gross_amount)}</TableCell>
                      <TableCell sx={{ ...right, color: "#4fc3f7" }}>{dash(r.advance)}</TableCell>
                      <TableCell sx={right}>{dash(r.commission)}</TableCell>
                      <TableCell sx={{ ...right, fontWeight: "bold" }}>{money(r.ota_pay)}</TableCell>
                      <TableCell sx={{ ...right, color: "#4caf50" }}>{dash(r.payments)}</TableCell>
                      <TableCell sx={{ ...right, color: num(r.balance) > 0.009 ? "#ff5252" : "#4caf50", fontWeight: "bold" }}>{money(r.balance)}</TableCell>
                      <TableCell sx={{ ...cell, p: 0.25 }}>
                        <Button size="small" variant="contained" onClick={() => setViewing(r)}
                          sx={{ minWidth: 0, px: 1.5, py: 0, height: 22, fontSize: "10px", fontWeight: "bold", bgcolor: "#5bc0de", color: "#000", "&:hover": { bgcolor: "#46b8da" } }}>
                          VIEW{r.transactions?.length ? ` (${r.transactions.length})` : ""}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={7} sx={{ ...totalCell, textAlign: "right" }}>TOTAL</TableCell>
                    <TableCell sx={totalCell}>{money(totals.gross)}</TableCell>
                    <TableCell sx={totalCell}>{money(totals.advance)}</TableCell>
                    <TableCell sx={totalCell}>{money(totals.commission)}</TableCell>
                    <TableCell sx={totalCell}>{money(totals.ota_pay)}</TableCell>
                    <TableCell sx={{ ...totalCell, color: "#4caf50" }}>{money(totals.payments)}</TableCell>
                    <TableCell sx={{ ...totalCell, color: "#ff5252" }}>{money(totals.balance)}</TableCell>
                    <TableCell sx={totalCell} />
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* View: the booking's credit clearance transactions */}
      <Dialog open={!!viewing} onClose={() => setViewing(null)} maxWidth="lg" fullWidth
        PaperProps={{ sx: { bgcolor: "#0f1a2e", color: "#fff", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ bgcolor: "#13233f", fontSize: "15px", fontWeight: "bold" }}>
          Credit Clearance Transactions — Room {viewing?.room_number} · {viewing?.booking_id}
        </DialogTitle>
        <DialogContent sx={{ pt: "16px !important" }}>
          {viewing && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3, mb: 2 }}>
              {[
                ["Guest", viewing.guest_name],
                ["Company", viewing.company_name],
                ["Stay", `${fmtDate(viewing.check_in_date)} - ${fmtDate(viewing.check_out_date)}`],
                ["Gross", money(viewing.gross_amount)],
                ["Advance", money(viewing.advance)],
                ["Commission", `${money(viewing.commission)}${num(viewing.comm_per) ? ` (${num(viewing.comm_per)}% + GST/TCS)` : ""}`],
                ["OTA Pay", money(viewing.ota_pay)],
                ["Payments", money(viewing.payments)],
                ["Balance", money(viewing.balance)],
              ].map(([k, v]) => (
                <Box key={k}>
                  <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>{k}</Typography>
                  <Typography sx={{ fontSize: "13px", fontWeight: "bold", color: k === "Balance" && num(viewing.balance) > 0.009 ? "#ff5252" : "#fff" }}>{v}</Typography>
                </Box>
              ))}
            </Box>
          )}
          <TableContainer sx={{ border: "1px solid #3a4a6b" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {["#", "Receipt No", "Trans No", "Trans Date", "Pay Mode", "Balance Before", "Paid Amount", "Balance After", "Trans Total Amt", "User Name", "Saved At"].map((h) => (
                    <TableCell key={h} sx={head}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {(viewing?.transactions || []).length === 0 ? (
                  <TableRow><TableCell colSpan={11} sx={{ ...cell, py: 3, color: "#8faac8" }}>No credit clearance received for this booking yet.</TableCell></TableRow>
                ) : (
                  <>
                    {viewing.transactions.map((t, i) => (
                      <TableRow key={t.id}>
                        <TableCell sx={cell}>{i + 1}</TableCell>
                        <TableCell sx={{ ...cell, color: "#ffd700" }}>{t.receipt_no}</TableCell>
                        <TableCell sx={cell}>{t.trans_no}</TableCell>
                        <TableCell sx={cell}>{fmtDate(t.trans_date)}</TableCell>
                        <TableCell sx={cell}>{t.pay_mode}</TableCell>
                        <TableCell sx={right}>{money(t.balance_before)}</TableCell>
                        <TableCell sx={{ ...right, color: "#4caf50", fontWeight: "bold" }}>{money(t.paid_amount)}</TableCell>
                        <TableCell sx={{ ...right, color: "#ff5252" }}>{money(t.balance_after)}</TableCell>
                        <TableCell sx={right}>{money(t.trans_total)}</TableCell>
                        <TableCell sx={cell}>{t.user_name}</TableCell>
                        <TableCell sx={cell}>{t.saved_at ? dayjs(t.saved_at).format("DD-MM-YYYY hh:mm A") : ""}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={6} sx={{ ...cell, textAlign: "right", fontWeight: "bold" }}>TOTAL PAID</TableCell>
                      <TableCell sx={{ ...right, color: "#4caf50", fontWeight: "bold" }}>{money(txTotal)}</TableCell>
                      <TableCell colSpan={4} sx={cell} />
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions sx={{ bgcolor: "#13233f" }}>
          <Button variant="contained" onClick={() => setViewing(null)} sx={tealBtn}>CLOSE</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
