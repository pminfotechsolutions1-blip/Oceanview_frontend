import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";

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
  "& .MuiOutlinedInput-notchedOutline": { border: "none" }
};

export default function RefundReport() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [selectedRow, setSelectedRow] = useState(null);

  // Filters
  const [startDate, setStartDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [endDate, setEndDate] = useState(dayjs().format("YYYY-MM-DD"));

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = async () => {
    try {
      let queryUrl = `api/refund-reports?start_date=${startDate}&end_date=${endDate}`;
      const res = await api.get(queryUrl);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error(e);
      setData([]);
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

  const tableCellStyle = {
    fontSize: "11px",
    py: 0.5,
    px: 1,
    border: "1px solid #1c2b4d",
    textAlign: "center",
    fontWeight: "500",
    color: "#fff",
    whiteSpace: "nowrap"
  };

  return (
    <Box sx={{ width: "100%", height: "100%", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      {/* Header Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Amount Refund Report
          </Typography>
        </Box>
      </Box>

      {/* Filters Section */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Select Start Date:</Typography>
          <TextField
            type="date"
            size="small"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            sx={{ ...darkInputStyle, width: "130px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }}
          />
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Select End Date:</Typography>
          <TextField
            type="date"
            size="small"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            sx={{ ...darkInputStyle, width: "130px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }}
          />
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
                <TableCell sx={tableHeaderStyle} align="center">Room No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Company Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Mobile No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Room Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check In</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check Out</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Gross Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Advance</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Refund Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Pay Mode</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking Status</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Pay By</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Voucher No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Voucher Date / Time</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Remarks</TableCell>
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
                  <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{row.room_number || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.company_name || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", fontWeight: "bold", color: "#FFD700" }}>{row.booking_id || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, fontWeight: "bold", textAlign: "left" }}>{row.guest_name || row.phone_pay_name || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.phone_pay_number || row.mobile_no || row.phone_no || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.room_type || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.booking_type || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.check_in_date ? dayjs(row.check_in_date).format("DD-MM-YYYY") : (row.date ? dayjs(row.date).format("DD-MM-YYYY") : "-")}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.check_out_date ? dayjs(row.check_out_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: "#00E5FF" }}>
                    ₹{parseFloat(row.gross_amount || row.total_gross_amt || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: "#8BC34A" }}>
                    ₹{parseFloat(row.advance || row.advance_amt || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right", color: "#FF6B6B", fontWeight: "bold" }}>
                    ₹{parseFloat(row.refund_amount || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.pay_mode || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", fontWeight: "bold" }}>{(row.status || "Check Out").toUpperCase()}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", fontWeight: "bold", color: "#00E5FF" }}>{row.pay_by || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left", color: "#00D7D7", fontWeight: "bold" }}>{row.voucher_id || row.receipt_no || "-"}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.time ? `${row.date || ""} ${row.time}` : (row.created_at ? dayjs(row.created_at).format("DD-MM-YYYY hh:mm A") : "-")}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.remarks || row.remark || "-"}</TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={18} align="center" sx={{ py: 3, color: "#8faac8" }}>
                    No refund data found for the selected period.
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
