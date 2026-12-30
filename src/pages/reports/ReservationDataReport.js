import React, { useState, useEffect, useRef } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";
import { bookingAmounts } from "../../utils/reservationStatus";

const api = new API();

const darkInputStyle = {
  bgcolor: "transparent",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "28px",
  "& .MuiInputBase-root": {
    height: "28px",
    color: "#fff",
    fontSize: "12px",
  },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-select": { py: 0.5 }
};

export default function ReservationDataReport() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [selectedRow, setSelectedRow] = useState(null);

  // Filters
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [status, setStatus] = useState("Confirmed");
  // Checked-Out rows are listed by their actual checkout day, so that day is shown as the Check Out date
  const [shownDate, setShownDate] = useState(date);
  const isCheckedOut = (row) => String(row.status || "").toUpperCase() === "CHECKED-OUT";

  // Loads on open and whenever the date / status changes; SHOW reloads
  const lastRequest = useRef(0);
  useEffect(() => {
    if (date) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, status]);

  const fetchData = async () => {
    const requestNo = ++lastRequest.current;
    setSelectedRow(null);
    try {
      let queryUrl = `api/reservations?date=${date}&status=${status}`;
      const res = await api.get(queryUrl);
      if (requestNo !== lastRequest.current) return; // a newer selection is loading
      const rows = res?.data?.data || res?.data || [];
      // A multi-room No Show is one reservation; show one row per room with its share of the amounts
      // (the last room takes the rounding remainder so the rows add up to the booking total)
      const expanded = [];
      (Array.isArray(rows) ? rows : []).forEach(row => {
        const rooms = String(row.room_number || "").split(",").map(r => r.trim()).filter(Boolean);
        const isNoShow = String(row.status || "").toUpperCase().replace(/\s+/g, "") === "NOSHOW";
        if (!isNoShow || rooms.length <= 1) {
          const amt = bookingAmounts(row);
          expanded.push({ ...row, total_gross_amt: amt.total, advance_amt: amt.advance });
          return;
        }
        const n = rooms.length;
        const split = (total, i) => {
          const t = parseFloat(total || 0);
          const share = Math.round((t / n) * 100) / 100;
          return i === n - 1 ? Math.round((t - share * (n - 1)) * 100) / 100 : share;
        };
        rooms.forEach((roomNo, i) => {
          expanded.push({
            ...row,
            room_number: roomNo,
            total_gross_amt: split(row.total_gross_amt || row.gross_amount, i),
            gross_amount: undefined,
            advance_amt: split(row.advance_amt || row.advance, i),
            advance: undefined,
          });
        });
      });
      setShownDate(date);
      setData(expanded);
    } catch (e) {
      console.error(e);
      if (requestNo === lastRequest.current) setData([]);
    }
  };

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

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      {/* Header Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Reservation Data Report
          </Typography>
        </Box>
      </Box>

      {/* Filters Section */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Select Date:</Typography>
          <TextField
            type="date"
            size="small"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            sx={{ ...darkInputStyle, width: "130px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }}
          />
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Status:</Typography>
          <Select
            size="small"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            sx={{ ...darkInputStyle, width: "130px" }}
          >
            <MenuItem value="Confirmed">Confirmed</MenuItem>
            <MenuItem value="Cancelled">Cancelled</MenuItem>
            <MenuItem value="No Show">No Show</MenuItem>
            <MenuItem value="Checked-In">Checked-In</MenuItem>
            <MenuItem value="Checked-Out">Checked-Out</MenuItem>
            <MenuItem value="REFUND">REFUND</MenuItem>
          </Select>
        </Box>

        <Button
          variant="contained"
          onClick={fetchData}
          sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "24px", minWidth: "60px" }}
        >
          SHOW
        </Button>

        <Button
          variant="contained"
          onClick={() => navigate("/room-master")}
          sx={{ bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "24px", minWidth: "60px" }}
        >
          CLOSE
        </Button>
      </Box>

      {/* Table Section */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <TableContainer sx={{
          maxHeight: "calc(100vh - 220px)",
          '&::-webkit-scrollbar': { height: '8px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
          overflowX: "auto"
        }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle} align="left">ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Mobile No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Company Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Room No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check In</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check Out</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Room Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Reserved By</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Total Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Advance</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((row, index) => (
                <TableRow
                  key={index}
                  hover
                  onClick={() => setSelectedRow(index)}
                  sx={{
                    '& td': { transition: 'background 0.25s ease' },
                    '&:hover td': { bgcolor: 'rgba(255, 0, 0, 0.15)' },
                    ...(selectedRow === index ? {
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
                   <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.id || row.reservation_id}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>{row.guest_name}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.mobile_no || row.phone_no}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                  {/* No Show: the guest never occupied a room, so no room number */}
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>
                    {String(row.status || "").toUpperCase().replace(/\s+/g, "") === "NOSHOW" ? "-" : (row.room_number || "-")}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{dayjs(row.check_in_date).format("DD-MM-YYYY")}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{dayjs(isCheckedOut(row) ? shownDate : row.check_out_date).format("DD-MM-YYYY")}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.room_type}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>
                    {row.reserved_username || row.reserved_by || row.created_by || row.username || row.user_name || "SESHU"}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>
                    ₹{parseFloat(row.total_gross_amt || row.gross_amount || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right" }}>
                    ₹{parseFloat(row.advance_amt || row.advance || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>
                    {(row.status || "").toUpperCase()}
                  </TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={12} align="center" sx={{ py: 3, color: "#8faac8" }}>
                    No reservation data found for the selected period and status.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}
