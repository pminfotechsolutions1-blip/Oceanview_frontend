import React, { useState, useEffect, useCallback } from "react";
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Button, CircularProgress, Dialog, DialogContent, DialogActions
} from "@mui/material";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

// Same look as the Low Price Data Report
const tableHeaderStyle = {
  bgcolor: "#0b1120",
  color: "#00d7d7",
  fontSize: "11px",
  fontWeight: "bold",
  border: "1px solid #1c2b4d",
  textAlign: "center",
  whiteSpace: "nowrap",
  py: 1,
  px: 2
};

const cellStyle = {
  color: "#fff",
  fontSize: "11px",
  fontWeight: "500",
  border: "1px solid #1c2b4d",
  textAlign: "center",
  whiteSpace: "nowrap",
  py: 0.5,
};

const totalCellStyle = { ...cellStyle, fontWeight: "bold", fontSize: "12px", bgcolor: "#0b1120" };
const BALANCE_RED = "#ff5c5c";

const tableScrollSx = {
  '&::-webkit-scrollbar': { height: '8px', width: '8px' },
  '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
  '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
  bgcolor: "#111c31 !important"
};

const money = (v) => {
  const n = parseFloat(v || 0);
  return isNaN(n) ? "0.00" : n.toFixed(2);
};
// "-" for an empty additional amount
const moneyOrDash = (v) => (parseFloat(v || 0) > 0 ? money(v) : "-");

