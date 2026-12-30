import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, CircularProgress, TextField, Button
} from "@mui/material";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import dayjs from "dayjs";
import API from "../API/API";
import { toast } from "react-toastify";

const api = new API();

const formatUserName = (name) => {
  if (!name) return "";
  const lower = name.toLowerCase().trim();
  if (lower === "ramesh admin") {
    return "ramesh Admin";
  }
  return name.replace(/ramesh/gi, "ramesh");
};

export default function AdvanceDataReport() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [fromDate, setFromDate] = useState(dayjs().startOf('month').toDate());
  const [toDate, setToDate] = useState(dayjs().endOf('month').toDate());
  const [activePeriod, setActivePeriod] = useState(null);
  const [isRange, setIsRange] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);

  useEffect(() => {
    fetchAdvanceData();
  }, [selectedDate]);

  const fetchAdvanceData = async (period = activePeriod, range = false) => {
    setLoading(true);
    try {
      let url = "";
      if (range) {
        setIsRange(true);
        url = `api/advances?from=${dayjs(fromDate).format("YYYY-MM-DD")}&to=${dayjs(toDate).format("YYYY-MM-DD")}`;
      } else if (period) {
        setIsRange(false);
        url = `api/advances?period=${period}`;
      } else {
        setIsRange(false);
        const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
        url = `api/advances?date=${dateStr}`;
      }
      const res = await api.get(url);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch advance data");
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

  return (
    <Box sx={{ p: 2, bgcolor: "#111C31", minHeight: "100vh" }}>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: '#0e1729', p: 1.5, borderRadius: '8px', border: '1px solid #253050' }}>
        <Typography variant="h6" sx={{ color: '#7c3aed', fontWeight: 'bold', fontSize: "16px" }}>
          Advance Payment Report
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {/* Single Date */}
          <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>DATE:</Typography>
          <Box className="custom-datepicker">
            <DatePicker
              selected={selectedDate}
              onChange={(date) => { setActivePeriod(null); setSelectedDate(date); }}
              dateFormat="dd-MM-yyyy"
              customInput={<input style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "3px 8px", fontSize: "12px", width: "85px", outline: "none" }} />}
            />
          </Box>
          <Button variant="contained" size="small" onClick={() => fetchAdvanceData(null)} sx={{ bgcolor: "#2e7d32", color: "#fff", minWidth: "45px", fontSize: "10px", height: "26px" }}>SHOW</Button>

          <Box sx={{ width: "1px", height: "24px", bgcolor: "#3a4a6b", mx: 0.5 }} />

          {/* Date Range */}
          <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>FROM:</Typography>
          <DatePicker selected={fromDate} onChange={d => setFromDate(d)} dateFormat="dd-MM-yyyy" customInput={<input style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "3px 8px", fontSize: "12px", width: "85px", outline: "none" }} />} />
          <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>TO:</Typography>
          <DatePicker selected={toDate} onChange={d => setToDate(d)} dateFormat="dd-MM-yyyy" customInput={<input style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "3px 8px", fontSize: "12px", width: "85px", outline: "none" }} />} />
          <Button variant="contained" size="small" onClick={() => fetchAdvanceData(null, true)} sx={{ bgcolor: "#2e7d32", color: "#fff", minWidth: "45px", fontSize: "10px", height: "26px" }}>SHOW</Button>

          <Box sx={{ width: "1px", height: "24px", bgcolor: "#3a4a6b", mx: 0.5 }} />

          {/* Quick Buttons */}
          <Box sx={{ display: 'flex', gap: 0.8 }}>
            {[
              { label: "Month", value: "this_month" },
              { label: "Yesterday", value: "yesterday" },
              { label: "Today", value: "today" }
            ].map(p => (
              <Button
                key={p.value}
                variant={activePeriod === p.value ? "contained" : "outlined"}
                onClick={() => { setActivePeriod(p.value); fetchAdvanceData(p.value); }}
                sx={{
                  bgcolor: activePeriod === p.value ? '#ff3333' : 'transparent',
                  color: activePeriod === p.value ? '#fff' : '#ff3333',
                  borderColor: '#ff3333',
                  fontSize: '9px',
                  fontWeight: 'bold',
                  height: '26px',
                  minWidth: '60px',
                  '&:hover': { bgcolor: activePeriod === p.value ? '#cc2929' : 'rgba(255, 51, 51, 0.1)', borderColor: '#ff3333' }
                }}
              >
                {p.label}
              </Button>
            ))}
          </Box>

          <Box sx={{ width: "1px", height: "24px", bgcolor: "#3a4a6b", mx: 0.5 }} />
          <Button variant="contained" size="small" onClick={() => window.history.back()} sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, fontSize: "10px", height: "26px" }}>CLOSE</Button>
        </Box>
      </Box>

      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <Box sx={{ py: 1.5, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Advance Data Report ( {isRange ? `From ${dayjs(fromDate).format("DD-MM-YYYY")} To ${dayjs(toDate).format("DD-MM-YYYY")}` : dayjs(selectedDate).format("DD-MM-YYYY")} )
          </Typography>
        </Box>

        <TableContainer sx={{
          maxHeight: "calc(100vh - 350px)",
          ml: 0,
          mt: 0,
          '&::-webkit-scrollbar': { height: '8px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
          bgcolor: "#111c31 !important"
        }}>
          <Table size="small" sx={{ bgcolor: "#111c31 !important" }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle} align="left">R-SHIFT</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Room No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Company Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Payment Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Pay Mode</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">User Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Transaction Date & Time</TableCell>
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#111c31 !important" }}>
              {loading ? (
                <TableRow><TableCell colSpan={10} align="center" sx={{ py: 5 }}><CircularProgress /></TableCell></TableRow>
              ) : data.length === 0 ? (
                <TableRow><TableCell colSpan={10} align="center" sx={{ py: 5, color: '#8899bb' }}>No advance payments found {activePeriod ? "for this period" : "for this date"}</TableCell></TableRow>
              ) : (
                data.map((item, index) => (
                  <TableRow
                    key={item.id}
                    hover
                    onClick={() => setSelectedRow(item.id)}
                    sx={{
                      '& td': { transition: 'background 0.25s ease' },
                      '&:hover td': { bgcolor: 'rgba(255, 0, 0, 0.15)' },
                      ...(selectedRow === item.id ? {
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
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>
                      {item.shifted_from ? `${item.shifted_from} >>` : ""}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'center' }}>
                      {["RESERVATION ADVANCE", "RESERVATION UPDATE ADVANCE"].includes(String(item.advance_type || "").toUpperCase())
                        ? ""
                        : (item.room_number || item.reservation?.room_number || "N/A")}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>{item.company_name || item.reservation?.company_name || item.guest_company || 'N/A'}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>{item.check_in_guest_name || item.guest_name || item.reservation?.guest_name || 'N/A'}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>{item.reservation?.booking_id || item.booking_id || 'N/A'}</TableCell>
                    <TableCell sx={{ ...cellStyle, fontSize: '10px', textAlign: 'left' }}>{item.advance_type || 'ROOM ADVANCE'}</TableCell>
                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: 'right' }}>₹{item.advance_amount}</TableCell>
                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', textAlign: 'center' }}>{item.pay_mode}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>{formatUserName(item.user_name) || 'N/A'}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>
                      {dayjs(item.date).format("DD-MM-YYYY")} <span style={{ color: '#fff', marginLeft: '8px' }}>{dayjs(`2000-01-01 ${item.time}`).format("hh:mm:ss A")}</span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}
