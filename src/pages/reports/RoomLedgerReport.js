import React, { useState, useEffect, useCallback } from "react";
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
    Grid,
    TextField,
    Select,
    MenuItem,
    InputAdornment,
    IconButton,
    Checkbox,
    FormControlLabel
} from "@mui/material";

import { Search, Clear, CreditCard, Handshake, Print, History } from "@mui/icons-material";

import dayjs from "dayjs";
import { toast } from "react-toastify";

import API from "../../API/API";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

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

// Columns hidden on mobile: only ROOM NO, Bill Details, Addi.. Details and Actions are shown there
const hideOnMobile = { display: { xs: "none", md: "table-cell" } };

const cellStyle = {
    color: "#D1D3D4",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid #1c2b4d",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 0.5
};

export default function RoomLedgerReport() {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [summary, setSummary] = useState(null);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [selectedRow, setSelectedRow] = useState(null);

    const [historyData, setHistoryData] = useState(null);
    const [historyOpen, setHistoryOpen] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [balanceOnly, setBalanceOnly] = useState(true);

    // "Balance" tick: only rooms with a room or additional-services balance
    const visibleRows = balanceOnly
        ? data.filter((row) => parseFloat(row.balance || 0) > 0 || parseFloat(row.addl_bal || 0) > 0)
        : data;

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedQuery(searchQuery);
        }, 400);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    useEffect(() => {
        setSelectedRow(null);
    }, [debouncedQuery, balanceOnly]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            let url = `api/room-wise-ledgers?date=${selectedDate}`;
            if (debouncedQuery) {
                url += `&search=${encodeURIComponent(debouncedQuery)}`;
            }
            const res = await api.get(url);
            const result = res?.data || {};
            setData(result.data || []);
            setSummary(result.summary || null);
        } catch (e) {
            toast.error("Failed to fetch ledger data");
        } finally {
            setLoading(false);
        }
    }, [selectedDate, debouncedQuery]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleKeyDown = (e) => {
        if (e.key === "Enter") {
            setDebouncedQuery(searchQuery);
        }
    };

    const handleClearSearch = () => {
        setSearchQuery("");
        setDebouncedQuery("");
    };

    const fetchHistory = async (id) => {
        try {
            const res = await api.get(`api/room-wise-ledgers/${id}/history`);
            setHistoryData(res?.data || null);
            setHistoryOpen(true);
        } catch (e) {
            toast.error("Failed to fetch history");
        }
    };

    const handleDirectSettle = async (row) => {
        if (parseFloat(row.addl_bal || 0) <= 0) {
            toast.info(`Room ${row.room_number} has no additional services balance to settle`);
            return;
        }
        if (!await appConfirm(`Are you sure you want to settle Room ${row.room_number}?`)) return;
        setLoading(true);
        try {
            await api.post(`api/room-wise-ledgers/${row.id}/settle`);
            toast.success("Settlement successful");
            fetchData();
        } catch (e) {
            toast.error(e.response?.data?.message || "Settlement failed");
            setLoading(false);
        }
    };

    const handleToggleCredit = async (row) => {
        const isCredit = parseFloat(row.btc) > 0;
        const msg = isCredit ? "Cancel Credit and move to Balance?" : "Move balance to credit?";
        if (!await appConfirm(msg)) return;
        try {
            await api.post(`api/room-wise-ledgers/toggle-credit-by-checkin/${row.check_in_id}`);
            toast.success(isCredit ? "Credit Cancelled" : "Moved to Credit Accounts");
            fetchData();
        } catch (e) {
            toast.error(e.response?.data?.message || (isCredit ? "Failed to cancel credit" : "Failed to move to credit"));
        }
    };

    const handlePrintRow = (row) => {
        const printWindow = window.open('', '_blank');
        const totalBal = parseFloat(row.balance || 0).toFixed(2);
        const content = `
      <html>
        <head>
          <title>Room Ledger - Room ${row.room_number}</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #333; line-height: 1.6; }
            .header { text-align: center; border-bottom: 3px double #333; padding-bottom: 12px; margin-bottom: 25px; }
            .hotel-title { font-size: 24px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin: 0; color: #008080; }
            .report-title { font-size: 16px; color: #666; margin: 5px 0 0 0; font-weight: 500; }
            .info-table, .details-table { width: 100%; border-collapse: collapse; margin-bottom: 25px; }
            .info-table td { padding: 6px 10px; font-size: 14px; }
            .info-label { font-weight: bold; color: #555; width: 150px; }
            .info-value { color: #000; }
            .details-table th, .details-table td { border: 1px solid #ddd; padding: 10px; font-size: 13px; text-align: right; }
            .details-table th { background: #f5f5f5; font-weight: bold; color: #333; text-align: center; }
            .details-table td.text-left { text-align: left; }
            .details-table td.text-center { text-align: center; }
            .total-row { font-weight: bold; background-color: #fafafa; }
            .total-row td { border-top: 2px solid #333; }
            .highlight-due { color: #d32f2f; font-weight: bold; }
            .highlight-paid { color: #2e7d32; font-weight: bold; }
            .footer { margin-top: 50px; border-top: 1px solid #ddd; padding-top: 15px; font-size: 12px; text-align: center; color: #777; }
            @media print {
              body { padding: 10px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="hotel-title">PRESENT ROOM STATUS RECORD</div>
            <div class="report-title">Roomwise Ledger Statement</div>
          </div>
          
          <table class="info-table">
            <tr>
              <td class="info-label">Room Number:</td>
              <td class="info-value"><strong>${row.room_number}</strong> (${row.booking_type || 'N/A'})</td>
              <td class="info-label">Bill Date:</td>
              <td class="info-value">${row.date || 'N/A'}</td>
            </tr>
            <tr>
              <td class="info-label">Guest Name:</td>
              <td class="info-value"><strong>${row.guest_name || 'N/A'}</strong></td>
              <td class="info-label">Company Name:</td>
              <td class="info-value">${row.company_name || 'N/A'}</td>
            </tr>
            <tr>
              <td class="info-label">Booking Type:</td>
              <td class="info-value">${row.room_type || 'N/A'}</td>
              <td class="info-label">Food Plan:</td>
              <td class="info-value">${row.food_plan || 'N/A'}</td>
            </tr>
          </table>

          <table class="details-table">
            <thead>
              <tr>
                <th class="text-left">Description</th>
                <th>Charges (₹)</th>
                <th>Paid (₹)</th>
                <th>Balance (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="text-left">Room Tariff & Services (Bill)</td>
                <td>₹${parseFloat(row.bill_amt || 0).toFixed(2)}</td>
                <td>₹${parseFloat(row.pay || 0).toFixed(2)}</td>
                <td class="highlight-due">₹${parseFloat(row.balance || 0).toFixed(2)}</td>
              </tr>
              <tr>
                <td class="text-left">Additional Services</td>
                <td>₹${parseFloat(row.addl_serv || 0).toFixed(2)}</td>
                <td>₹${parseFloat(row.addl_paid || 0).toFixed(2)}</td>
                <td class="highlight-due">₹${parseFloat(row.addl_bal || 0).toFixed(2)}</td>
              </tr>
              <tr class="total-row">
                <td class="text-left">Total Summary</td>
                <td>₹${parseFloat(row.total || 0).toFixed(2)}</td>
                <td class="highlight-paid">₹${(parseFloat(row.pay || 0) + parseFloat(row.btc || 0)).toFixed(2)}</td>
                <td class="highlight-due">₹${totalBal}</td>
              </tr>
            </tbody>
          </table>

          <h3 style="font-size: 14px; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-top: 30px;">Payment Breakdown</h3>
          <table class="info-table" style="margin-bottom: 10px;">
            <tr>
              <td class="info-label">Cash Paid:</td>
              <td class="info-value">₹${parseFloat(row.cash || 0).toFixed(2)}</td>
              <td class="info-label">UPI Paid:</td>
              <td class="info-value">₹${parseFloat(row.upi || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td class="info-label">Bank Paid:</td>
              <td class="info-value">₹${parseFloat(row.bank || 0).toFixed(2)}</td>
              <td class="info-label">Credit (BTC):</td>
              <td class="info-value">₹${parseFloat(row.btc || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td class="info-label">Refunded:</td>
              <td class="info-value">₹${parseFloat(row.refund || 0).toFixed(2)}</td>
              <td class="info-label"></td>
              <td class="info-value"></td>
            </tr>
          </table>

          <div class="footer">
            <p>This is an official computer-generated statement of account.</p>
            <p>Printed on: ${new Date().toLocaleString()}</p>
          </div>

          <script>
            window.onload = () => {
              window.print();
              window.close();
            };
          </script>
        </body>
      </html>
    `;
        printWindow.document.write(content);
        printWindow.document.close();
    };


    return (
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 1 }}>
            {/* Header Summary Bar */}
            <Box sx={{
                bgcolor: "#111c31", p: 1, mb: 1.5, borderRadius: "4px", border: "1px solid #1c2b4d",
                display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap"
            }}>
                <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", whiteSpace: "nowrap" }}>
                    PRESENT ROOM STATUS
                </Typography>

                {/* Search Bar */}
                <TextField
                    placeholder="Search Room / Guest..."
                    variant="outlined"
                    size="small"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    sx={{
                        backgroundColor: "#1a2035",
                        borderRadius: "4px",
                        width: "220px",
                        "& .MuiInputBase-root": {
                            height: "28px",
                            color: "#fff",
                            fontSize: "12px",
                            pl: 1
                        },
                        "& .MuiOutlinedInput-notchedOutline": {
                            borderColor: "#1c2b4d"
                        },
                        "& .MuiOutlinedInput-root": {
                            "&.Mui-focused fieldset": {
                                borderColor: "#00d7d7"
                            },
                            "&:hover fieldset": {
                                borderColor: "#3a4a6b"
                            }
                        }
                    }}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start" sx={{ color: "#8faac8", mr: 0.5 }}>
                                <Search sx={{ fontSize: "16px", color: "#00d7d7" }} />
                            </InputAdornment>
                        ),
                        endAdornment: searchQuery && (
                            <InputAdornment position="end">
                                <IconButton
                                    onClick={handleClearSearch}
                                    size="small"
                                    sx={{ color: "#ff4d4d", p: 0.5 }}
                                >
                                    <Clear sx={{ fontSize: "14px" }} />
                                </IconButton>
                            </InputAdornment>
                        )
                    }}
                />

                <FormControlLabel
                    control={
                        <Checkbox
                            size="small"
                            checked={balanceOnly}
                            onChange={(e) => setBalanceOnly(e.target.checked)}
                            sx={{ color: "#8faac8", p: 0.5, "&.Mui-checked": { color: "#00d7d7" } }}
                        />
                    }
                    label="BALANCE"
                    sx={{ m: 0, ml: -1.5, "& .MuiFormControlLabel-label": { color: "#fff", fontSize: "12px", fontWeight: "bold" } }}
                />

                {(() => {
                    const totalBalanceSum = data.reduce((acc, row) => {
                        const tb = parseFloat(row.balance || 0);
                        return acc + tb;
                    }, 0);

                    return (
                        <Box sx={{ display: { xs: "none", md: "flex" }, gap: 2.5, ml: "auto", flexWrap: "wrap" }}>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CASH</Typography>
                                <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{summary?.cash_total || "0.00"}</Typography>
                            </Box>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>UPI</Typography>
                                <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{summary?.upi_total || "0.00"}</Typography>
                            </Box>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>BANK</Typography>
                                <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{summary?.bank_total || "0.00"}</Typography>
                            </Box>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>BALANCE</Typography>
                                <Typography sx={{ color: "#ff4444", fontSize: "12px", fontWeight: "bold" }}>{summary?.balance_total || "0.00"}</Typography>
                            </Box>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>TOTAL BALANCE</Typography>
                                <Typography sx={{ color: "#ff8800", fontSize: "12px", fontWeight: "bold" }}>{totalBalanceSum.toFixed(2)}</Typography>
                            </Box>
                            <Box sx={{ textAlign: "center" }}>
                                <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CREDIT (BTC)</Typography>
                                <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{summary?.btc_total || "0.00"}</Typography>
                            </Box>
                        </Box>
                    );
                })()}

                <Button
                    variant="contained"
                    size="small"
                    onClick={() => window.history.back()}
                    sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, ml: { xs: "auto", md: 2 }, fontSize: "10px" }}
                >
                    CLOSE
                </Button>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>

                <TableContainer sx={{
                    maxHeight: "calc(100vh - 200px)",
                    '&::-webkit-scrollbar': { height: '8px', width: '8px' },
                    '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
                    '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
                    overflowX: "auto"
                }}>
                    <Table size="small" stickyHeader sx={{ minWidth: { xs: "560px", md: "1200px" } }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ ...tableHeaderStyle, ...hideOnMobile }} align="center">R-SHIFT</TableCell>
                                <TableCell sx={{ ...tableHeaderStyle, px: { xs: 1, md: 2 } }} align="center">ROOM NO</TableCell>
                                <TableCell sx={{ ...tableHeaderStyle, ...hideOnMobile }} align="center">Booking Details</TableCell>
                                <TableCell sx={{ ...tableHeaderStyle, ...hideOnMobile }} align="center">GUEST NAME</TableCell>
                                <TableCell sx={tableHeaderStyle} align="center">Bill Details</TableCell>
                                <TableCell sx={tableHeaderStyle} align="center">Addi.. Details</TableCell>
                                <TableCell sx={{ ...tableHeaderStyle, ...hideOnMobile }} align="center">Total Details</TableCell>
                                <TableCell sx={tableHeaderStyle} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 10 }}>
                                        <CircularProgress color="inherit" />
                                        <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading Room Status...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : visibleRows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: "#8faac8" }}>No data available</TableCell>
                                </TableRow>
                            ) : visibleRows.map((row, idx) => {
                                const totalAmt = parseFloat(row.total || 0).toFixed(2);
                                const totalPaid = (parseFloat(row.pay || 0) + parseFloat(row.btc || 0)).toFixed(2);
                                const totalBal = parseFloat(row.balance || 0).toFixed(2);
                                // Settlement is only for an additional-services balance (Addi.. Details -> Balance)
                                const noBalanceToSettle = parseFloat(row.addl_bal || 0) <= 0;

                                return (
                                    <TableRow
                                        key={row.id}
                                        onClick={() => setSelectedRow(selectedRow === idx ? null : idx)}
                                        sx={{
                                            cursor: "pointer",
                                            bgcolor: selectedRow === idx ? "#196484 !important" : "transparent",
                                            "&:hover": { bgcolor: selectedRow === idx ? "#196484 !important" : "rgba(255, 255, 255, 0.05)" },
                                        }}
                                    >
                                        <TableCell sx={{ ...cellStyle, borderRight: "1px solid #1c2b4d", ...hideOnMobile }}>
                                            {row.shifted_from ? `${row.shifted_from} >>` : "--"}
                                        </TableCell>
                                        <TableCell sx={{ ...cellStyle, fontSize: '14px', px: { xs: 1, md: 2 } }}>{row.room_number}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left", pl: 2, ...hideOnMobile }}>
                                            <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>{row.company_name} | {row.booking_id || "N/A"}</Typography>
                                            <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>{row.room_type} / {row.food_plan}</Typography>
                                            <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>{row.booking_type}</Typography>
                                        </TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left", pl: 2, ...hideOnMobile }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                {parseInt(row.visit_count || 0) > 1 && <span style={{ color: '#D1D3D4' }}>👑</span>}
                                                <Typography sx={{ fontSize: '12px', color: "#D1D3D4" }}>{row.guest_name}</Typography>
                                            </Box>
                                            <Typography sx={{ fontSize: '10px', color: '#D1D3D4' }}>{row.check_in_guest_name || ""}</Typography>
                                        </TableCell>

                                        {/* BILL DETAILS */}
                                        <TableCell sx={{ ...cellStyle, p: 0 }}>
                                            <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Bill Amount</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{parseFloat(row.bill_amt || 0).toLocaleString()}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Advance</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{parseFloat(row.pay || 0).toLocaleString()}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Balance</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#FFDE00' }}>{parseFloat(row.balance || 0).toLocaleString()}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        {/* PAYMENT DETAILS (ADDL) */}
                                        <TableCell sx={{ ...cellStyle, p: 0 }}>
                                            <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Addi.. Amt</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{parseFloat(row.addl_serv || 0).toLocaleString()}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Addi.. Pay</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{parseFloat(row.addl_paid || 0).toLocaleString()}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Balance</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#FFDE00' }}>{parseFloat(row.addl_bal || 0).toLocaleString()}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        {/* TOTAL DETAILS */}
                                        <TableCell sx={{ ...cellStyle, p: 0, bgcolor: 'rgba(255,255,255,0.02)', ...hideOnMobile }}>
                                            <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Total Amount</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{totalAmt}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Adv & Credit</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#D1D3D4' }}>{totalPaid}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1 }}>
                                                    <Typography sx={{ fontSize: '11px', color: '#D1D3D4' }}>Total Balance</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#FFDE00' }}>{totalBal}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>


                                        <TableCell sx={{ ...cellStyle, px: 0.5 }}>
                                            <Grid container spacing={0.5} sx={{ width: { xs: '200px', md: '210px' }, mx: 'auto' }}>
                                                <Grid item xs={6}>
                                                    {/* No credit for Walkin / Online Walkin (TREEBO-WALKIN) / House Guest */}
                                                    {!["WALKIN", "TREEBO-WALKIN", "HOUSE GUEST"].includes(String(row.company_name || "").trim().toUpperCase()) && (
                                                    <Button
                                                        onClick={() => handleToggleCredit(row)}
                                                        startIcon={<CreditCard sx={{ fontSize: '13px !important' }} />}
                                                        sx={{
                                                            bgcolor: "rgba(255,255,255,0.02)",
                                                            border: "1px solid rgba(255, 255, 255, 0.2)",
                                                            color: "#D1D3D4",
                                                            width: { xs: '100%', md: '102px' },
                                                            height: '28px',
                                                            minWidth: { xs: 0, md: '102px' },
                                                            maxWidth: { xs: '100%', md: '102px' },
                                                            fontSize: '10px', textTransform: 'none',
                                                            borderRadius: '4px',
                                                            '&:hover': { bgcolor: "rgba(255, 255, 255, 0.08)", borderColor: "#fff" },
                                                            justifyContent: 'flex-start',
                                                            px: 0.8,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden'
                                                        }}>
                                                        {parseFloat(row.btc) > 0 ? "Cancel Cr" : "Credit"}
                                                    </Button>
                                                    )}
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Button
                                                        onClick={() => handleDirectSettle(row)}
                                                        disabled={noBalanceToSettle}
                                                        startIcon={<Handshake sx={{ fontSize: '13px !important' }} />}
                                                        sx={{
                                                            '&.Mui-disabled': { color: 'rgba(209, 211, 212, 0.3)', borderColor: 'rgba(255, 255, 255, 0.08)' },
                                                            bgcolor: "rgba(255,255,255,0.02)",
                                                            border: "1px solid rgba(255, 255, 255, 0.2)",
                                                            color: "#D1D3D4",
                                                            width: { xs: '100%', md: '102px' },
                                                            height: '28px',
                                                            minWidth: { xs: 0, md: '102px' },
                                                            maxWidth: { xs: '100%', md: '102px' },
                                                            fontSize: '10px', textTransform: 'none',
                                                            borderRadius: '4px',
                                                            '&:hover': { bgcolor: "rgba(255, 255, 255, 0.08)", borderColor: "#fff" },
                                                            justifyContent: 'flex-start',
                                                            px: 0.8,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden'
                                                        }}>
                                                        Settlement
                                                    </Button>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Button
                                                        onClick={() => handlePrintRow(row)}
                                                        startIcon={<Print sx={{ fontSize: '13px !important' }} />}
                                                        sx={{
                                                            bgcolor: "rgba(255,255,255,0.02)",
                                                            border: "1px solid rgba(255, 255, 255, 0.2)",
                                                            color: "#D1D3D4",
                                                            width: { xs: '100%', md: '102px' },
                                                            height: '28px',
                                                            minWidth: { xs: 0, md: '102px' },
                                                            maxWidth: { xs: '100%', md: '102px' },
                                                            fontSize: '10px', textTransform: 'none',
                                                            borderRadius: '4px',
                                                            '&:hover': { bgcolor: "rgba(255, 255, 255, 0.08)", borderColor: "#fff" },
                                                            justifyContent: 'flex-start',
                                                            px: 0.8,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden'
                                                        }}>
                                                        Print
                                                    </Button>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Button
                                                        onClick={() => fetchHistory(row.id)}
                                                        startIcon={<History sx={{ fontSize: '13px !important' }} />}
                                                        sx={{
                                                            bgcolor: "rgba(255,255,255,0.02)",
                                                            border: "1px solid rgba(255, 255, 255, 0.2)",
                                                            color: "#D1D3D4",
                                                            width: { xs: '100%', md: '102px' },
                                                            height: '28px',
                                                            minWidth: { xs: 0, md: '102px' },
                                                            maxWidth: { xs: '100%', md: '102px' },
                                                            fontSize: '10px', textTransform: 'none',
                                                            borderRadius: '4px',
                                                            '&:hover': { bgcolor: "rgba(255, 255, 255, 0.08)", borderColor: "#fff" },
                                                            justifyContent: 'flex-start',
                                                            px: 0.8,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden'
                                                        }}>
                                                        Pay History
                                                    </Button>
                                                </Grid>
                                            </Grid>
                                        </TableCell>





                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>

            </Box>

            {/* ==================== BOOKING HISTORY DIALOG (Updated for your data) ==================== */}
            <Dialog
                open={historyOpen}
                onClose={() => setHistoryOpen(false)}
                maxWidth="lg"
                fullWidth
                PaperProps={{
                    sx: {
                        bgcolor: "#0b1120",
                        border: "2px solid #1c2b4d",
                        color: "#fff",
                        boxShadow: "0 0 40px rgba(0,0,0,0.6)"
                    }
                }}
            >
                <DialogTitle sx={{
                    color: "#00d7d7",
                    fontSize: "18px",
                    fontWeight: "bold",
                    borderBottom: "1px solid #1c2b4d",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}>
                    Booking History - Room No {historyData?.ledger_summary?.room_number || ""}
                    <Button onClick={() => setHistoryOpen(false)} sx={{ color: "#ff4d4d", minWidth: "auto", fontSize: "22px" }}>✕</Button>
                </DialogTitle>

                <DialogContent sx={{ p: 0 }}>
                    {historyData ? (
                        <Box sx={{ p: 2 }}>
                            {/* Guest & Booking Info */}
                            <Box sx={{ bgcolor: "#111c31", p: 2, borderRadius: "6px", border: "1px solid #1c2b4d", mb: 3 }}>
                                <Grid container spacing={2}>
                                    <Grid item xs={6} md={3}>
                                        <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>Guest Name</Typography>
                                        <Typography sx={{ fontWeight: "700", color: "#fff" }}>
                                            {historyData.ledger_summary?.guest_name || "N/A"}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6} md={3}>
                                        <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>Phone No</Typography>
                                        <Typography sx={{ fontWeight: "700", color: "#fff" }}>
                                            {historyData.ledger_summary?.phone_no || "N/A"}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6} md={3}>
                                        <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>Booking ID</Typography>
                                        <Typography sx={{ fontWeight: "700", color: "#ffd700" }}>
                                            {historyData.ledger_summary?.booking_id || "N/A"}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6} md={3}>
                                        <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>Company</Typography>
                                        <Typography sx={{ fontWeight: "700", color: "#fff" }}>
                                            {historyData.ledger_summary?.company_name || "N/A"}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={12} md={12}>
                                        <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>Room Details</Typography>
                                        <Typography sx={{ fontWeight: "700", color: "#fff" }}>
                                            {historyData.ledger_summary?.booking_type} | {historyData.ledger_summary?.room_type} | {historyData.ledger_summary?.food_plan}
                                        </Typography>
                                    </Grid>
                                </Grid>
                            </Box>

                            {/* Room Advance */}
                            <Typography sx={{ color: "#4B90FC", fontSize: "15px", fontWeight: "bold", mb: 1, mt: 1 }}>
                                Room Advance
                            </Typography>
                            <TableContainer sx={{ border: "1px solid #1c2b4d", borderRadius: "6px", bgcolor: "#0e1729", mb: 3 }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow sx={{ bgcolor: "#2a324a" }}>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>User Name</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "center", borderBottom: "none" }}>Date / Time</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>Payment Type</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "right", borderBottom: "none" }}>Amount</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>Mode</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {historyData.room_advance_history?.map((item, index) => (
                                            <TableRow key={index} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.03)" }, borderBottom: "1px solid #2a324a" }}>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #2a324a" }}>{item.user_name || "—"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "center", borderBottom: "1px solid #2a324a" }}>
                                                    {item.date ? dayjs(item.date).format("DD-MM-YYYY hh:mm A") : "—"}
                                                </TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #2a324a" }}>{item.payment_type || "—"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "right", borderBottom: "1px solid #2a324a" }}>{item.amount || "0"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #2a324a" }}>{item.mode || "—"}</TableCell>
                                            </TableRow>
                                        ))}
                                        {(!historyData.room_advance_history || historyData.room_advance_history.length === 0) && (
                                            <TableRow>
                                                <TableCell colSpan={5} align="center" sx={{ color: "#8faac8", py: 2, borderBottom: "none" }}>No Data Found</TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            {/* Additional Services */}
                            <Typography sx={{ color: "#cca64d", fontSize: "15px", fontWeight: "bold", mb: 1 }}>
                                Addistional Services
                            </Typography>
                            <TableContainer sx={{ border: "1px solid #1c2b4d", borderRadius: "6px", bgcolor: "#0e1729" }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow sx={{ bgcolor: "#3b341f" }}>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>User Name</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "center", borderBottom: "none" }}>Date / Time</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>Payment Type</TableCell>
                                            <TableCell sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "12px", textAlign: "right", borderBottom: "none" }}>Tarif</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "right", borderBottom: "none" }}>Amount</TableCell>
                                            <TableCell sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", textAlign: "left", borderBottom: "none" }}>Mode</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {historyData.additional_services_history?.map((item, index) => (
                                            <TableRow key={index} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.03)" }, borderBottom: "1px solid #3b341f" }}>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #3b341f" }}>{item.user_name || "—"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "center", borderBottom: "1px solid #3b341f" }}>
                                                    {item.date ? dayjs(item.date).format("DD-MM-YYYY hh:mm A") : "—"}
                                                </TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #3b341f" }}>{item.payment_type || "—"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", fontWeight: "bold", textAlign: "right", borderBottom: "1px solid #3b341f" }}>{item.tarif || "0"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "right", borderBottom: "1px solid #3b341f" }}>{item.amount || "0"}</TableCell>
                                                <TableCell sx={{ color: "#fff", fontSize: "13px", textAlign: "left", borderBottom: "1px solid #3b341f" }}>{item.mode || "—"}</TableCell>
                                            </TableRow>
                                        ))}
                                        {(!historyData.additional_services_history || historyData.additional_services_history.length === 0) && (
                                            <TableRow>
                                                <TableCell colSpan={6} align="center" sx={{ color: "#8faac8", py: 2, borderBottom: "none" }}>No Data Found</TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            <Box sx={{ mt: 3, textAlign: "right" }}>
                                <Button
                                    variant="contained"
                                    onClick={() => setHistoryOpen(false)}
                                    sx={{ bgcolor: "#1c2b4d", color: "#fff", px: 5 }}
                                >
                                    CLOSE
                                </Button>
                            </Box>
                        </Box>
                    ) : (
                        <Box sx={{ py: 10, textAlign: "center" }}>
                            <CircularProgress color="inherit" />
                            <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading history...</Typography>
                        </Box>
                    )}
                </DialogContent>
            </Dialog>


        </Box>
    );
}


