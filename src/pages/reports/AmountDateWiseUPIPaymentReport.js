import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Select, MenuItem, Button, CircularProgress
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";
import { FIELD_BG, FIELD_BORDER, FIELD_SHADOW, FIELD_ICON, LABEL_COLOR, glassBtn } from "../../components/common/formTheme";

const api = new API();

// same field look as the other forms (Reservation / Check In)
const darkInputStyle = {
  background: FIELD_BG,
  border: FIELD_BORDER,
  boxShadow: FIELD_SHADOW,
  color: "#fff",
  borderRadius: "4px",
  height: "30px",
  fontSize: "12px",
  fontWeight: "bold",
  "& .MuiSelect-select": { py: 0, pl: 1.2, display: "flex", alignItems: "center", height: "30px !important", boxSizing: "border-box" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-icon": { color: FIELD_ICON }
};
const menuProps = { PaperProps: { sx: { bgcolor: "#0e1729", color: "#fff", border: "1px solid #2c6f8e", maxHeight: 300, "& .MuiMenuItem-root": { fontSize: "12px" } } } };

const tableHeaderStyle = {
  bgcolor: "#3A7D8C",
  color: "#fff",
  fontSize: "11px",
  fontWeight: "bold",
  py: 0.5,
  px: 1,
  border: "1px solid #2d3748",
  textAlign: "center",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  height: "32px",
  boxSizing: "border-box"
};

// month total row right under the header (sticky below it)
const totalCellStyle = {
  fontSize: "12px",
  fontWeight: "bold",
  py: 0.6,
  px: 1,
  border: "1px solid #2d3748",
  textAlign: "right",
  whiteSpace: "nowrap",
  color: "#FFD700",
  bgcolor: "#1a2a44 !important",
  top: "32px",
  position: "sticky",
  zIndex: 2
};

const tableCellStyle = {
  fontSize: "11px",
  py: 0.5,
  px: 1,
  border: "1px solid #1c2b4d",
  textAlign: "center",
  fontWeight: "500",
  color: "#fff",
  bgcolor: "#111c31 !important",
  whiteSpace: "nowrap"
};

export default function AmountDateWiseUPIPaymentReport() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [accountNames, setAccountNames] = useState([]);
  const [year, setYear] = useState(dayjs().year());
  const [month, setMonth] = useState(dayjs().month() + 1);
  const [selectedRow, setSelectedRow] = useState(null);

  const years = [];
  const currentYear = dayjs().year();
  for (let i = currentYear - 5; i <= currentYear + 5; i++) {
    years.push(i);
  }

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" }
  ];

  useEffect(() => {
    fetchData();
  }, [year, month]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`api/reports/amount-date-wise-upi-payment?year=${year}&month=${month}`);
      const responseData = res?.data || res;
      setData(responseData?.data || []);
      setAccountNames(responseData?.account_names || []);
    } catch (e) {
      console.error(e);
      setData([]);
      setAccountNames([]);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => {
    const num = parseFloat(val || 0);
    return num.toFixed(2);
  };

  const sumOf = (key) => data.reduce((s, r) => s + (parseFloat(r[key]) || 0), 0);

  return (
    // table on the left from top to bottom; heading and filters on the right
    <Box sx={{ width: "100%", height: "100%", bgcolor: "#0b1120", display: "flex", flexDirection: "row", alignItems: "stretch", gap: 1.5, p: 1, boxSizing: "border-box", overflow: "hidden" }}>

      {/* Right side: heading, then Year / Month / Close */}
      <Box sx={{ order: 2, flex: 1, minWidth: "260px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1.5 }}>
        <Typography sx={{ color: "#fff", fontSize: "16px", fontWeight: "bold" }}>
          Amount Date Wise Payment Report
        </Typography>
        <Box sx={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 1.5
        }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ color: LABEL_COLOR, fontSize: "12px", fontWeight: "bold" }}>Year:</Typography>
            <Select
              size="small"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              MenuProps={menuProps}
              sx={{ ...darkInputStyle, width: "90px" }}
            >
              {years.map(y => (
                <MenuItem key={y} value={y}>{y}</MenuItem>
              ))}
            </Select>
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ color: LABEL_COLOR, fontSize: "12px", fontWeight: "bold" }}>Month:</Typography>
            <Select
              size="small"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              MenuProps={menuProps}
              sx={{ ...darkInputStyle, width: "130px" }}
            >
              {months.map(m => (
                <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
              ))}
            </Select>
          </Box>
          <Button
            size="small"
            onClick={() => navigate("/room-master")}
            sx={{ ...glassBtn("#ff0000", "30px"), fontSize: "11px", px: 2 }}
          >
            CLOSE
          </Button>
        </Box>
      </Box>

      {/* Table Section */}
      <TableContainer sx={{ 
        bgcolor: "#111c31 !important",
        borderRadius: 0, 
        boxShadow: "none", 
        border: "1px solid #1c2b4d", 
        order: 1,
        width: "800px",
        maxWidth: "100%",
        flexShrink: 0,
        height: "100%",
        ml: 0,
        '& .MuiTable-root': { borderCollapse: 'collapse', bgcolor: '#111c31 !important' }
      }}>
        <Table stickyHeader size="small" sx={{ tableLayout: "fixed", bgcolor: "#111c31 !important" }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...tableHeaderStyle, width: "80px" }} align="left">DATE</TableCell>
              {accountNames.map((name, idx) => (
                <TableCell key={idx} sx={tableHeaderStyle} align="right">{name.toUpperCase()} UPI</TableCell>
              ))}
              <TableCell sx={{ ...tableHeaderStyle, width: "90px" }} align="right">CARD</TableCell>
              <TableCell sx={{ ...tableHeaderStyle, width: "90px" }} align="right">CASH</TableCell>
              <TableCell sx={{ ...tableHeaderStyle, width: "90px" }} align="right">TOTAL</TableCell>
              <TableCell sx={{ ...tableHeaderStyle, width: "90px" }} align="right">CREDIT</TableCell>
              <TableCell sx={{ ...tableHeaderStyle, width: "100px" }} align="right">GROSS AMT</TableCell>
            </TableRow>
            {/* month total till now (sum of all days shown), stays under the header while scrolling */}
            {!loading && data.length > 0 && (
              <TableRow>
                <TableCell sx={{ ...totalCellStyle, textAlign: "left" }}>TOTAL</TableCell>
                {accountNames.map((name, idx) => (
                  <TableCell key={idx} sx={totalCellStyle}>{formatCurrency(sumOf(name))}</TableCell>
                ))}
                <TableCell sx={totalCellStyle}>{formatCurrency(sumOf("card"))}</TableCell>
                <TableCell sx={totalCellStyle}>{formatCurrency(sumOf("cash"))}</TableCell>
                <TableCell sx={{ ...totalCellStyle, color: "#00e676" }}>{formatCurrency(sumOf("total"))}</TableCell>
                <TableCell sx={totalCellStyle}>{formatCurrency(sumOf("credit"))}</TableCell>
                <TableCell sx={{ ...totalCellStyle, color: "#00e676" }}>{formatCurrency(sumOf("gross"))}</TableCell>
              </TableRow>
            )}
          </TableHead>
          <TableBody sx={{ bgcolor: "#111c31 !important" }}>
            {loading ? (
              <TableRow>
                <TableCell colSpan={accountNames.length + 6} align="center" sx={{ py: 5 }}>
                  <CircularProgress size={24} />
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
                  <TableCell sx={{ ...tableCellStyle, textAlign: "left" }}>{row.date}</TableCell>
                  {accountNames.map((name, idx) => (
                    <TableCell key={idx} sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row[name])}</TableCell>
                  ))}
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.card)}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.cash)}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, fontWeight: "bold", textAlign: "right" }}>
                    {formatCurrency(row.total)}
                  </TableCell>
                  <TableCell sx={{ ...tableCellStyle, textAlign: "right" }}>{formatCurrency(row.credit)}</TableCell>
                  <TableCell sx={{ ...tableCellStyle, fontWeight: "bold", textAlign: "right" }}>{formatCurrency(row.gross)}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={accountNames.length + 6} align="center" sx={{ py: 3, color: "#666" }}>
                  No data found for the selected month and year.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
