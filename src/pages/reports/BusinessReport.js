import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Select, MenuItem, Button,
  CircularProgress, TextField, Grid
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
  height: "32px",
  "& .MuiInputBase-root": {
    height: "32px",
    color: "#fff",
    fontSize: "12px",
  },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-icon": { color: "#fff" },
  "& input": { color: "#fff", fontSize: "12px", py: 0.5, px: 1 }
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
  px: 1.5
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
  px: 1.5
};

export default function BusinessReport() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState(dayjs().year().toString());
  const [month, setMonth] = useState(dayjs().format("MMM"));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [grossMatrix, setGrossMatrix] = useState({ months: [], companies: [], monthly_totals: {}, grand_total: 0 });
  const [businessBreakdown, setBusinessBreakdown] = useState({ companies: [], total: {} });
  const [selectedMatrixRow, setSelectedMatrixRow] = useState(null);
  const [selectedBreakdownRow, setSelectedBreakdownRow] = useState(null);

  const years = [];
  const currentYear = dayjs().year();
  for (let i = currentYear - 5; i <= currentYear + 2; i++) {
    years.push(i.toString());
  }

  const monthOptions = [
    { label: "All Months", value: "" },
    { label: "Jan", value: "Jan" },
    { label: "Feb", value: "Feb" },
    { label: "Mar", value: "Mar" },
    { label: "Apr", value: "Apr" },
    { label: "May", value: "May" },
    { label: "Jun", value: "Jun" },
    { label: "Jul", value: "Jul" },
    { label: "Aug", value: "Aug" },
    { label: "Sep", value: "Sep" },
    { label: "Oct", value: "Oct" },
    { label: "Nov", value: "Nov" },
    { label: "Dec", value: "Dec" }
  ];

  useEffect(() => {
    fetchData();
  }, [year, month]);

  const fetchData = async () => {
    setLoading(true);
    try {
      let url = `api/reports/month-wise-business-report?year=${year}`;
      if (month) url += `&month=${encodeURIComponent(month)}`;
      if (fromDate && toDate) url += `&from=${fromDate}&to=${toDate}`;

      const res = await api.get(url);
      const resData = res?.data || {};

      if (resData.gross_matrix) {
        setGrossMatrix(resData.gross_matrix);
      } else {
        setGrossMatrix({ months: [], companies: [], monthly_totals: {}, grand_total: 0 });
      }

      if (resData.business_breakdown) {
        setBusinessBreakdown(resData.business_breakdown);
      } else {
        setBusinessBreakdown({ companies: [], total: {} });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val) => {
    const num = parseFloat(val || 0);
    return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // ARR (Average Room Rate) = Tariff / No of Nights
  const calcArr = (row) => {
    const nights = parseFloat(row?.nights || 0);
    return nights > 0 ? parseFloat(row?.tariff || 0) / nights : 0;
  };

  const exportToExcel = () => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [];

    // 1. Gross Matrix Section
    lines.push(`MONTH-WISE GROSS SALES MATRIX (${year})`);
    const matrixHeaders = ["COMPANY NAME", ...(grossMatrix.months || []).map(m => m.toUpperCase()), "TOTAL"];
    lines.push(matrixHeaders.map(escapeCsv).join(","));

    (grossMatrix.companies || []).forEach(c => {
      const row = [c.company_name];
      (grossMatrix.months || []).forEach(m => {
        row.push((c[m] || 0).toFixed(2));
      });
      row.push((c.total || 0).toFixed(2));
      lines.push(row.map(escapeCsv).join(","));
    });

    const matrixTotalRow = ["TOTAL"];
    (grossMatrix.months || []).forEach(m => {
      matrixTotalRow.push((grossMatrix.monthly_totals?.[m] || 0).toFixed(2));
    });
    matrixTotalRow.push((grossMatrix.grand_total || 0).toFixed(2));
    lines.push(matrixTotalRow.map(escapeCsv).join(","));

    lines.push(""); // Spacer line

    // 2. Business Breakdown Section
    lines.push(`COMPANY BUSINESS BREAKDOWN ${month ? `(${month})` : ''}`);
    const breakdownHeaders = ["COMPANY NAME", "TARIFF", "TAX", "GROSS", "NO OF NIGHTS", "ARR", "COMMISSION", "NET RATE", "ADDITIONAL SERVICE", "TOTAL GROSS"];
    lines.push(breakdownHeaders.map(escapeCsv).join(","));

    (businessBreakdown.companies || []).forEach(b => {
      lines.push([
        b.company_name,
        (b.tariff || 0).toFixed(2),
        (b.tax || 0).toFixed(2),
        (b.gross || 0).toFixed(2),
        b.nights || 0,
        calcArr(b).toFixed(2),
        (b.commission || 0).toFixed(2),
        (b.net_rate || 0).toFixed(2),
        (b.additional_service || 0).toFixed(2),
        (b.total_gross || ((b.gross || 0) + (b.additional_service || 0))).toFixed(2)
      ].map(escapeCsv).join(","));
    });

    if (businessBreakdown.total) {
      lines.push([
        businessBreakdown.total.company_name || "Total",
        (businessBreakdown.total.tariff || 0).toFixed(2),
        (businessBreakdown.total.tax || 0).toFixed(2),
        (businessBreakdown.total.gross || 0).toFixed(2),
        businessBreakdown.total.nights || 0,
        calcArr(businessBreakdown.total).toFixed(2),
        (businessBreakdown.total.commission || 0).toFixed(2),
        (businessBreakdown.total.net_rate || 0).toFixed(2),
        (businessBreakdown.total.additional_service || 0).toFixed(2),
        (businessBreakdown.total.total_gross || ((businessBreakdown.total.gross || 0) + (businessBreakdown.total.additional_service || 0))).toFixed(2)
      ].map(escapeCsv).join(","));
    }

    const csvContent = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Business_Report_${year}${month ? `_${month}` : ''}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1.5 }}>
      
      {/* Header Filter Bar */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5, bgcolor: "#000" }}>
        <Box sx={{ py: 1.5, px: 2, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
          
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            BUSINESS REPORT (MONTH & COMPANY WISE)
          </Typography>

          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            {/* Year Select */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>Year:</Typography>
              <Select
                size="small"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                sx={{ ...darkInputStyle, width: "90px" }}
              >
                {years.map(y => (
                  <MenuItem key={y} value={y}>{y}</MenuItem>
                ))}
              </Select>
            </Box>

            {/* Month Select */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>Month:</Typography>
              <Select
                size="small"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                sx={{ ...darkInputStyle, width: "110px" }}
              >
                {monthOptions.map(m => (
                  <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
                ))}
              </Select>
            </Box>

            {/* From Date */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>From:</Typography>
              <TextField
                type="date"
                size="small"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                sx={{ ...darkInputStyle, width: "135px" }}
              />
            </Box>

            {/* To Date */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>To:</Typography>
              <TextField
                type="date"
                size="small"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                sx={{ ...darkInputStyle, width: "135px" }}
              />
            </Box>

            {/* Search Button */}
            <Button
              variant="contained"
              size="small"
              onClick={fetchData}
              sx={{
                bgcolor: "#00d7d7",
                color: "#111c31",
                fontSize: "11px",
                fontWeight: "bold",
                height: "32px",
                px: 2,
                "&:hover": { bgcolor: "#00b8b8" }
              }}
            >
              SEARCH
            </Button>

            {/* Export Excel */}
            <Button
              variant="contained"
              size="small"
              onClick={exportToExcel}
              sx={{
                bgcolor: "#2e7d32",
                color: "#fff",
                fontSize: "11px",
                fontWeight: "bold",
                height: "32px",
                px: 2,
                "&:hover": { bgcolor: "#1b5e20" }
              }}
            >
              EXPORT EXCEL
            </Button>

            {/* Close */}
            <Button
              variant="contained"
              size="small"
              onClick={() => navigate("/room-master")}
              sx={{
                bgcolor: "#ff4d4d",
                color: "#fff",
                fontSize: "11px",
                fontWeight: "bold",
                height: "32px",
                px: 2,
                "&:hover": { bgcolor: "#d32f2f" }
              }}
            >
              CLOSE
            </Button>

          </Box>
        </Box>
      </Box>

      {/* Main Content Grid: 2 Tables */}
      <Grid container spacing={2}>
        
        {/* Table 1: Company-wise Month vs Monthly Gross Sales Grid (Gross Matrix) */}
        <Grid item xs={12} lg={6}>
          <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31 !important" }}>
            
            <Box sx={{ py: 1, px: 2, bgcolor: "#000", borderBottom: "1px solid #1c2b4d", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ color: "#00d7d7", fontWeight: "bold", fontSize: "13px", letterSpacing: "0.5px" }}>
                📊 MONTH-WISE GROSS SALES MATRIX ({year})
              </Typography>
            </Box>

            <TableContainer sx={{
              maxHeight: "calc(100vh - 210px)",
              '&::-webkit-scrollbar': { height: '8px', width: '8px' },
              '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
              '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
              overflowX: "auto",
              bgcolor: "#111c31 !important"
            }}>
              <Table stickyHeader size="small" sx={{ bgcolor: "#111c31 !important" }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "left" }}>COMPANY NAME</TableCell>
                    {(grossMatrix.months || []).map(m => (
                      <TableCell
                        key={m}
                        sx={{
                          ...tableHeaderStyle,
                          cursor: 'pointer',
                          bgcolor: month === m ? '#00d7d7' : tableHeaderStyle.bgcolor,
                          color: month === m ? '#111c31' : tableHeaderStyle.color,
                          '&:hover': { opacity: 0.85 }
                        }}
                        onClick={() => setMonth(m)}
                      >
                        {m.toUpperCase()}
                      </TableCell>
                    ))}
                    <TableCell sx={{ ...tableHeaderStyle, color: "#ffd700" }}>TOTAL</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={14} align="center" sx={{ py: 8 }}>
                        <CircularProgress size={24} color="inherit" />
                        <Typography sx={{ mt: 1.5, color: "#8faac8", fontSize: "12px" }}>Loading Matrix Data...</Typography>
                      </TableCell>
                    </TableRow>
                  ) : grossMatrix.companies && grossMatrix.companies.length > 0 ? (
                    <>
                      {grossMatrix.companies.map((row, index) => (
                        <TableRow
                          key={index}
                          hover
                          onClick={() => setSelectedMatrixRow(index)}
                          sx={{
                            '& td': { transition: 'background 0.25s ease' },
                            '&:hover td': { bgcolor: 'rgba(0, 215, 215, 0.15)' },
                            ...(selectedMatrixRow === index ? {
                              '& td': {
                                bgcolor: '#00d7d7 !important',
                                color: '#111c31 !important',
                                fontWeight: 'bold',
                              }
                            } : {}),
                            cursor: 'pointer',
                          }}
                        >
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left" }}>{row.company_name}</TableCell>
                          {(grossMatrix.months || []).map(m => (
                            <TableCell key={m} sx={{ ...cellStyle, textAlign: "right" }}>
                              {row[m] > 0 ? formatCurrency(row[m]) : "-"}
                            </TableCell>
                          ))}
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700" }}>
                            {formatCurrency(row.total)}
                          </TableCell>
                        </TableRow>
                      ))}

                      {/* Grand Monthly Totals Summary Row */}
                      <TableRow sx={{ bgcolor: "#0b1120 !important" }}>
                        <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                          TOTAL
                        </TableCell>
                        {(grossMatrix.months || []).map(m => (
                          <TableCell key={m} sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(grossMatrix.monthly_totals?.[m] || 0)}
                          </TableCell>
                        ))}
                        <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#00ff00", fontSize: "12px", bgcolor: "#0b1120 !important" }}>
                          {formatCurrency(grossMatrix.grand_total)}
                        </TableCell>
                      </TableRow>
                    </>
                  ) : (
                    <TableRow>
                      <TableCell colSpan={14} align="center" sx={{ py: 5, color: "#8faac8" }}>
                        No business matrix records found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>

          </Box>
        </Grid>

        {/* Table 2: Business Breakdown (Tariff, Tax, Gross, Commission, Net Rate, Additional Service, Total Gross) */}
        <Grid item xs={12} lg={6}>
          <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31 !important" }}>
            
            <Box sx={{ py: 1, px: 2, bgcolor: "#000", borderBottom: "1px solid #1c2b4d", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "13px", letterSpacing: "0.5px" }}>
                📋 COMPANY BUSINESS BREAKDOWN {month ? `(${month})` : ""}
              </Typography>
            </Box>

            <TableContainer sx={{
              maxHeight: "calc(100vh - 210px)",
              '&::-webkit-scrollbar': { height: '8px', width: '8px' },
              '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
              '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
              overflowX: "auto",
              bgcolor: "#111c31 !important"
            }}>
              <Table stickyHeader size="small" sx={{ bgcolor: "#111c31 !important" }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "left" }}>COMPANY NAME</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>TARIFF</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>TAX</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>GROSS</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>NO OF NIGHTS</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>ARR</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>COMMISSION</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right", color: "#00ff00" }}>NET RATE</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right" }}>ADDITIONAL SERVICE</TableCell>
                    <TableCell sx={{ ...tableHeaderStyle, textAlign: "right", color: "#ffd700" }}>TOTAL GROSS</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={10} align="center" sx={{ py: 8 }}>
                        <CircularProgress size={24} color="inherit" />
                        <Typography sx={{ mt: 1.5, color: "#8faac8", fontSize: "12px" }}>Loading Breakdown Data...</Typography>
                      </TableCell>
                    </TableRow>
                  ) : businessBreakdown.companies && businessBreakdown.companies.length > 0 ? (
                    <>
                      {businessBreakdown.companies.map((row, index) => (
                        <TableRow
                          key={index}
                          hover
                          onClick={() => setSelectedBreakdownRow(index)}
                          sx={{
                            '& td': { transition: 'background 0.25s ease' },
                            '&:hover td': { bgcolor: 'rgba(255, 215, 0, 0.15)' },
                            ...(selectedBreakdownRow === index ? {
                              '& td': {
                                bgcolor: '#ffd700 !important',
                                color: '#111c31 !important',
                                fontWeight: 'bold',
                              }
                            } : {}),
                            cursor: 'pointer',
                          }}
                        >
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left" }}>{row.company_name}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.tariff)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.tax)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right", fontWeight: "bold" }}>{formatCurrency(row.gross)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{row.nights || 0}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(calcArr(row))}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right", color: "#ff6b6b" }}>{formatCurrency(row.commission)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right", fontWeight: "bold", color: "#00ff00" }}>{formatCurrency(row.net_rate)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{formatCurrency(row.additional_service)}</TableCell>
                          <TableCell sx={{ ...cellStyle, textAlign: "right", fontWeight: "bold", color: "#ffd700" }}>{formatCurrency(row.total_gross || ((row.gross || 0) + (row.additional_service || 0)))}</TableCell>
                        </TableRow>
                      ))}

                      {/* Total Row */}
                      {businessBreakdown.total && (
                        <TableRow sx={{ bgcolor: "#0b1120 !important" }}>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "left", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {businessBreakdown.total.company_name || "Total"}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.tariff)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.tax)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.gross)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {businessBreakdown.total.nights || 0}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(calcArr(businessBreakdown.total))}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ff6b6b", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.commission)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#00ff00", fontSize: "12px", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.net_rate)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#ffd700", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.additional_service)}
                          </TableCell>
                          <TableCell sx={{ ...cellStyle, fontWeight: "bold", textAlign: "right", color: "#00ff00", fontSize: "12px", bgcolor: "#0b1120 !important" }}>
                            {formatCurrency(businessBreakdown.total.total_gross || ((businessBreakdown.total.gross || 0) + (businessBreakdown.total.additional_service || 0)))}
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ) : (
                    <TableRow>
                      <TableCell colSpan={10} align="center" sx={{ py: 5, color: "#8faac8" }}>
                        No breakdown records found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>

          </Box>
        </Grid>

      </Grid>

    </Box>
  );
}
