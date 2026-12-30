import React, { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
    Box, Typography, Table, TableBody, TableCell, TableHead, TableRow,
    TableContainer, Button, CircularProgress
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

const tableHeaderStyle = {
    bgcolor: "#0b1120", color: "#00d7d7", fontSize: "11px", fontWeight: "bold",
    border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 1, px: 2
};

const cellStyle = {
    color: "#fff", fontSize: "11px", fontWeight: "500", border: "1px solid #1c2b4d",
    textAlign: "center", whiteSpace: "nowrap", py: 0.5,
};

const inputStyle = {
    backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b",
    borderRadius: "4px", padding: "3px 8px", fontSize: "12px", outline: "none"
};

export default function AdditionalServiceReport() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [summary, setSummary] = useState({ total_charges: 0, present_paid: 0, remaining_balance: 0 });

    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [fromDate, setFromDate] = useState(dayjs().startOf('month').format("YYYY-MM-DD"));
    const [toDate, setToDate] = useState(dayjs().endOf('month').format("YYYY-MM-DD"));
    const [selectedRow, setSelectedRow] = useState(null);

    const fetchByDate = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/guest-additional-services?date=${selectedDate}`);
            setData(res?.data?.data || res?.data || []);
            setSummary(res?.data?.summary || { total_charges: 0, present_paid: 0, remaining_balance: 0 });
        } catch (e) {
            toast.error("Failed to fetch report data");
        } finally {
            setLoading(false);
        }
    }, [selectedDate]);

    const fetchByDateRange = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/guest-additional-services?from_date=${fromDate}&to_date=${toDate}`);
            setData(res?.data?.data || res?.data || []);
            setSummary(res?.data?.summary || { total_charges: 0, present_paid: 0, remaining_balance: 0 });
        } catch (e) {
            toast.error("Failed to fetch report data");
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate]);

    const fetchToday = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/guest-additional-services?today=true`);
            setData(res?.data?.data || res?.data || []);
            setSummary(res?.data?.summary || { total_charges: 0, present_paid: 0, remaining_balance: 0 });
        } catch (e) {
            toast.error("Failed to fetch report data");
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchThisMonth = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/guest-additional-services?this_month=true`);
            setData(res?.data?.data || res?.data || []);
            setSummary(res?.data?.summary || { total_charges: 0, present_paid: 0, remaining_balance: 0 });
        } catch (e) {
            toast.error("Failed to fetch report data");
        } finally {
            setLoading(false);
        }
    }, []);

    return (
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 1 }}>
            {/* Header Filter Bar */}
            <Box sx={{
                bgcolor: "#111c31", p: 1, mb: 1.5, borderRadius: "4px", border: "1px solid #1c2b4d",
                display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", justifyContent: "space-between"
            }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    <Typography sx={{ color: "#ffd700", fontSize: "14px", fontWeight: "bold", letterSpacing: "1px", mr: 1 }}>
                        Additional Service Report
                    </Typography>

                    {/* Single Date */}
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>Date:</Typography>
                        <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} style={inputStyle} />
                        <Button variant="contained" size="small" onClick={fetchByDate} sx={{ bgcolor: "#2e7d32", color: "#fff", "&:hover": { bgcolor: "#1b5e20" }, fontSize: "10px", fontWeight: "bold", minWidth: "56px" }}>SHOW</Button>
                    </Box>

                    <Box sx={{ width: "1px", height: "28px", bgcolor: "#3a4a6b" }} />

                    {/* Date Range */}
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>From:</Typography>
                        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={inputStyle} />
                        <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>To:</Typography>
                        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={inputStyle} />
                        <Button variant="contained" size="small" onClick={fetchByDateRange} sx={{ bgcolor: "#2e7d32", color: "#fff", "&:hover": { bgcolor: "#1b5e20" }, fontSize: "10px", fontWeight: "bold", minWidth: "56px" }}>SHOW</Button>
                    </Box>

                    <Box sx={{ width: "1px", height: "28px", bgcolor: "#3a4a6b" }} />

                    {/* Quick Buttons */}
                    <Box sx={{ display: "flex", gap: 1 }}>
                        <Button variant="contained" size="small" onClick={fetchToday} sx={{ bgcolor: "#4B90FC", color: "#fff", "&:hover": { bgcolor: "#3a7bd5" }, fontSize: "10px", fontWeight: "bold" }}>TODAY</Button>
                        <Button variant="contained" size="small" onClick={fetchThisMonth} sx={{ bgcolor: "#f59e0b", color: "#fff", "&:hover": { bgcolor: "#d97706" }, fontSize: "10px", fontWeight: "bold" }}>THIS MONTH</Button>
                    </Box>
                </Box>

                <Button variant="contained" size="small" onClick={() => window.history.back()} sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, fontSize: "10px", fontWeight: "bold" }}>CLOSE</Button>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
                <Box sx={{ py: 1.2, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
                    <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "15px", letterSpacing: "1px", textTransform: "uppercase" }}>
                        Additional Service Report
                    </Typography>
                </Box>

                <TableContainer sx={{
                    maxHeight: "calc(100vh - 180px)",
                    "&::-webkit-scrollbar": { height: "8px", width: "8px" },
                    "&::-webkit-scrollbar-track": { bgcolor: "#0e1729" },
                    "&::-webkit-scrollbar-thumb": { bgcolor: "#3a4a6b", borderRadius: "4px" },
                    bgcolor: "#111c31 !important"
                }}>
                    <Table size="small" stickyHeader sx={{ bgcolor: "#111c31 !important" }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeaderStyle}>Date & Time</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Company</TableCell>
                                <TableCell sx={tableHeaderStyle}>Service Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Days</TableCell>
                                <TableCell sx={tableHeaderStyle}>Price/Day</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total</TableCell>
                                <TableCell sx={tableHeaderStyle}>Paid</TableCell>
                                <TableCell sx={tableHeaderStyle}>Balance</TableCell>
                                <TableCell sx={tableHeaderStyle}>Mode</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={11} align="center" sx={{ py: 10 }}>
                                        <CircularProgress color="inherit" />
                                        <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} align="center" sx={{ py: 5, color: "#8faac8" }}>
                                        No data available. Use SHOW to load records.
                                    </TableCell>
                                </TableRow>
                            ) : data.map((row, idx) => (
                                <TableRow
                                    key={idx}
                                    hover
                                    onClick={() => setSelectedRow(idx)}
                                    sx={{
                                        '& td': { transition: 'background 0.25s ease' },
                                        '&:hover td': { bgcolor: 'rgba(255, 0, 0, 0.15)' },
                                        ...(selectedRow === idx ? {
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
                                    <TableCell sx={{ ...cellStyle, color: "#ffd700", fontWeight: "bold" }}>{dayjs(row.transaction_date).format("DD-MM-YYYY HH:mm")}</TableCell>
                                    <TableCell sx={cellStyle}>{row.room_number}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_name}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#4B90FC", fontWeight: "bold" }}>{row.service_name}</TableCell>
                                    <TableCell sx={cellStyle}>{row.no_of_days}</TableCell>
                                    <TableCell sx={cellStyle}>₹{row.price_per_day}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#00d7d7", fontWeight: "bold" }}>₹{row.total_charges}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#00ff00", fontWeight: "bold" }}>₹{row.present_paid}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#ff4d4d", fontWeight: "bold" }}>₹{row.remaining_balance}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontWeight: "bold" }}>{row.payment_mode}</TableCell>
                                </TableRow>
                            ))}
                            {/* Summary Footer on the Table */}
                            {data.length > 0 && summary && (
                                <TableRow sx={{ bgcolor: "#000" }}>
                                    <TableCell colSpan={7} sx={{ ...cellStyle, textAlign: "right", color: "#ffd700", fontWeight: "bold", fontSize: "13px", py: 1.5 }}>
                                        GRAND TOTAL SUMMARY:
                                    </TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#00d7d7", fontWeight: "bold", fontSize: "14px", py: 1.5 }}>₹{summary?.total_charges || 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#00ff00", fontWeight: "bold", fontSize: "14px", py: 1.5 }}>₹{summary?.present_paid || 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, color: "#ff4d4d", fontWeight: "bold", fontSize: "14px", py: 1.5 }}>₹{summary?.remaining_balance || 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, borderBottom: "1px solid #1c2b4d" }}></TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </Box>
    );
}
