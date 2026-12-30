import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, CircularProgress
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
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-select": { py: 0.5 }
};

export default function LowPriceApprovalReport() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);

  // Date Filters
  const [startDate, setStartDate] = useState(dayjs().subtract(30, 'day').format("YYYY-MM-DD"));
  const [endDate, setEndDate] = useState(dayjs().format("YYYY-MM-DD"));

  const isSuperAdmin = (localStorage.getItem("role") || "").toLowerCase() === "superadmin";

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Primary API endpoint requested by user
      let queryUrl = `api/reservations?low_price=true&start_date=${startDate}&end_date=${endDate}`;
      let res = await api.get(queryUrl);
      let list = res?.data?.data || res?.data || [];

      // If backend handles filter internally or if client-side filtering is required as fallback
      if (Array.isArray(list)) {
        // Filter elements where low_price or low_price_approved is true
        const filtered = list.filter(item => 
          item.low_price === true || 
          item.low_price === 1 || 
          item.low_price_approved === 1 || 
          item.low_price_approved === true ||
          item.is_low_price_approved === 1
        );
        // If query endpoint already returned strictly low_price records, use list
        setData(filtered.length > 0 ? filtered : list);
      } else {
        setData([]);
      }
    } catch (e) {
      console.error("Failed to fetch low price reservations", e);
      // Fallback try without query params if endpoint format differs
      try {
        let resFallback = await api.get("api/reservations?low_price=true");
        let listFallback = resFallback?.data?.data || resFallback?.data || [];
        setData(Array.isArray(listFallback) ? listFallback : []);
      } catch (err) {
        setData([]);
      }
    } finally {
      setLoading(false);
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

  if (!isSuperAdmin) {
    return (
      <Box sx={{ width: "100%", minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "#0b1120", color: "#ff6b6b" }}>
        <Typography variant="h6">Access Denied: Super Admin Only Report</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      {/* Header Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#FF9800", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Low Rate Booking Approval Report
          </Typography>
        </Box>
      </Box>

      {/* Filters Section */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", mb: 1.5, border: "1px solid #1c2b4d", borderRadius: "8px" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Start Date:</Typography>
          <TextField
            type="date"
            size="small"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            sx={{ ...darkInputStyle, width: "130px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }}
          />
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>End Date:</Typography>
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
          disabled={loading}
          sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "28px", minWidth: "70px", '&:hover': { bgcolor: "#218838" } }}
        >
          {loading ? <CircularProgress size={14} color="inherit" /> : "SEARCH"}
        </Button>

        <Button
          variant="contained"
          onClick={() => navigate("/room-master")}
          sx={{ bgcolor: "#008080", fontSize: "10px", fontWeight: "bold", height: "28px", minWidth: "70px" }}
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
                <TableCell sx={tableHeaderStyle} align="left">Booking ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Mobile No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Company Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check In</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Check Out</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Room Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Reserved By</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Gross Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Low Price Approved</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((row, index) => {
                // Approved rows are final: no navigation to the reservation form from this report
                const isApproved = row.low_price_approved === 1 || row.low_price_approved === true || row.is_low_price_approved === 1;
                return (
                <TableRow
                  key={index}
                  hover
                  onClick={() => {
                    setSelectedRow(index);
                    if (!isApproved) {
                      navigate("/reservation-form", { state: { initialData: row } });
                    }
                  }}
                  sx={{ 
                    '& td': { transition: 'background 0.25s ease' },
                    '&:hover td': { bgcolor: 'rgba(255, 152, 0, 0.15)' },
                    ...(selectedRow === index ? {
                      '& td': {
                        bgcolor: '#FF9800 !important',
                        color: '#000000 !important',
                        fontWeight: 'bold',
                        transition: 'background 0.25s ease',
                      }
                    } : {}),
                    cursor: isApproved ? 'default' : 'pointer',
                  }}
                >
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.id || row.reservation_id}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left", fontWeight: 'bold', color: "#FFD700" }}>{row.booking_id || "-"}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>{row.guest_name || row.booking_guest_name}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.mobile_no || row.phone_no || row.phone}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.check_in_date ? dayjs(row.check_in_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.check_out_date ? dayjs(row.check_out_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.room_type}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>
                    {row.reserved_username || row.reserved_by || row.created_by || row.username || row.user_name || "SESHU"}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "right", color: "#00E5FF", fontWeight: 'bold' }}>
                    {/* booking_gross = whole booking (pending rooms + checked-in rooms); total_gross_amt is 0 after check-in */}
                    ₹{parseFloat(row.booking_gross ?? (row.total_gross_amt || row.gross_amount || 0)).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, textAlign: "center" }}>
                    {(row.low_price_approved === 1 || row.low_price_approved === true || row.is_low_price_approved === 1) ? (
                      <Chip 
                        label="APPROVED" 
                        size="small" 
                        sx={{ bgcolor: "#2e7d32", color: "#fff", fontWeight: "bold", fontSize: "10px", height: "20px" }}
                      />
                    ) : (
                      <Chip 
                        label="PENDING APPROVAL" 
                        size="small" 
                        sx={{ bgcolor: "#ff9800", color: "#000", fontWeight: "bold", fontSize: "10px", height: "20px" }}
                      />
                    )}
                  </TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: "left" }}>
                    {(() => {
                      // "Checked-In" / "Checked-Out" are shown as CHECK IN / CHECK OUT
                      const st = (row.status || "CONFIRMED").toUpperCase();
                      return st.replace(/CHECKED[\s_-]*IN/g, "CHECK IN").replace(/CHECKED[\s_-]*OUT/g, "CHECK OUT");
                    })()}
                  </TableCell>
                </TableRow>
                );
              })}
              {!loading && data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={12} align="center" sx={{ py: 4, color: "#8faac8" }}>
                    No low price approval records found.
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
