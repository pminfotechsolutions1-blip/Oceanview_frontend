import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem, CircularProgress
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";

const api = new API();

const darkInputStyle = {
  bgcolor: "#111C31",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "30px",
  "& .MuiInputBase-root": {
    height: "30px",
    color: "#fff",
    fontSize: "12px",
  },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-select": { py: 0.5, color: "#fff" },
  "& .MuiSvgIcon-root": { color: "#fff" }
};

const labelStyle = {
  color: "#8faac8",
  fontSize: "12px",
  fontWeight: "bold",
  textTransform: "uppercase"
};

// Status filter options (Room Shift rows are counted on their own, not under their status)
const STATUS_OPTIONS = [
  { key: "MAINTENANCE", label: "Maintenance", color: "#ff9800" },
  { key: "IN PROGRESS AVAILABLE", label: "In Progress Available", color: "#9DCF03" },
  { key: "BLOCK", label: "Block", color: "#9e9e9e" },
  { key: "CLEARED", label: "Cleared", color: "#22c55e" },
  { key: "ROOM SHIFT", label: "Room Shift", color: "#38bdf8" },
];

const isRoomShiftRow = (row) =>
  String(row.shift_to || "").trim() !== "" ||
  String(row.department_name || "").toUpperCase().includes("ROOM SHIFT") ||
  String(row.category || "").toUpperCase().includes("ROOM SHIFT");

// Which status bucket a row belongs to
const getStatusKey = (row) => {
  if (isRoomShiftRow(row)) return "ROOM SHIFT";
  const s = String(row.status || "").toUpperCase().trim();
  if (s.includes("IN PROGRESS")) return "IN PROGRESS AVAILABLE";
  if (s.includes("BLOCK")) return "BLOCK";
  if (s.includes("CLEAR")) return "CLEARED";
  if (s.includes("MAINT")) return "MAINTENANCE";
  return s;
};

