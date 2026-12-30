import React, { useState, useEffect, useCallback } from "react";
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
    CircularProgress
} from "@mui/material";

import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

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

const cellStyle = {
    color: "#fff",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid #1c2b4d",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 0.5,
};

const formatDisplayDate = (val) => {
    if (!val) return "";
    const d = dayjs(val, ["YYYY-MM-DD", "DD-MM-YYYY"]);
    return d.isValid() ? d.format("DD-MM-YYYY") : val;
};

export default function LowPriceDataReport() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [selectedRow, setSelectedRow] = useState(null);
    const [data, setData] = useState([]);
    const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));
    const [fromDate, setFromDate] = useState(dayjs().startOf('month').format("YYYY-MM-DD"));
    const [toDate, setToDate] = useState(dayjs().endOf('month').format("YYYY-MM-DD"));
    const [searchTerm, setSearchTerm] = useState("");

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const url = `api/reports/guest-summary?from_date=${fromDate}&to_date=${toDate}&low_invest_admin=true&search=${searchTerm}`;
            const res = await api.get(url);
            const list = res?.data?.data || (Array.isArray(res?.data) ? res?.data : []);
            // Latest record first (the API orders by invoice number, which puts rows without an invoice last)
            const ts = (r) => Number(r.created_at_val) || (r.created_at ? dayjs(r.created_at).valueOf() / 1000 : 0);
            setData([...list].sort((a, b) => ts(b) - ts(a)));
        } catch (e) {
            toast.error("Failed to fetch low price data report");
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate, searchTerm]);

    const handleMonthChange = (e) => {
        const val = e.target.value;
        setSelectedMonth(val);
        if (val) {
            const start = dayjs(val, "YYYY-MM").startOf('month').format("YYYY-MM-DD");
            const end = dayjs(val, "YYYY-MM").endOf('month').format("YYYY-MM-DD");
            setFromDate(start);
            setToDate(end);
        }
    };

    // Master Rate = rate before the change, Low Rate = final (charged) rate, Difference = how much was given less
    const rates = (row) => {
        const low = parseFloat(row.total_gross || 0);
        // master rate from the company master (rate for the persons x nights); old value only if no master row matches
        const master = parseFloat(row.master_rate) || parseFloat(row.original_gross || 0) || low;
        // diff > 0: charged less than master (shown red); diff < 0: charged more than master (shown green with +)
        return { master, low, diff: Math.round((master - low) * 100) / 100 };
    };
    const diffText = (d) => (d > 0 ? d.toFixed(2) : d < 0 ? `+${Math.abs(d).toFixed(2)}` : "");
    const approvedBy = (row) => row.admin_user_by || row.low_price_changed_by || row.admin_user || "";
    const approvedAt = (row) => row.date_time || (row.created_at ? dayjs(row.created_at).format("DD-MM-YYYY hh:mm A") : "");

    const downloadExcel = () => {
        if (data.length === 0) {
            toast.warning("No data to download");
            return;
        }

        const headers = [
            "Room No", "Company Name", "Booking ID", "Guest Name", "Mobile No",
            "Booking Type", "Room Type", "Check In", "Check Out", "Nights", "User By",
            "Master Rate", "Low Rate", "Difference Rate", "Admin User By", "Date / Time"
        ];

        const escapeCsv = (val) => {
            if (val === null || val === undefined) return '""';
            const str = String(val).replace(/"/g, '""');
            return `"${str}"`;
        };

        const forceStr = (val) => {
            if (val === null || val === undefined || val === "") return "";
            return "\t" + val;
        };

        const rows = data.map(row => {
            const r = rates(row);
            return [
                escapeCsv(row.no_show ? "NO SHOW" : forceStr(row.room_no || row.room_number)),
                escapeCsv(row.company_name),
                escapeCsv(forceStr(row.booking_id)),
                escapeCsv(row.guest_name || row.check_in_guest_name),
                escapeCsv(forceStr(row.phone_no || row.guest_phone_no)),
                escapeCsv(row.room_type),
                escapeCsv(row.booking_type),
                escapeCsv(forceStr(formatDisplayDate(row.check_in_date))),
                escapeCsv(forceStr(formatDisplayDate(row.check_out_date))),
                escapeCsv(row.nights ?? row.no_of_nights ?? ""),
                escapeCsv(row.checkin_by || row.reserved_username || ""),
                escapeCsv(r.master.toFixed(2)),
                escapeCsv(r.low.toFixed(2)),
                escapeCsv(diffText(r.diff)),
                escapeCsv(approvedBy(row)),
                escapeCsv(forceStr(approvedAt(row)))
            ];
        });

        const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows.map(r => r.join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const _fromDate = dayjs(fromDate).format("DD-MM-YYYY");
        const _toDate = dayjs(toDate).format("DD-MM-YYYY");
        link.href = URL.createObjectURL(blob);
        link.download = `Low_Price_Data_Report_${_fromDate}_to_${_toDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    useEffect(() => {
        fetchData();
    }, [fromDate, toDate, searchTerm, fetchData]);

    return (
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 1 }}>
            {/* Clean Header Filter Bar */}
            <Box sx={{
                bgcolor: "#111c31", p: 1.5, mb: 1.5, borderRadius: "6px", border: "1px solid #1c2b4d",
                display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap"
            }}>
                {/* Month & Year Selection */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>SELECT MONTH:</Typography>
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={handleMonthChange}
                        style={{
                            backgroundColor: "#1a2035",
                            color: "#fff",
                            border: "1px solid #3a4a6b",
                            borderRadius: "4px",
                            padding: "4px 8px",
                            fontSize: "13px",
                            outline: "none",
                            cursor: "pointer"
                        }}
                    />
                </Box>

                {/* Search Field */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexGrow: 1, maxWidth: "450px" }}>
                    <input
                        placeholder="Search Guest Name / Phone / Invoice / Booking ID"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            backgroundColor: "#1a2035",
                            color: "#fff",
                            border: "1px solid #3a4a6b",
                            borderRadius: "4px",
                            padding: "6px 12px",
                            fontSize: "13px",
                            outline: "none",
                            width: "100%"
                        }}
                    />
                </Box>

                {/* Right Action Buttons */}
                <Box sx={{ display: "flex", gap: 1.5, ml: "auto" }}>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={downloadExcel}
                        sx={{ bgcolor: "#2e7d32", color: "#fff", "&:hover": { bgcolor: "#1b5e20" }, fontSize: "11px", fontWeight: "bold", px: 2 }}
                    >
                        EXCEL
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={() => window.history.back()}
                        sx={{ bgcolor: "#007b7b", color: "#fff", "&:hover": { bgcolor: "#005a5a" }, fontSize: "11px", fontWeight: "bold", px: 2 }}
                    >
                        CLOSE
                    </Button>
                </Box>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
                <Box sx={{ py: 1.5, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
                    <Typography sx={{ color: "#E040FB", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
                        LOW PRICE DATA REPORT ( {dayjs(fromDate).format("DD-MM-YYYY")} TO {dayjs(toDate).format("DD-MM-YYYY")} )
                    </Typography>
                </Box>

                <TableContainer sx={{
                    maxHeight: "calc(100vh - 160px)",
                    '&::-webkit-scrollbar': { height: '8px', width: '8px' },
                    '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
                    '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
                    bgcolor: "#111c31 !important"
                }}>
                    <Table size="small" stickyHeader sx={{ minWidth: "100%", bgcolor: "#111c31 !important" }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Id</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Mobile No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check In Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check Out Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Nights</TableCell>
                                <TableCell sx={tableHeaderStyle}>User By</TableCell>
                                <TableCell sx={tableHeaderStyle}>Master Rate</TableCell>
                                <TableCell sx={tableHeaderStyle}>Low Rate</TableCell>
                                <TableCell sx={tableHeaderStyle}>Difference Rate</TableCell>
                                <TableCell sx={tableHeaderStyle}>Admin User By</TableCell>
                                <TableCell sx={tableHeaderStyle}>Date / Time</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={16} align="center" sx={{ py: 10 }}>
                                        <CircularProgress color="inherit" />
                                        <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading Low Price Data Report...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={16} align="left" sx={{ py: 5, pl: '40vw', color: "#8faac8" }}>No data available</TableCell>
                                </TableRow>
                            ) : data.map((row, idx) => {
                                const r = rates(row);

                                return (
                                    <TableRow
                                        key={idx}
                                        hover
                                        onClick={() => setSelectedRow(idx)}
                                        onDoubleClick={() => navigate(`/invoice-modification/${row.check_in_id || row.id}`, { state: { reportData: row } })}
                                        sx={{
                                            '& td': { transition: 'background 0.25s ease' },
                                            '&:hover td': { bgcolor: 'rgba(224, 64, 251, 0.15)' },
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
                                        <TableCell sx={cellStyle}>{row.no_show ? "NO SHOW" : (row.room_no || row.room_number)}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                                        <TableCell sx={cellStyle}>{row.booking_id}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_name || row.check_in_guest_name}</TableCell>
                                        <TableCell sx={cellStyle}>{row.phone_no || row.guest_phone_no}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.room_type}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.booking_type}</TableCell>
                                        <TableCell sx={cellStyle}>{formatDisplayDate(row.check_in_date)}</TableCell>
                                        <TableCell sx={cellStyle}>{formatDisplayDate(row.check_out_date)}</TableCell>
                                        <TableCell sx={cellStyle}>{row.nights ?? row.no_of_nights ?? ""}</TableCell>
                                        <TableCell sx={cellStyle}>{row.checkin_by || row.reserved_username || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{r.master.toFixed(2)}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "right", color: "#FFD700" }}>{r.low.toFixed(2)}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "right", color: r.diff < 0 ? "#00e676" : "#ff6b6b" }}>{diffText(r.diff)}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{approvedBy(row)}</TableCell>
                                        <TableCell sx={cellStyle}>{approvedAt(row)}</TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </Box>
    );
}

