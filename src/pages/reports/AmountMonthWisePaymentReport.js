import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem, Button, CircularProgress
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
  bgcolor: "#111c31 !important",
  whiteSpace: "nowrap",
  py: 0.5,
};

export default function AmountMonthWisePaymentReport() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [year, setYear] = useState(dayjs().year());
  const [selectedRow, setSelectedRow] = useState(null);

  const years = [];
  const currentYear = dayjs().year();
  for (let i = currentYear - 5; i <= currentYear + 5; i++) {
    years.push(i);
  }

  useEffect(() => {
    fetchData();
  }, [year]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/reports/amount-month-wise-payment?year=${year}`);
      // Based on sample: [{ "date": "January 2026", "cash": 0, ... }, ...]
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  // One UPI column per account (MARINA UPI, KAMALA UPI ...)
  const upiNames = [...new Set(data.flatMap((row) => Object.keys(row.upi_accounts || {})))];

  const sumOf = (pick) => data.reduce((s, row) => s + (parseFloat(pick(row) || 0) || 0), 0);
  const columnTotals = [
    sumOf((r) => r.cash),
    ...upiNames.map((name) => sumOf((r) => r.upi_accounts?.[name])),
    ...["credit", "card", "bank", "cheque", "total", "refund"].map((key) => sumOf((r) => r[key])),
  ];

  const formatCurrency = (val) => {
    const num = parseFloat(val || 0);
    return num.toFixed(2);
  };

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      
      {/* Header Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000", display: "flex", alignItems: "center", px: 2 }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase", flex: 1 }}>
            Amount Month Wise Payment Report
          </Typography>
          
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#fff", fontSize: "13px", fontWeight: "bold" }}>
              Select Year :
            </Typography>
            <Select
              size="small"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              sx={{ ...darkInputStyle, width: "100px" }}
            >
              {years.map(y => (
                <MenuItem key={y} value={y}>{y}</MenuItem>
              ))}
            </Select>
            <Button 
              variant="contained" 
              size="small"
              onClick={() => navigate("/room-master")}
              sx={{ 
                bgcolor: "#00d7d7", 
                color: "#111c31",
                fontSize: "10px", 
                fontWeight: "bold",
                ml: 2,
                height: "24px",
                '&:hover': { bgcolor: '#00b8b8' }
              }}
            >
              CLOSE
            </Button>
          </Box>
        </Box>
      </Box>

      {/* Table Section */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31 !important" }}>
        <TableContainer sx={{ 
          maxHeight: "calc(100vh - 180px)",
          '&::-webkit-scrollbar': { height: '8px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
          overflowX: "auto",
          bgcolor: "#111c31 !important"
        }}>
          <Table stickyHeader size="small" sx={{ bgcolor: "#111c31 !important" }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle} align="left">DATE</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">CASH</TableCell>
                {upiNames.map((name) => (
                  <TableCell key={name} sx={tableHeaderStyle} align="right">{name.toUpperCase()} UPI</TableCell>
                ))}
                <TableCell sx={tableHeaderStyle} align="right">CREDIT</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">CARD</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">BANK</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">CHEQUE</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">TOTAL</TableCell>
                <TableCell sx={tableHeaderStyle} align="right">REFUND</TableCell>
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#111c31 !important" }}>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8 + upiNames.length} align="center" sx={{ py: 10 }}>
                    <CircularProgress size={24} color="inherit" />
                    <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading Data...</Typography>
                  </TableCell>
                </TableRow>
              ) : data.length > 0 ? (
                data.map((row, index) => (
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
                    <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left" }}>{row.date}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.cash)}</TableCell>
                    {upiNames.map((name) => (
                      <TableCell key={name} sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.upi_accounts?.[name])}</TableCell>
                    ))}
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.credit)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.card)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.bank)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.cheque)}</TableCell>
                    <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right" }}>
                      {parseFloat(row.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.refund)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8 + upiNames.length} align="center" sx={{ py: 5, color: "#8faac8" }}>
                    No data found for the selected year.
                  </TableCell>
                </TableRow>
              )}
              {!loading && data.length > 0 && (
                <TableRow>
                  {["TOTAL", ...columnTotals].map((v, i) => (
                    <TableCell key={i} sx={{
                      ...cellStyle, bgcolor: "#000 !important", color: "#ffd700", fontWeight: "bold", fontSize: "12px", py: 1,
                      textAlign: i === 0 ? "left" : "right", position: "sticky", bottom: 0,
                    }}>
                      {i === 0 ? v : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                  ))}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}