export default function MaintenanceReport() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);

  // Filter lists
  const [departments, setDepartments] = useState([]);
  const [rooms, setRooms] = useState([]);

  // Filters
  const [department, setDepartment] = useState("All");
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [roomNumber, setRoomNumber] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  // year: when set ("2026"), the complete year is shown instead of one month
  const [year, setYear] = useState(null);
  const yearOptions = Array.from({ length: 6 }, (_, i) => String(dayjs().year() - i));

  const filteredData = statusFilter === "All" ? data : data.filter((r) => getStatusKey(r) === statusFilter);
  const statusSummary = STATUS_OPTIONS.map((o) => {
    const rows = data.filter((r) => getStatusKey(r) === o.key);
    return { ...o, count: rows.length, amount: rows.reduce((s, r) => s + parseFloat(r.amount || 0), 0) };
  });
  const totalAmount = filteredData.reduce((s, r) => s + parseFloat(r.amount || 0), 0);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchData();
  }, [department, month, roomNumber, year]);

  // row highlight is by index in the visible list, so clear it when the list changes
  useEffect(() => {
    setSelectedRow(null);
  }, [statusFilter, data]);

  const fetchInitialData = async () => {
    try {
      const [deptRes, roomRes] = await Promise.all([
        api.get("api/departments"),
        api.get("api/room-masters")
      ]);
      setDepartments(deptRes?.data?.data || deptRes?.data || []);
      setRooms(roomRes?.data?.data || roomRes?.data || []);
    } catch (e) {
      console.error("Filter data fetch failed", e);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = {
        department_name: department === "All" ? "All" : department.trim(),
        month: year || month,
        room_number: roomNumber.trim()
      };
      const res = await api.get("api/reports/maintenance-report", params);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  // ALL: complete year view (year picked from the dropdown next to it); keeps the department / room / status filters
  const handleAll = () => {
    setYear(year || dayjs().format("YYYY"));
  };

  const handleToday = () => {
    setYear(null);
    setDepartment("All");
    setRoomNumber("All");
    setStatusFilter("All");
    setMonth(dayjs().format("YYYY-MM"));
  };

  const tableHeaderStyle = {
    bgcolor: "#008080",
    color: "#fff",
    fontSize: "11px",
    fontWeight: "bold",
    p: 1,
    borderRight: "1px solid #253050",
    whiteSpace: "nowrap",
    textAlign: "center"
  };

  const tableCellStyle = {
    fontSize: "11px",
    p: 1,
    borderRight: "1px solid #253050",
    borderBottom: "1px solid #253050",
    whiteSpace: "nowrap",
    color: "#e0e6f0",
  };

  const roomNoStyle = {
    ...tableCellStyle,
    fontWeight: "bold",
    textAlign: "center"
  };

  const statusStyle = (status) => ({
    ...tableCellStyle,
    fontWeight: "bold"
  });

  return (
    <Box sx={{ width: "100%", height: "100%", bgcolor: "#0b1120", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <Box sx={{ bgcolor: "#008080", p: 1 }}>
        <Typography sx={{ color: "#fff", fontSize: "15px", fontWeight: "bold", textTransform: "uppercase" }}>
          Maintenance Data Report
        </Typography>
      </Box>

      {/* Filters Section */}
      <Box sx={{ bgcolor: "#0b1120", display: "flex", flexWrap: "wrap", borderBottom: "1px solid #253050" }}>

        {/* Department Filter */}
        <Box sx={{ width: "150px", height: "40px", bgcolor: "#111c31", display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #253050" }}>
          <Select
            size="small"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            sx={{
              width: "100%", height: "100%", color: "#fff", fontSize: "12px", fontWeight: "bold",
              "& .MuiOutlinedInput-notchedOutline": { border: "none" },
              "& .MuiSelect-select": { textAlign: "center", py: 0 }
            }}
          >
            <MenuItem value="All">ALL DEPARTMENTS</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.department_name}>{d.department_name}</MenuItem>
            ))}
          </Select>
        </Box>

        {/* Room Filter */}
        <Box sx={{ width: "120px", height: "40px", bgcolor: "#111c31", display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #253050" }}>
          <Select
            size="small"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            sx={{
              width: "100%", height: "100%", color: "#fff", fontSize: "12px",
              "& .MuiOutlinedInput-notchedOutline": { border: "none" },
              "& .MuiSelect-select": { textAlign: "center", py: 0 }
            }}
          >
            <MenuItem value="All">ALL ROOMS</MenuItem>
            {rooms.map((r) => (
              <MenuItem key={r.id} value={r.room_number}>{r.room_number}</MenuItem>
            ))}
          </Select>
        </Box>

        {/* Month Filter */}
        <Box sx={{ width: "180px", height: "40px", bgcolor: "#111c31", display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #253050" }}>
          <TextField
            type="month"
            size="small"
            value={month}
            onChange={(e) => { setYear(null); setMonth(e.target.value); }}
            sx={{
              width: "100%", height: "100%", opacity: year ? 0.4 : 1,
              "& .MuiInputBase-root": { height: "100%", color: "#fff", fontSize: "12px", border: "none" },
              "& .MuiOutlinedInput-notchedOutline": { border: "none" },
              "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" }
            }}
          />
        </Box>

        <Button
          onClick={handleAll}
          sx={{
            width: "80px", height: "40px", bgcolor: year ? "#008080" : "#111c31", color: "#fff", fontSize: "12px", fontWeight: year ? "bold" : "normal", borderRadius: 0, borderRight: "1px solid #253050",
            "&:hover": { bgcolor: year ? "#006d6d" : "#1a253d" }
          }}
        >
          ALL
        </Button>

        {/* Year (complete year data) - shown after ALL is clicked */}
        {year && (
          <Box sx={{ width: "110px", height: "40px", bgcolor: "#111c31", display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #253050" }}>
            <Select
              size="small"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              sx={{
                width: "100%", height: "100%", color: "#ffd700", fontSize: "13px", fontWeight: "bold",
                "& .MuiOutlinedInput-notchedOutline": { border: "none" },
                "& .MuiSelect-select": { textAlign: "center", py: 0 },
                "& .MuiSvgIcon-root": { color: "#ffd700" }
              }}
              MenuProps={{ PaperProps: { sx: { bgcolor: "#111c31", color: "#fff" } } }}
            >
              {yearOptions.map((y) => (
                <MenuItem key={y} value={y} sx={{ fontSize: "12px" }}>{y}</MenuItem>
              ))}
            </Select>
          </Box>
        )}

        <Button
          onClick={handleToday}
          sx={{
            width: "100px", height: "40px", bgcolor: "#111c31", color: "#fff", fontSize: "12px", borderRadius: 0, borderRight: "1px solid #253050",
            "&:hover": { bgcolor: "#1a253d" }
          }}
        >
          {loading ? <CircularProgress size={16} color="inherit" /> : "Today"}
        </Button>

        {/* Status Filter */}
        <Box sx={{ width: "200px", height: "40px", bgcolor: "#111c31", display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1px solid #253050" }}>
          <Select
            size="small"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            sx={{
              width: "100%", height: "100%", color: "#fff", fontSize: "12px", fontWeight: "bold",
              "& .MuiOutlinedInput-notchedOutline": { border: "none" },
              "& .MuiSelect-select": { textAlign: "center", py: 0 },
              "& .MuiSvgIcon-root": { color: "#d32f2f" }
            }}
            MenuProps={{ PaperProps: { sx: { bgcolor: "#111c31", color: "#ffd700" } } }}
          >
            <MenuItem value="All" sx={{ fontSize: "12px" }}>ALL STATUS</MenuItem>
            {STATUS_OPTIONS.map((o) => (
              <MenuItem key={o.key} value={o.key} sx={{ fontSize: "12px", color: "#ffd700" }}>{o.label}</MenuItem>
            ))}
          </Select>
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Button
          onClick={() => navigate("/room-master")}
          sx={{
            width: "80px", height: "40px", bgcolor: "#d32f2f", color: "#fff", fontSize: "12px", borderRadius: 0,
            "&:hover": { bgcolor: "#b71c1c" }
          }}
        >
          Close
        </Button>
      </Box>

      {/* Status Summary: count & amount per status (click to filter) */}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, p: 0.75, borderBottom: "1px solid #253050" }}>
        {statusSummary.map((s) => {
          const active = statusFilter === s.key;
          return (
            <Box
              key={s.key}
              onClick={() => setStatusFilter(active ? "All" : s.key)}
              sx={{
                display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 0.5, cursor: "pointer", userSelect: "none",
                border: `1px solid ${active ? s.color : "#253050"}`, borderLeft: `4px solid ${s.color}`, borderRadius: "4px",
                bgcolor: active ? "rgba(255,255,255,0.08)" : "#111c31",
              }}
            >
              <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: s.color, textTransform: "uppercase" }}>{s.label}</Typography>
              <Typography sx={{ fontSize: "12px", fontWeight: "bold", color: "#fff" }}>{s.count}</Typography>
              <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>₹ {s.amount.toFixed(2)}</Typography>
            </Box>
          );
        })}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 0.5, ml: "auto", border: "1px solid #253050", borderRadius: "4px", bgcolor: "#111c31" }}>
          <Typography sx={{ fontSize: "11px", fontWeight: "bold", color: "#ffd700" }}>
            {statusFilter === "All" ? "TOTAL" : (STATUS_OPTIONS.find((o) => o.key === statusFilter)?.label || statusFilter).toUpperCase()}
          </Typography>
          <Typography sx={{ fontSize: "12px", fontWeight: "bold", color: "#fff" }}>{filteredData.length}</Typography>
          <Typography sx={{ fontSize: "11px", color: "#ffd700", fontWeight: "bold" }}>₹ {totalAmount.toFixed(2)}</Typography>
        </Box>
      </Box>

      {/* Table Section */}
      <Box sx={{ flexGrow: 1, overflow: "hidden", p: 0.5, bgcolor: "#0b1120" }}>
        <TableContainer sx={{ maxHeight: "100%", borderRadius: 0, bgcolor: "#111c31 !important", border: "1px solid #253050" }}>
          <Table stickyHeader size="small" sx={{ bgcolor: "#111c31 !important" }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle} align="center">Room No</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Shift To</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Dept</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Category</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Sub Category</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Current Condition</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Status</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Amount</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Pay Remarks</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Issue Time</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">User Name</TableCell>
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#111c31 !important" }}>
              {filteredData.map((row, index) => (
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
                  <TableCell sx={roomNoStyle}>{row.room_number}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "center" }}>{row.shift_to || ""}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.department_name}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.category}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.issue_type || ""}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.current_condition}</TableCell>
                  <TableCell sx={{ ...statusStyle(row.status), textAlign: "left" }}>{row.status}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{parseFloat(row.amount || 0).toFixed(2)}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.payment_remarks || ""}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, fontSize: "10px", textAlign: "left" }}>{row.issue_time}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.user_name}</TableCell>
                </TableRow>
              ))}
              {filteredData.length > 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ ...tableCellStyle, bgcolor: "#0d2a3a", color: "#ffd700", fontWeight: "bold", textAlign: "right" }}>
                    TOTAL ({filteredData.length})
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, bgcolor: "#0d2a3a", color: "#ffd700", fontWeight: "bold", textAlign: "right" }}>
                    {totalAmount.toFixed(2)}
                  </TableCell>
                  <TableCell colSpan={3} sx={{ ...tableCellStyle, bgcolor: "#0d2a3a" }} />
                </TableRow>
              )}
              {filteredData.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 5, color: "#8faac8", borderBottom: "none" }}>
                    No records found for the selected filters.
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
