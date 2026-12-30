import React, { useEffect, useRef, useState } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, CircularProgress,
  Select, MenuItem, Checkbox, FormControlLabel
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import ReservationSlipDialog from "../../components/common/ReservationSlipDialog";
import { StatusChips, filterByStatusLabel } from "../../components/common/ReservationTable";
import { getStatusMeta } from "../../utils/reservationStatus";

const api = new API();

// Reservation advances paid in the selected dates; clicking one opens its reservation slip.

const darkInputStyle = {
  bgcolor: "transparent",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "28px",
  "& .MuiInputBase-root": { height: "28px", color: "#fff", fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" },
};

const head = {
  bgcolor: "#0b1120 !important", color: "#00d7d7", fontSize: "11px", fontWeight: "bold",
  border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 1.5,
};
const cell = { color: "#fff", fontSize: "11px", fontWeight: 500, border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.5 };
const money = (v) => (parseFloat(v || 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");
const fmtTime = (t) => (t ? dayjs(`2000-01-01 ${t}`).format("hh:mm A") : "");
const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - 3 + i);

export default function ReservationAdvanceDateReport() {
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState(dayjs().startOf("year").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().endOf("year").format("YYYY-MM-DD"));
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [slip, setSlip] = useState(null); // { id: report row, row: reservation } of the open slip
  const slipLoading = useRef(false);
  const [year, setYear] = useState(dayjs().year());
  const [month, setMonth] = useState("ALL"); // "ALL" (whole year) or 0-11

  const [withNoAdvance, setWithNoAdvance] = useState(false); // also list reservations that paid no advance

  const fetchData = async (from = fromDate, to = toDate, noAdvance = withNoAdvance) => {
    setLoading(true);
    try {
      const res = await api.get(`api/reports/reservation-advances?from=${from}&to=${to}${noAdvance ? "&no_advance=1" : ""}`);
      setRows(res?.data?.data || []);
      setStatusFilter("ALL");
    } catch (e) {
      toast.error("Failed to load reservation advances");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // first load with the default dates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Year + Month: the whole month, or the whole year for ALL (fills the start / end dates too)
  const showMonth = (y, m) => {
    const start = dayjs(new Date(y, m === "ALL" ? 0 : m, 1));
    const from = start.format("YYYY-MM-DD");
    const to = start.endOf(m === "ALL" ? "year" : "month").format("YYYY-MM-DD");
    setFromDate(from);
    setToDate(to);
    fetchData(from, to);
  };

  // Same slip (WhatsApp / Download) as Reservations History
  const openSlip = async (r) => {
    if (slipLoading.current) return;
    slipLoading.current = true;
    try {
      const res = await api.get(`api/reservations/${r.reservation_id}`);
      const reservation = res?.data?.data || res?.data;
      if (!reservation?.id) throw new Error("Reservation not found");
      setSlip({ id: r.id, row: { ...reservation, no_of_rooms: r.no_of_rooms } });
    } catch (e) {
      console.error(e);
      toast.error("Could not open the reservation slip");
    } finally {
      slipLoading.current = false;
    }
  };

  // Totals follow the selected status
  const visibleRows = filterByStatusLabel(rows, statusFilter);
  const totals = visibleRows.reduce((acc, r) => {
    const amt = parseFloat(r.paid_amount) || 0;
    const key = ["CASH", "UPI", "CARD"].includes(r.pay_mode) ? r.pay_mode.toLowerCase() : "bank";
    acc[key] += amt;
    acc.total += amt;
    return acc;
  }, { cash: 0, upi: 0, card: 0, bank: 0, total: 0 });

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", p: 1 }}>
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Reservation Advance Data Report
          </Typography>
        </Box>
      </Box>

      {/* Filters + totals */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, mb: 1.5, borderRadius: "8px", border: "1px solid #1c2b4d" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Select Start Date:</Typography>
            <TextField type="date" size="small" value={fromDate} onChange={(e) => setFromDate(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Select End Date:</Typography>
            <TextField type="date" size="small" value={toDate} onChange={(e) => setToDate(e.target.value)} sx={{ ...darkInputStyle, width: "140px" }} />
          </Box>
          <Button variant="contained" onClick={() => fetchData()} disabled={loading}
            sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px" }}>
            SHOW
          </Button>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, bgcolor: "#0b1120", border: "1px solid #3a4a6b", borderRadius: "4px", px: 1, py: 0.3 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>Year:</Typography>
            <Select size="small" value={year} onChange={(e) => { setYear(e.target.value); showMonth(e.target.value, month); }} sx={{ ...darkInputStyle, width: "90px" }}>
              {YEARS.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
            </Select>
            <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>Month:</Typography>
            <Select size="small" value={month} onChange={(e) => { setMonth(e.target.value); showMonth(year, e.target.value); }} sx={{ ...darkInputStyle, width: "160px" }}>
              <MenuItem value="ALL">ALL</MenuItem>
              {MONTHS.map((m, i) => <MenuItem key={m} value={i}>{m}</MenuItem>)}
            </Select>
          </Box>
          <Button variant="contained" onClick={() => navigate("/room-master")}
            sx={{ bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px" }}>
            CLOSE
          </Button>
          <FormControlLabel
            control={
              <Checkbox size="small" checked={withNoAdvance} disabled={loading}
                onChange={(e) => { setWithNoAdvance(e.target.checked); fetchData(fromDate, toDate, e.target.checked); }}
                sx={{ color: "#ffa726", "&.Mui-checked": { color: "#ffa726" }, p: 0, mr: 0.6 }} />
            }
            label={<Typography sx={{ color: "#ffa726", fontSize: "12px", fontWeight: "bold" }}>Show No Advance Reservations</Typography>}
            sx={{ m: 0, border: "1px solid #3a4a6b", borderRadius: "4px", px: 1, height: "28px" }}
          />
          <StatusChips rows={rows} value={statusFilter} onChange={setStatusFilter} />
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 4, mt: 1.5 }}>
          {[["Cash", totals.cash], ["UPI", totals.upi], ["Card", totals.card], ["Bank", totals.bank]].map(([label, v]) => (
            <Typography key={label} sx={{ color: "#8faac8", fontSize: "13px" }}>
              {label}: <b style={{ color: "#fff" }}>{money(v)}</b>
            </Typography>
          ))}
          <Typography sx={{ color: "#ffa726", fontSize: "13px", fontWeight: "bold" }}>Total: {money(totals.total)}</Typography>
        </Box>
      </Box>

      <Typography sx={{ color: "#8faac8", fontSize: "11px", px: 1.5, pb: 0.5 }}>
        Click a reservation to view / share its slip on WhatsApp.
      </Typography>

      {/* Reservation advances */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
          <Typography sx={{ color: "#fff", fontWeight: "bold", fontSize: "13px", px: 1.5, py: 1, bgcolor: "#000" }}>Reservation Advance Report</Typography>
          <TableContainer sx={{ maxHeight: "calc(100vh - 300px)", overflowX: "auto" }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  {["Guest Name", "Booking ID", "Phone Number", "No of Rooms", "Paid Amt", "Pay Mode", "Receipt No", "Paid Date / Time", "User Name", "Status"].map((h) => (
                    <TableCell key={h} sx={head}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={10} sx={{ ...cell, py: 4 }}><CircularProgress size={24} sx={{ color: "#ffd700" }} /></TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={10} sx={{ ...cell, py: 4, color: "#8faac8" }}>No reservation advances in the selected dates.</TableCell></TableRow>
                ) : visibleRows.map((r) => {
                  const isSel = slip?.id === r.id;
                  const meta = getStatusMeta(r.status);
                  return (
                    <TableRow key={r.id} onClick={() => openSlip(r)} sx={isSel ? { cursor: "pointer", "& td": { bgcolor: "rgba(255, 77, 77, 0.35) !important", fontWeight: "bold" } } : { cursor: "pointer", "&:hover td": { bgcolor: "rgba(255, 0, 0, 0.12)" } }}>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.guest_name}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "left" }}>{r.booking_id}</TableCell>
                      <TableCell sx={cell}>{r.phone_no}</TableCell>
                      <TableCell sx={cell}>{r.no_of_rooms}</TableCell>
                      <TableCell sx={{ ...cell, textAlign: "right", ...(r.no_advance ? { color: "#ff6b6b" } : {}) }}>{money(r.paid_amount)}</TableCell>
                      <TableCell sx={cell}>{r.no_advance ? "NO ADVANCE" : r.pay_mode}</TableCell>
                      <TableCell sx={cell}>{r.receipt_no || "-"}</TableCell>
                      <TableCell sx={cell}>{fmtDate(r.date)} {fmtTime(r.time)}</TableCell>
                      <TableCell sx={cell}>{r.user_name}</TableCell>
                      <TableCell sx={cell}>
                        <Box component="span" sx={{ bgcolor: meta.color, color: "#fff", px: 1, py: 0.3, borderRadius: "10px", fontSize: "10px", fontWeight: "bold" }}>
                          {meta.label}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
      </Box>

      <ReservationSlipDialog open={!!slip} row={slip?.row || null} onClose={() => setSlip(null)} />
    </Box>
  );
}
