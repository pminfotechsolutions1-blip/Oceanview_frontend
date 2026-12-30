import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem, Grid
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
  "& .MuiSelect-icon": { color: "#fff" }
};

export default function CreditReport() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [companies, setCompanies] = useState([]);
  
  // Filters
  const [companyName, setCompanyName] = useState("");
  const [creditCompanies, setCreditCompanies] = useState([]);
  const [creditCompany, setCreditCompany] = useState("");
  const [startDate, setStartDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [endDate, setEndDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRow, setSelectedRow] = useState(null);

  useEffect(() => {
    fetchCompanies();
    fetchData();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await api.get("api/company-masters");
      const list = res?.data?.data || res?.data || [];
      // Same list as the Reservation form's Company dropdown: every company once (company-masters has
      // a row per room / booking type combination). WALKIN / HOUSE GUEST stay: they can be on credit too
      setCompanies([...new Set(list.map(c => (c.company_name || "").trim().toUpperCase()))].filter(Boolean));
    } catch (e) {
      console.error(e);
    }
    // Credit Company list: same as Credit Clearance (Credit Company master + companies with credit bookings)
    try {
      const res = await api.get("api/credit-clearances/companies");
      const list = res?.data?.data || res?.data || [];
      setCreditCompanies([...new Set((Array.isArray(list) ? list : []).map(n => String(n || "").trim().toUpperCase()))].filter(Boolean));
    } catch (e) {
      console.error(e);
    }
  };

  // A row's credit company: its credit_company, else its company name (e.g. TREEBO)
  const rowCreditCompany = (row) => String(row.credit_company || row.company_name || "").trim().toUpperCase();
  const shownData = creditCompany ? data.filter(row => rowCreditCompany(row) === creditCompany) : data;
  // Options also hold every credit company on the report rows (e.g. TREEBO-WALKIN), so each row can be picked
  const creditCompanyOptions = [...new Set([...creditCompanies, ...data.map(rowCreditCompany)])].filter(Boolean).sort();

  // Month picker: picking a month sets Start / End to its first and last day and loads it
  const [month, setMonth] = useState("");
  const [pickMonth, setPickMonth] = useState("");          // "01".."12"
  const [pickYear, setPickYear] = useState(dayjs().format("YYYY"));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const YEARS = Array.from({ length: 6 }, (_, i) => String(dayjs().year() - 4 + i)); // 4 years back .. next year
  const pickPeriod = (m, y) => {
    setPickMonth(m);
    setPickYear(y);
    if (m && y) handleMonthChange(`${y}-${m}`);
  };
  const handleMonthChange = (value) => {
    setMonth(value);
    if (!value) return;
    const from = dayjs(`${value}-01`).startOf("month").format("YYYY-MM-DD");
    const to = dayjs(`${value}-01`).endOf("month").format("YYYY-MM-DD");
    setStartDate(from);
    setEndDate(to);
    fetchData({ start: from, end: to });
  };

  const fetchData = async (override = {}) => {
    const sDate = override.start !== undefined ? override.start : startDate;
    const eDate = override.end !== undefined ? override.end : endDate;
    try {
      let queryUrl = `api/credit-accounts/report?company_name=${encodeURIComponent(companyName || "")}`;
      if (sDate) queryUrl += `&start_date=${sDate}`;
      if (eDate) queryUrl += `&end_date=${eDate}`;
      if (searchQuery) queryUrl += `&search=${encodeURIComponent(searchQuery)}`;
      
      const res = await api.get(queryUrl);
      const rawData = res?.data?.data || res?.data || [];
      
      // Filter out walk-in/direct/house guest categories from the Credit Customers Data Report
      // (by the credit company: a WALKIN stay billed to a credit company is still a credit customer)
      const filtered = rawData.filter(row => {
        const cName = (row.credit_company || row.company_name || "").toUpperCase().replace(/[\s-]/g, "");
        return cName && !["WALKIN", "OTAWALKIN", "HOUSEGUEST"].includes(cName);
      });
      
      setData(filtered);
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
            Credit Customers Data Report
          </Typography>
        </Box>
      </Box>

      {/* Filters Section */}
      <Box sx={{ bgcolor: "#111C31", p: 1.5, display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}>
        
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Company Name:</Typography>
          <Select
            size="small"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            displayEmpty
            sx={{ ...darkInputStyle, width: "130px", "& .MuiSelect-select": { fontSize: "11px", py: "2px" } }}
          >
            <MenuItem value=""><em>Select Company</em></MenuItem>
            {companies.map(name => (
              <MenuItem key={name} value={name}>{name}</MenuItem>
            ))}
          </Select>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Credit Company:</Typography>
          <Select
            size="small"
            value={creditCompany}
            onChange={(e) => setCreditCompany(e.target.value)}
            displayEmpty
            sx={{ ...darkInputStyle, width: "140px", "& .MuiSelect-select": { fontSize: "11px", py: "2px" } }}
          >
            <MenuItem value=""><em>All Credit Companies</em></MenuItem>
            {creditCompanyOptions.map(name => (
              <MenuItem key={name} value={name}>{name}</MenuItem>
            ))}
          </Select>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Month:</Typography>
          <Select
            size="small"
            value={month ? pickMonth : ""}
            onChange={(e) => pickPeriod(e.target.value, pickYear)}
            displayEmpty
            sx={{ ...darkInputStyle, width: "75px", "& .MuiSelect-select": { fontSize: "11px", py: "2px" } }}
          >
            <MenuItem value=""><em>Month</em></MenuItem>
            {MONTHS.map((name, i) => (
              <MenuItem key={name} value={String(i + 1).padStart(2, "0")}>{name}</MenuItem>
            ))}
          </Select>
          <Select
            size="small"
            value={pickYear}
            onChange={(e) => pickPeriod(pickMonth, e.target.value)}
            sx={{ ...darkInputStyle, width: "75px", "& .MuiSelect-select": { fontSize: "11px", py: "2px" } }}
          >
            {YEARS.map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
          </Select>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Start Date:</Typography>
          <TextField 
            type="date" 
            size="small" 
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setMonth(""); }}
            sx={{ ...darkInputStyle, width: "130px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }} 
          />
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>End Date:</Typography>
          <TextField 
            type="date" 
            size="small" 
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setMonth(""); }}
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

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, ml: "auto" }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>Cust.Name/Ph.No/Inv No:</Typography>
          <TextField 
            size="small" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ ...darkInputStyle, width: "150px" }} 
          />
          <Button 
            variant="contained" 
            onClick={fetchData}
            sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "24px", minWidth: "60px" }}
          >
            SHOW
          </Button>
        </Box>
      </Box>

      {/* Table Section */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
        <TableContainer sx={{
          maxHeight: "calc(100vh - 250px)",
          '&::-webkit-scrollbar': { height: '8px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
          bgcolor: "#111c31 !important"
        }}>
          <Table stickyHeader size="small" sx={{ minWidth: 2500, bgcolor: "#111c31 !important" }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle} align="left">INV-ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Room No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Company Name</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Credit Company</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking ID</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Phone No</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Ch-In Dt</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Time</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Ch-Out Dt</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Time</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">Pax</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Booking Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="left">Room Type</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Tariff</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">G-N</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">M-Exp</TableCell>
                <TableCell sx={tableHeaderStyle} align="center">M-N</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">T-Rent</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">T-Tax</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">T-Bill</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">Advance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#111c31 !important" }}>
              {shownData.map((row, index) => (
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
                   <TableCell sx={cellStyle}>{row.invoice_no}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left" }}>{row.guest_name}</TableCell>
                  <TableCell sx={cellStyle}>{row.room_number}</TableCell>
                  <TableCell sx={cellStyle}>{row.company_name}</TableCell>
                  <TableCell sx={cellStyle}>{row.credit_company || "-"}</TableCell>
                  <TableCell sx={cellStyle}>{row.booking_id || "-"}</TableCell>
                  <TableCell sx={cellStyle}>{row.phone_no}</TableCell>
                  <TableCell sx={cellStyle}>{dayjs(row.check_in_date).format("DD-MM-YYYY")}</TableCell>
                  <TableCell sx={cellStyle}>{row.check_in_time}</TableCell>
                  <TableCell sx={cellStyle}>{row.check_out_date ? dayjs(row.check_out_date).format("DD-MM-YYYY") : "-"}</TableCell>
                  <TableCell sx={cellStyle}>{row.check_out_time}</TableCell>
                  <TableCell sx={cellStyle}>{row.pax}</TableCell>
                  <TableCell sx={cellStyle}>{row.room_type}</TableCell>
                  <TableCell sx={cellStyle}>{row.booking_type}</TableCell>
                  <TableCell align="right" sx={cellStyle}>{parseFloat(row.tariff || 0).toFixed(2)}</TableCell>
                  <TableCell align="center" sx={cellStyle}>{row.nights || 1}</TableCell>
                  <TableCell align="right" sx={cellStyle}>0.00</TableCell>
                  <TableCell align="center" sx={cellStyle}>{row.nights || 1}</TableCell>
                  <TableCell align="right" sx={cellStyle}>{parseFloat(row.total_rent || 0).toFixed(2)}</TableCell>
                  <TableCell align="right" sx={cellStyle}>{parseFloat(row.total_tax || 0).toFixed(2)}</TableCell>
                  <TableCell align="right" sx={cellStyle}>{parseFloat(row.total_bill || 0).toFixed(2)}</TableCell>
                  <TableCell align="right" sx={cellStyle}>{parseFloat(row.advance_paid || 0).toFixed(2)}</TableCell>
                </TableRow>
              ))}
              {shownData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={22} align="center" sx={{ py: 3, color: "#8faac8" }}>
                    No credit customer data found for the selected filters.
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