export default function PresentRoomsPendingReport() {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [selectedRow, setSelectedRow] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewRow, setViewRow] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("api/reports/present-rooms-pending");
      const payload = res?.data || res || {};
      setRows(Array.isArray(payload.data) ? payload.data : []);
      setSummary(payload.summary || {});
    } catch (e) {
      toast.error("Failed to fetch present rooms amount pending list");
      setRows([]);
      setSummary({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const term = searchTerm.trim().toLowerCase();
  const data = term
    ? rows.filter((r) => [r.room_no, r.company_name, r.booking_id, r.guest_name]
        .some((v) => String(v || "").toLowerCase().includes(term)))
    : rows;
  // Totals follow the search; without a search they are the backend totals
  const totals = term
    ? ["gross_amt", "addi_amt", "total_amt", "payments", "balance"].reduce((acc, k) => {
        acc[k] = data.reduce((s, r) => s + parseFloat(r[k] || 0), 0);
        return acc;
      }, {})
    : summary;

  return (
    <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 1 }}>
      {/* Header Filter Bar */}
      <Box sx={{
        bgcolor: "#111c31", p: 1.5, mb: 1.5, borderRadius: "6px", border: "1px solid #1c2b4d",
        display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap"
      }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexGrow: 1, maxWidth: "450px" }}>
          <input
            placeholder="Search Room No / Guest Name / Company / Booking ID"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              backgroundColor: "#1a2035",
              color: "#fff",
              border: "1px solid #3a4a6b",
              borderRadius: "4px",
              padding: "6px 12px",
              fontSize: "13px",
              outline: "none",
              width: "100%"
            }}
          />
        </Box>
      </Box>

      {/* Main Table */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <Box sx={{ py: 1.5, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#E040FB", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            PRESENT ROOMS AMOUNT PENDING LIST
          </Typography>
        </Box>

        <TableContainer sx={{ maxHeight: "calc(100vh - 160px)", ...tableScrollSx }}>
          <Table size="small" stickyHeader sx={{ minWidth: "100%", bgcolor: "#111c31 !important" }}>
            <TableHead>
              <TableRow>
                {["Room No", "Company Name", "Booking Id", "Guest Name", "Booking Type", "Room Type", "Check In Dt",
                  "Check Out Dt", "Nights", "Gross Amt", "Addi Amt", "Total Amt", "Payments", "Balance", "Actions"].map((h) => (
                  <TableCell key={h} sx={tableHeaderStyle}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#111c31 !important" }}>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={15} align="center" sx={{ py: 10 }}>
                    <CircularProgress color="inherit" />
                    <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading Present Rooms Amount Pending List...</Typography>
                  </TableCell>
                </TableRow>
              ) : data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={15} align="left" sx={{ py: 5, pl: '40vw', color: "#8faac8" }}>No pending amounts</TableCell>
                </TableRow>
              ) : data.map((r, idx) => (
                <TableRow
                  key={r.check_in_id}
                  hover
                  onClick={() => setSelectedRow(idx)}
                  onDoubleClick={() => setViewRow(r)}
                  sx={{
                    '& td': { transition: 'background 0.25s ease' },
                    '&:hover td': { bgcolor: 'rgba(224, 64, 251, 0.15)' },
                    ...(selectedRow === idx ? {
                      '& td': {
                        bgcolor: '#FF4D4D !important',
                        color: '#FFFFFF !important',
                        fontWeight: 'bold',
                        transition: 'background 0.25s ease',
                      },
                      '& td:last-child': {
                        bgcolor: '#FF3333 !important',
                      }
                    } : {}),
                    cursor: 'pointer',
                  }}
                >
                  <TableCell sx={cellStyle}>{r.room_no}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{r.company_name}</TableCell>
                  <TableCell sx={cellStyle}>{r.booking_id}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{r.guest_name}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{r.booking_type}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{r.room_type}</TableCell>
                  <TableCell sx={cellStyle}>{r.check_in_date}</TableCell>
                  <TableCell sx={cellStyle}>{r.check_out_date}</TableCell>
                  <TableCell sx={cellStyle}>{r.nights}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{money(r.gross_amt)}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{moneyOrDash(r.addi_amt)}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{money(r.total_amt)}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{money(r.payments)}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right", color: BALANCE_RED, fontWeight: "bold" }}>{money(r.balance)}</TableCell>
                  <TableCell sx={cellStyle}>
                    <Button
                      size="small"
                      onClick={(e) => { e.stopPropagation(); setViewRow(r); }}
                      sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, fontSize: "10px", fontWeight: "bold", minWidth: "auto", px: 1.5, py: 0, height: "22px" }}
                    >
                      VIEW
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!loading && data.length > 0 && (
                <TableRow>
                  <TableCell colSpan={9} sx={{ ...totalCellStyle, textAlign: "right", color: "#00d7d7" }}>
                    TOTAL ({data.length} {data.length === 1 ? "ROOM" : "ROOMS"})
                  </TableCell>
                  <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{money(totals.gross_amt)}</TableCell>
                  <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{moneyOrDash(totals.addi_amt)}</TableCell>
                  <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{money(totals.total_amt)}</TableCell>
                  <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{money(totals.payments)}</TableCell>
                  <TableCell sx={{ ...totalCellStyle, textAlign: "right", color: BALANCE_RED }}>{money(totals.balance)}</TableCell>
                  <TableCell sx={totalCellStyle} />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* View: every payment received for the stay */}
      <Dialog
        open={!!viewRow}
        onClose={() => setViewRow(null)}
        maxWidth="lg"
        fullWidth
        PaperProps={{ sx: { bgcolor: "#111c31", border: "1px solid #1c2b4d", borderRadius: "8px" } }}
      >
        {viewRow && (
          <>
            <Box sx={{ py: 1.5, px: 2, bgcolor: "#000", borderBottom: "1px solid #1c2b4d", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
              <Typography sx={{ color: "#E040FB", fontWeight: "bold", fontSize: "14px", textTransform: "uppercase" }}>Guest Name: {viewRow.guest_name}</Typography>
              <Typography sx={{ color: "#E040FB", fontWeight: "bold", fontSize: "14px", textTransform: "uppercase" }}>Company Name: {viewRow.company_name}</Typography>
              <Typography sx={{ color: "#E040FB", fontWeight: "bold", fontSize: "14px", textTransform: "uppercase" }}>Room No: {viewRow.room_no}</Typography>
            </Box>
            <DialogContent sx={{ p: 0, bgcolor: "#111c31" }}>
              <TableContainer sx={tableScrollSx}>
                <Table size="small" sx={{ minWidth: "100%", bgcolor: "#111c31 !important" }}>
                  <TableHead>
                    <TableRow>
                      {["Gross Amt", "Addi Amt", "Total", "Advance Type", "Amount", "Mode", "Balance", "User Name", "Date & Time"].map((h) => (
                        <TableCell key={h} sx={tableHeaderStyle}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                    {(viewRow.payment_rows.length > 0 ? viewRow.payment_rows : [null]).map((p, i) => (
                      <TableRow key={i}>
                        <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{i === 0 ? money(viewRow.gross_amt) : ""}</TableCell>
                        <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{i === 0 ? moneyOrDash(viewRow.addi_amt) : ""}</TableCell>
                        <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{i === 0 ? money(viewRow.total_amt) : ""}</TableCell>
                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{p ? p.type : "No payments"}</TableCell>
                        <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{p ? money(p.amount) : ""}</TableCell>
                        <TableCell sx={cellStyle}>{p ? p.mode : ""}</TableCell>
                        <TableCell sx={cellStyle} />
                        <TableCell sx={cellStyle}>{p ? p.user_name : ""}</TableCell>
                        <TableCell sx={cellStyle}>{p ? p.date_time : ""}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{money(viewRow.gross_amt)}</TableCell>
                      <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{moneyOrDash(viewRow.addi_amt)}</TableCell>
                      <TableCell sx={{ ...totalCellStyle, textAlign: "right", color: BALANCE_RED }}>{money(viewRow.total_amt)}</TableCell>
                      <TableCell sx={totalCellStyle} />
                      <TableCell sx={{ ...totalCellStyle, textAlign: "right" }}>{money(viewRow.payments)}</TableCell>
                      <TableCell sx={totalCellStyle} />
                      <TableCell sx={{ ...totalCellStyle, textAlign: "right", color: BALANCE_RED }}>{money(viewRow.balance)}</TableCell>
                      <TableCell sx={totalCellStyle} />
                      <TableCell sx={totalCellStyle} />
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
              {Math.abs(parseFloat(viewRow.payments_difference || 0)) >= 0.01 && (
                <Typography sx={{ color: BALANCE_RED, fontSize: "12px", fontWeight: "bold", px: 2, py: 1 }}>
                  Note: the payments listed above add up to {money(viewRow.payments - viewRow.payments_difference)}, but the
                  room's payment total is {money(viewRow.payments)} (difference {money(viewRow.payments_difference)}).
                  Please check this booking's advance entries.
                </Typography>
              )}
            </DialogContent>
            <DialogActions sx={{ bgcolor: "#111c31", borderTop: "1px solid #1c2b4d" }}>
              <Button
                variant="contained"
                size="small"
                onClick={() => setViewRow(null)}
                sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, fontSize: "11px", fontWeight: "bold", px: 2 }}
              >
                CLOSE
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
