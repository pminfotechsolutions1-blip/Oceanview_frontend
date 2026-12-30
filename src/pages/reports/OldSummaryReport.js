import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableContainer,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Pagination,
  Select,
  MenuItem,
  FormControl,
  TextField
} from "@mui/material";
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CloseIcon from '@mui/icons-material/Close';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';

import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

const tableHeaderStyle = {
  bgcolor: "#1a3e6f",
  color: "#ffffff",
  fontSize: "11px",
  fontWeight: "bold",
  border: "1px solid #e0e0e0",
  textAlign: "left",
  whiteSpace: "nowrap",
  py: 0.4,
  px: 1,
  lineHeight: 1.2
};

const cellStyle = {
  color: "#000000",
  fontSize: "11px",
  fontWeight: "500",
  border: "1px solid #e8e8e8",
  textAlign: "left",
  whiteSpace: "nowrap",
  py: 0.6,
  px: 1,
  bgcolor: "#ffffff"
};

export default function OldSummaryReport() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [data, setData] = useState([]);
  const [fromDate, setFromDate] = useState(dayjs().startOf('month').format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [searchTerm, setSearchTerm] = useState("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  // Pagination states
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [totalRecords, setTotalRecords] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [summaryData, setSummaryData] = useState(null);

  const fileInputRef = useRef(null);

  const flattenRow = (item) => {
    if (!item || typeof item !== 'object') return {};
    const { extra_data, created_at, updated_at, id, ...rest } = item;
    
    let extraFields = {};
    if (extra_data && typeof extra_data === 'object') {
      extraFields = extra_data;
    } else if (typeof extra_data === 'string') {
      try {
        extraFields = JSON.parse(extra_data);
      } catch (e) {
        extraFields = {};
      }
    }

    return {
      ...rest,
      ...extraFields
    };
  };

  const buildQueryString = (overridePage = page, overridePerPage = perPage, isExport = false, customFrom = fromDate, customTo = toDate) => {
    let queryParams = [];
    let _from = customFrom !== undefined ? customFrom : fromDate;
    let _to = customTo !== undefined ? customTo : toDate;

    if (_from) queryParams.push(`from_date=${_from}`);
    if (_to) queryParams.push(`to_date=${_to}`);

    if (searchTerm && searchTerm.trim()) {
      queryParams.push(`search=${encodeURIComponent(searchTerm.trim())}`);
    }

    if (isExport) {
      queryParams.push(`per_page=all`);
    } else {
      queryParams.push(`page=${overridePage}`);
      queryParams.push(`per_page=${overridePerPage}`);
    }

    return queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
  };

  const fetchData = useCallback(async (targetPage = 1, targetPerPage = perPage, customFrom = fromDate, customTo = toDate) => {
    setLoading(true);
    try {
      let _from = customFrom !== undefined ? customFrom : fromDate;
      let _to = customTo !== undefined ? customTo : toDate;

      let queryParams = [];
      if (_from) queryParams.push(`from_date=${_from}`);
      if (_to) queryParams.push(`to_date=${_to}`);

      if (searchTerm && searchTerm.trim()) {
        queryParams.push(`search=${encodeURIComponent(searchTerm.trim())}`);
      }

      queryParams.push(`page=${targetPage}`);
      queryParams.push(`per_page=${targetPerPage}`);

      const queryString = `?${queryParams.join('&')}`;
      const url = `api/reports/old-summary-report${queryString}`;

      const res = await api.get(url);
      const resData = res?.data || {};

      const rawList = resData?.data || (Array.isArray(resData) ? resData : []);
      const list = Array.isArray(rawList) ? rawList.map(flattenRow) : [];
      setData(list);

      // Pagination metadata
      if (resData.total_records !== undefined) {
        setTotalRecords(resData.total_records || 0);
      } else if (resData.total !== undefined) {
        setTotalRecords(resData.total || 0);
      } else {
        setTotalRecords(Array.isArray(list) ? list.length : 0);
      }

      if (resData.last_page !== undefined) {
        setLastPage(resData.last_page || 1);
      } else if (resData.total_records && targetPerPage) {
        setLastPage(Math.ceil(resData.total_records / targetPerPage) || 1);
      } else {
        setLastPage(1);
      }

      if (resData.current_page) {
        setPage(resData.current_page);
      }

      if (resData.summary) {
        setSummaryData(resData.summary);
      } else {
        setSummaryData(null);
      }

    } catch (e) {
      console.error("Failed to fetch old summary report data", e);
      toast.error("Failed to fetch Old Summary Report data");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, searchTerm, perPage]);

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchData(1, perPage, fromDate, toDate);
    }, 350);
    return () => clearTimeout(handler);
  }, [fromDate, toDate, perPage, searchTerm]);

  const handlePageChange = (event, newPage) => {
    setPage(newPage);
    fetchData(newPage, perPage, fromDate, toDate);
  };

  const handlePerPageChange = (event) => {
    const newPerPage = parseInt(event.target.value, 10);
    setPerPage(newPerPage);
    setPage(1);
    fetchData(1, newPerPage, fromDate, toDate);
  };

  const handleFileUpload = async () => {
    if (!selectedFile) {
      toast.warning("Please select a file to upload (.xls, .xlsx, .csv)");
      return;
    }

    const fileExt = selectedFile.name.split('.').pop().toLowerCase();
    if (!['xls', 'xlsx', 'csv'].includes(fileExt)) {
      toast.warning("Invalid file type. Only .xls, .xlsx, or .csv files are supported.");
      return;
    }

    setUploading(true);
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", selectedFile);

      const url = `${api.baseURL}api/reports/upload-old-summary`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {}),
          Accept: "application/json"
        },
        body: formData
      });

      const resData = await response.json();

      if (response.ok && (resData.status === true || resData.success || resData.message)) {
        toast.success(resData.message || "Old Summary Report uploaded successfully!");
        setUploadModalOpen(false);
        setSelectedFile(null);
        fetchData(1, perPage);
      } else {
        toast.error(resData.message || resData.error || "Failed to upload file");
      }
    } catch (err) {
      console.error("File upload error", err);
      toast.error("Error uploading file. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await api.delete("api/reports/old-summary-report/all");
      const resData = res?.data || {};
      toast.success(resData.message || resData.messages || "All old summary report entries cleared successfully!");
      setClearModalOpen(false);
      fetchData(1, perPage);
    } catch (err) {
      console.error("Clear all entries error", err);
      toast.error(err?.response?.data?.message || err?.response?.data?.messages || "Failed to clear entries. Please try again.");
    } finally {
      setClearing(false);
    }
  };

  const downloadExcel = async () => {
    setDownloadingExcel(true);
    try {
      let exportData = data;
      // If total records > current loaded page data, fetch full data via per_page=all
      if (totalRecords > data.length || data.length === 0) {
        const queryString = buildQueryString(1, 20, true);
        const url = `api/reports/old-summary-report${queryString}`;
        const res = await api.get(url);
        const resData = res?.data || {};
        const fullList = resData?.data || (Array.isArray(resData) ? resData : []);
        if (Array.isArray(fullList) && fullList.length > 0) {
          exportData = fullList.map(flattenRow);
        }
      }

      if (!exportData || exportData.length === 0) {
        toast.warning("No data available to download");
        return;
      }

      const sampleRow = exportData[0] || {};
      const keys = getVisibleKeys(sampleRow);
      const headers = keys.map(k => k.replace(/_/g, ' ').toUpperCase());

      const escapeCsv = (val) => {
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const rows = exportData.map(row =>
        keys.map(k => escapeCsv(row[k]))
      );

      const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows.map(r => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const _fromDate = dayjs(fromDate).format("DD-MM-YYYY");
      const _toDate = dayjs(toDate).format("DD-MM-YYYY");
      link.href = URL.createObjectURL(blob);
      link.download = `Old_Summary_Report_${_fromDate}_to_${_toDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`Exported ${exportData.length} records to CSV successfully!`);
    } catch (err) {
      console.error("Excel download error", err);
      toast.error("Failed to export Excel report.");
    } finally {
      setDownloadingExcel(false);
    }
  };

  const EXCLUDED_KEYS = ['extra_data', 'id', 'created_at', 'updated_at'];

  const getVisibleKeys = (sampleRow) => {
    if (!sampleRow || typeof sampleRow !== 'object') return [];
    return Object.keys(sampleRow).filter(
      key => !EXCLUDED_KEYS.includes(key.toLowerCase())
    );
  };

  // Determine table columns dynamically from data
  const getTableColumns = () => {
    if (data.length === 0) {
      return ["SL NO", "DATE", "ROOM NO", "GUEST NAME", "COMPANY NAME", "BOOKING ID", "AMOUNT", "PAYMENT MODE", "REMARK"];
    }
    const sample = data[0];
    const visibleKeys = getVisibleKeys(sample);
    return visibleKeys.map(key => key.replace(/_/g, ' ').toUpperCase());
  };

  const formatCellValue = (key, value) => {
    if (value === null || value === undefined || value === '') return '-';
    
    const lowerKey = String(key).toLowerCase();
    const isDateField = lowerKey.includes('date') || lowerKey === 'dt';

    if (isDateField && typeof value === 'string') {
      const trimmed = value.trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        const d = dayjs(trimmed);
        if (d.isValid()) {
          return d.format('DD-MM-YYYY');
        }
      }
    }

    return String(value);
  };

  const tableColumns = getTableColumns();

  const calculateSummary = () => {
    if (summaryData) {
      return {
        cash: parseFloat(summaryData.cash || summaryData.total_cash || 0),
        upi: parseFloat(summaryData.upi || summaryData.total_upi || 0),
        card: parseFloat(summaryData.card || summaryData.total_card || 0),
        cheque: parseFloat(summaryData.cheque || summaryData.total_cheque || 0),
        bank: parseFloat(summaryData.bank || summaryData.total_bank || 0),
        credit: parseFloat(summaryData.credit || summaryData.total_credit || 0),
        refund: parseFloat(summaryData.refund || summaryData.total_refund || 0),
        total_adv: parseFloat(summaryData.total_adv || summaryData.total_advance || summaryData.advance || 0),
        total_inv: parseFloat(summaryData.total_inv || summaryData.total_invoice || summaryData.total_gross || summaryData.amount || 0)
      };
    }

    const summary = {
      cash: 0,
      upi: 0,
      card: 0,
      cheque: 0,
      bank: 0,
      credit: 0,
      refund: 0,
      total_adv: 0,
      total_inv: 0
    };

    if (Array.isArray(data)) {
      data.forEach(row => {
        summary.cash += parseFloat(row.cash || 0);
        summary.upi += parseFloat(row.upi || 0);
        summary.card += parseFloat(row.card || 0);
        summary.cheque += parseFloat(row.cheque || 0);
        summary.bank += parseFloat(row.bank || 0);
        summary.credit += parseFloat(row.credit || 0);
        summary.refund += parseFloat(row.refund || 0);
        summary.total_adv += parseFloat(row.total_adv || row.advance || 0);
        summary.total_inv += parseFloat(row.total_invoice || row.total_inv || row.amount || 0);
      });
    }

    return summary;
  };

  const summary = calculateSummary();

  return (
    <Box sx={{ bgcolor: "#ffffff", minHeight: "100vh", p: 1 }}>
      {/* Header Filter Bar */}
      <Box sx={{
        bgcolor: "#0b1220", p: 1.5, mb: 1, borderRadius: "4px", border: "1px solid #1c2b4d",
        display: "flex", flexDirection: "column", gap: 1.5
      }}>
        {/* Top Row: Date Filters, Search, Helper Text & Actions */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>FROM:</Typography>
            <TextField
              type="date"
              size="small"
              value={fromDate || ""}
              onChange={(e) => setFromDate(e.target.value)}
              InputProps={{
                style: { colorScheme: "dark" }
              }}
              sx={{
                bgcolor: "#1a243a",
                borderRadius: "4px",
                width: "145px",
                "& .MuiOutlinedInput-root": {
                  height: "28px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: "#ffffff !important",
                  "& fieldset": { borderColor: "#2a3b5c" },
                  "&:hover fieldset": { borderColor: "#4a5d84" },
                  "&.Mui-focused fieldset": { borderColor: "#2563eb" },
                  "& input": {
                    color: "#ffffff !important",
                    WebkitTextFillColor: "#ffffff !important",
                    py: 0.5,
                    px: 1,
                    colorScheme: "dark"
                  }
                }
              }}
            />
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>TO:</Typography>
            <TextField
              type="date"
              size="small"
              value={toDate || ""}
              onChange={(e) => setToDate(e.target.value)}
              InputProps={{
                style: { colorScheme: "dark" }
              }}
              sx={{
                bgcolor: "#1a243a",
                borderRadius: "4px",
                width: "145px",
                "& .MuiOutlinedInput-root": {
                  height: "28px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: "#ffffff !important",
                  "& fieldset": { borderColor: "#2a3b5c" },
                  "&:hover fieldset": { borderColor: "#4a5d84" },
                  "&.Mui-focused fieldset": { borderColor: "#2563eb" },
                  "& input": {
                    color: "#ffffff !important",
                    WebkitTextFillColor: "#ffffff !important",
                    py: 0.5,
                    px: 1,
                    colorScheme: "dark"
                  }
                }
              }}
            />
          </Box>

          <Button
            variant="contained" size="small" onClick={() => fetchData(1, perPage, fromDate, toDate)}
            sx={{ bgcolor: "#2563eb", color: "#fff", "&:hover": { bgcolor: "#1d4ed8" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", px: 1.5, height: "28px" }}
          >GET DATA</Button>

          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>SEARCH:</Typography>
            <TextField
              size="small"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData(1, perPage, fromDate, toDate)}
              sx={{
                bgcolor: "#1a243a",
                borderRadius: "4px",
                width: "140px",
                "& .MuiOutlinedInput-root": {
                  height: "28px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: "#ffffff !important",
                  "& fieldset": { borderColor: "#2a3b5c" },
                  "&:hover fieldset": { borderColor: "#4a5d84" },
                  "&.Mui-focused fieldset": { borderColor: "#2563eb" },
                  "& input": {
                    color: "#ffffff !important",
                    WebkitTextFillColor: "#ffffff !important",
                    py: 0.5,
                    px: 1
                  }
                }
              }}
            />
            <Typography sx={{ color: "#eab308", fontSize: "11px", fontWeight: "bold", ml: 0.5 }}>
              Guest Name / Phone / Invoice / Booking ID
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 1, ml: "auto", flexWrap: "wrap", alignItems: "center" }}>
            <Button
              variant="contained"
              size="small"
              onClick={() => setUploadModalOpen(true)}
              startIcon={<CloudUploadIcon sx={{ fontSize: '16px !important' }} />}
              sx={{ bgcolor: "#673ab7", color: "#fff", "&:hover": { bgcolor: "#512da8" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", px: 1.5, height: "28px" }}
            >
              UPLOAD EXCEL / CSV
            </Button>

            <Button
              variant="contained"
              size="small"
              onClick={() => setClearModalOpen(true)}
              startIcon={<DeleteSweepIcon sx={{ fontSize: '16px !important' }} />}
              sx={{ bgcolor: "#e65100", color: "#fff", "&:hover": { bgcolor: "#b23c00" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", px: 1.5, height: "28px" }}
            >
              CLEAR ALL ENTRIES
            </Button>
          </Box>
        </Box>

        {/* Bottom Row: Excel Button & Summary Metrics Inline */}
        <Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 2,
          bgcolor: "#070d18",
          p: "6px 12px",
          borderRadius: "4px",
          border: "1px solid #142036",
          flexWrap: "wrap"
        }}>
          <Button
            variant="contained"
            size="small"
            onClick={downloadExcel}
            disabled={downloadingExcel}
            startIcon={downloadingExcel ? <CircularProgress size={14} color="inherit" /> : null}
            sx={{ bgcolor: "#16a34a", color: "#fff", "&:hover": { bgcolor: "#15803d" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", px: 1.5, height: "26px" }}
          >
            {downloadingExcel ? "EXPORTING..." : "EXCEL"}
          </Button>

          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>CASH</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.cash.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>UPI</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.upi.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>CARD</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.card.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>CHEQUE</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.cheque.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>BANK</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.bank.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>CREDIT</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.credit.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>REFUND</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.refund.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>TOTAL ADV</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.total_adv.toFixed(2)}</Typography>
          </Box>
          <Box sx={{ textAlign: "center", px: 0.5 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold" }}>TOTAL INV</Typography>
            <Typography sx={{ color: "#ffffff", fontSize: "12px", fontWeight: "bold" }}>{summary.total_inv.toFixed(2)}</Typography>
          </Box>
        </Box>
      </Box>

      {/* Main Report Table Container */}
      <Box sx={{ border: "1px solid #e0e0e0", borderRadius: "4px", overflow: "hidden", bgcolor: "#ffffff" }}>
        <TableContainer sx={{
          maxHeight: "calc(100vh - 160px)",
          '&::-webkit-scrollbar': { height: '8px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#f0f0f0' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#aaa', borderRadius: '4px' },
          bgcolor: "#ffffff !important"
        }}>
          <Table size="small" stickyHeader sx={{ minWidth: "1000px", bgcolor: "#ffffff !important", tableLayout: "auto", borderCollapse: "collapse" }}>
            <TableHead>
              <TableRow>
                {tableColumns.map((col, idx) => {
                  const isAdvance = String(col).includes("ADVANCE");
                  return (
                    <TableCell
                      key={idx}
                      sx={{
                        ...tableHeaderStyle,
                        ...(isAdvance ? { maxWidth: "200px", minWidth: "140px", whiteSpace: "normal" } : {})
                      }}
                    >
                      {col}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableHead>
            <TableBody sx={{ bgcolor: "#ffffff !important" }}>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={tableColumns.length} align="center" sx={{ py: 8, border: "1px solid #e8e8e8" }}>
                    <CircularProgress color="primary" size={36} />
                    <Typography sx={{ mt: 1.5, color: "#555", fontSize: "13px" }}>Loading Old Summary Report (Page {page})...</Typography>
                  </TableCell>
                </TableRow>
              ) : data.length === 0 ? (
                <>
                  <TableRow>
                    <TableCell colSpan={tableColumns.length} align="center" sx={{ py: 4, color: "#888", fontSize: "13px", fontWeight: "500" }}>
                      No old summary report records found for the selected date range.
                    </TableCell>
                  </TableRow>
                  {Array.from({ length: 10 }).map((_, i) => (
                    <TableRow key={`empty-${i}`}>
                      {tableColumns.map((_, j) => (
                        <TableCell key={j} sx={{ ...cellStyle, py: 1.2, color: "transparent" }}>&nbsp;</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </>
              ) : data.map((row, idx) => {
                const keys = getVisibleKeys(row);
                return (
                  <TableRow
                    key={idx}
                    hover
                    onClick={() => setSelectedRow(idx)}
                    sx={{
                      bgcolor: idx % 2 === 0 ? "#ffffff" : "#f5f7fa",
                      '& td': { transition: 'background 0.2s ease' },
                      '&:hover td': { bgcolor: '#dbeafe' },
                      ...(selectedRow === idx ? {
                        '& td': {
                          bgcolor: '#1a73e8 !important',
                          color: '#FFFFFF !important',
                          fontWeight: 'bold',
                        }
                      } : {}),
                      cursor: 'pointer',
                    }}
                  >
                    {keys.map((key, kIdx) => {
                      const isAdvance = String(key).toUpperCase().includes("ADVANCE");
                      return (
                        <TableCell
                          key={kIdx}
                          sx={{
                            ...cellStyle,
                            textAlign: typeof row[key] === 'number' ? 'right' : 'left',
                            ...(isAdvance ? {
                              maxWidth: "200px",
                              whiteSpace: "normal",
                              wordBreak: "break-word",
                              fontSize: "10px",
                              lineHeight: 1.3
                            } : {})
                          }}
                        >
                          {formatCellValue(key, row[key])}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Server-side Pagination Bar */}
        <Box sx={{
          p: 1,
          bgcolor: "#f0f4f8",
          borderTop: "1px solid #c0c0c0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1
        }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ fontSize: "12px", color: "#444", fontWeight: "500" }}>Records per page:</Typography>
            <FormControl size="small">
              <Select
                value={perPage}
                onChange={handlePerPageChange}
                sx={{
                  bgcolor: "#ffffff",
                  fontSize: "12px",
                  height: "28px",
                  "& .MuiSelect-select": { py: 0.5, px: 1 }
                }}
              >
                <MenuItem value={20}>20</MenuItem>
                <MenuItem value={50}>50</MenuItem>
                <MenuItem value={100}>100</MenuItem>
                <MenuItem value={200}>200</MenuItem>
              </Select>
            </FormControl>

            <Typography sx={{ fontSize: "12px", color: "#666", ml: 1 }}>
              Showing {data.length > 0 ? (page - 1) * perPage + 1 : 0} - {Math.min(page * perPage, totalRecords)} of {totalRecords} records
            </Typography>
          </Box>

          <Pagination
            count={lastPage}
            page={page}
            onChange={handlePageChange}
            color="primary"
            size="small"
            showFirstButton
            showLastButton
            sx={{
              "& .MuiPaginationItem-root": { fontSize: "12px", fontWeight: "bold" }
            }}
          />
        </Box>
      </Box>

      {/* Upload File Modal */}
      <Dialog
        open={uploadModalOpen}
        onClose={() => !uploading && setUploadModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "#ffffff !important",
            color: "#111111 !important",
            borderRadius: "8px",
            boxShadow: 24,
            overflow: "hidden"
          }
        }}
      >
        <DialogTitle sx={{ bgcolor: "#111C31 !important", color: "#ffffff !important", display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
          <Typography sx={{ fontWeight: 'bold', fontSize: '15px', color: "#ffffff !important" }}>Upload Old Summary Report (.xls / .xlsx / .csv)</Typography>
          <IconButton onClick={() => setUploadModalOpen(false)} disabled={uploading} sx={{ color: '#ffffff !important' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 3, bgcolor: "#ffffff !important" }}>
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <CloudUploadIcon sx={{ fontSize: 54, color: '#673ab7', mb: 1 }} />
            <Typography sx={{ fontSize: '14px', color: '#333333 !important', mb: 2, fontWeight: 500 }}>
              Select your Excel or CSV file containing the old summary data to upload to the system.
            </Typography>

            <input
              type="file"
              ref={fileInputRef}
              accept=".xls,.xlsx,.csv"
              style={{ display: 'none' }}
              onChange={(e) => setSelectedFile(e.target.files[0] || null)}
            />

            <Button
              variant="contained"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              sx={{
                bgcolor: "#673ab7 !important",
                color: "#ffffff !important",
                "&:hover": { bgcolor: "#512da8 !important" },
                textTransform: "none",
                px: 3,
                py: 1,
                fontWeight: "bold",
                "&.Mui-disabled": { bgcolor: "#b39ddb !important", color: "#ffffff !important" }
              }}
            >
              {selectedFile ? 'Change File' : 'Browse File'}
            </Button>

            {selectedFile && (
              <Box sx={{ mt: 2.5, p: 2, bgcolor: '#f0f3ff !important', borderRadius: '6px', border: '1px solid #c5cae9', display: 'inline-block', width: '100%' }}>
                <Typography sx={{ fontSize: '13px', fontWeight: 'bold', color: '#1a237e !important', wordBreak: 'break-all' }}>
                  Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: "#f5f7fa !important", borderTop: "1px solid #e0e0e0" }}>
          <Button
            onClick={() => setUploadModalOpen(false)}
            disabled={uploading}
            sx={{ color: '#333333 !important', fontWeight: 'bold', textTransform: 'none', px: 2 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleFileUpload}
            disabled={!selectedFile || uploading}
            startIcon={uploading ? <CircularProgress size={16} sx={{ color: '#ffffff !important' }} /> : null}
            sx={{
              bgcolor: "#2e7d32 !important",
              color: "#ffffff !important",
              "&:hover": { bgcolor: "#1b5e20 !important" },
              textTransform: "none",
              fontWeight: "bold",
              px: 3,
              "&.Mui-disabled": { bgcolor: "#a5d6a7 !important", color: "#ffffff !important" }
            }}
          >
            {uploading ? "Uploading File..." : "Upload File"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Clear All Confirmation Modal */}
      <Dialog
        open={clearModalOpen}
        onClose={() => !clearing && setClearModalOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "#ffffff !important",
            color: "#111111 !important",
            borderRadius: "8px",
            boxShadow: 24,
            overflow: "hidden"
          }
        }}
      >
        <DialogTitle sx={{ bgcolor: "#d32f2f !important", color: "#ffffff !important", display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
          <Typography sx={{ fontWeight: 'bold', fontSize: '15px', color: "#ffffff !important" }}>Confirm Clear All Entries</Typography>
          <IconButton onClick={() => setClearModalOpen(false)} disabled={clearing} sx={{ color: '#ffffff !important' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 3, bgcolor: "#ffffff !important" }}>
          <Typography sx={{ fontSize: '13px', color: '#333333 !important', textAlign: 'center', my: 1, fontWeight: 500 }}>
            Are you sure you want to <strong>delete all old summary report entries</strong>? This action will clear all records from the database and cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: "#f5f7fa !important", borderTop: "1px solid #e0e0e0" }}>
          <Button onClick={() => setClearModalOpen(false)} disabled={clearing} sx={{ color: '#333333 !important', fontWeight: 'bold', textTransform: 'none', px: 2 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleClearAll}
            disabled={clearing}
            startIcon={clearing ? <CircularProgress size={16} sx={{ color: '#ffffff !important' }} /> : <DeleteSweepIcon />}
            sx={{
              bgcolor: "#d32f2f !important",
              color: "#ffffff !important",
              "&:hover": { bgcolor: "#b71c1c !important" },
              textTransform: "none",
              fontWeight: "bold",
              px: 3,
              "&.Mui-disabled": { bgcolor: "#ef9a9a !important", color: "#ffffff !important" }
            }}
          >
            {clearing ? "Deleting All..." : "Yes, Clear All"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
