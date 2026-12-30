import React, { useState, useCallback } from "react";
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

export default function InvoiceDataReport() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [selectedRow, setSelectedRow] = useState(null);
    const [data, setData] = useState([]);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [searchTerm, setSearchTerm] = useState("");

    const fetchByDate = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(
                `api/reports/guest-summary?from_date=${selectedDate}&to_date=${selectedDate}`
            );
            setData(res?.data?.data || res?.data || []);
        } catch (e) {
            toast.error("Failed to fetch invoice data");
        } finally {
            setLoading(false);
        }
    }, [selectedDate]);

    const fetchBySearch = useCallback(async () => {
        if (!searchTerm.trim()) {
            toast.warning("Please enter Invoice No or Booking ID");
            return;
        }
        setLoading(true);
        try {
            const res = await api.get(
                `api/reports/guest-summary?search=${searchTerm.trim()}`
            );
            setData(res?.data?.data || res?.data || []);
        } catch (e) {
            toast.error("Failed to fetch invoice data");
        } finally {
            setLoading(false);
        }
    }, [searchTerm]);

    const handleRowClick = (row, idx) => {
        setSelectedRow(idx);
        navigate(`/invoice-modification/${row.check_in_id || row.id}`, {
            state: { reportData: row }
        });
    };

    return (
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 1 }}>
            {/* Header Filter Bar */}
            <Box sx={{
                bgcolor: "#111c31", p: 1, mb: 1.5, borderRadius: "4px", border: "1px solid #1c2b4d",
                display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap"
            }}>
                {/* Title */}
                <Typography sx={{ color: "#ffd700", fontSize: "14px", fontWeight: "bold", letterSpacing: "1px", mr: 1 }}>
                    Invoices Data Report
                </Typography>

                {/* Date Filter */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>Select Date:</Typography>
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        style={{
                            backgroundColor: "#1a2035",
                            color: "#fff",
                            border: "1px solid #3a4a6b",
                            borderRadius: "4px",
                            padding: "3px 8px",
                            fontSize: "12px",
                            outline: "none"
                        }}
                    />
                    <Button
                        variant="contained"
                        size="small"
                        onClick={fetchByDate}
                        sx={{
                            bgcolor: "#2e7d32",
                            color: "#fff",
                            "&:hover": { bgcolor: "#1b5e20" },
                            fontSize: "10px",
                            fontWeight: "bold",
                            minWidth: "56px"
                        }}
                    >
                        SHOW
                    </Button>
                </Box>

                {/* Divider */}
                <Box sx={{ width: "1px", height: "28px", bgcolor: "#3a4a6b" }} />

                {/* Invoice/Booking Search */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>
                        Inv.No/Booking ID:
                    </Typography>
                    <input
                        placeholder="Search..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && fetchBySearch()}
                        style={{
                            backgroundColor: "#1a2035",
                            color: "#fff",
                            border: "1px solid #3a4a6b",
                            borderRadius: "4px",
                            padding: "3px 8px",
                            fontSize: "12px",
                            outline: "none",
                            width: "170px"
                        }}
                    />
                    <Button
                        variant="contained"
                        size="small"
                        onClick={fetchBySearch}
                        sx={{
                            bgcolor: "#2e7d32",
                            color: "#fff",
                            "&:hover": { bgcolor: "#1b5e20" },
                            fontSize: "10px",
                            fontWeight: "bold",
                            minWidth: "56px"
                        }}
                    >
                        SHOW
                    </Button>
                </Box>

                {/* Close Button */}
                <Button
                    variant="contained"
                    size="small"
                    onClick={() => window.history.back()}
                    sx={{
                        ml: "auto",
                        bgcolor: "#007b7b",
                        color: "#fff",
                        "&:hover": { bgcolor: "#005a5a" },
                        fontSize: "10px",
                        fontWeight: "bold"
                    }}
                >
                    CLOSE
                </Button>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
                <Box sx={{ py: 1.2, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
                    <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "15px", letterSpacing: "1px", textTransform: "uppercase" }}>
                        INVOICES DATA REPORT — {dayjs(selectedDate).format("DD-MM-YYYY")}
                    </Typography>
                </Box>

                <TableContainer sx={{
                    maxHeight: "calc(100vh - 150px)",
                    "&::-webkit-scrollbar": { height: "8px", width: "8px" },
                    "&::-webkit-scrollbar-track": { bgcolor: "#0e1729" },
                    "&::-webkit-scrollbar-thumb": { bgcolor: "#3a4a6b", borderRadius: "4px" },
                    bgcolor: "#111c31 !important"
                }}>
                    <Table size="small" stickyHeader sx={{ bgcolor: "#111c31 !important" }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeaderStyle}>InvoiceNo</TableCell>
                                <TableCell sx={tableHeaderStyle}>GuestName</TableCell>
                                <TableCell sx={tableHeaderStyle}>RoomNo</TableCell>
                                <TableCell sx={tableHeaderStyle}>CompanyName</TableCell>
                                <TableCell sx={tableHeaderStyle}>BookingID</TableCell>
                                <TableCell sx={tableHeaderStyle}>PhoneNo</TableCell>
                                <TableCell sx={tableHeaderStyle}>CheckinDate</TableCell>
                                <TableCell sx={tableHeaderStyle}>CheckoutDate</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 10 }}>
                                        <CircularProgress color="inherit" />
                                        <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: "#8faac8" }}>
                                        No data available. Use SHOW to load records.
                                    </TableCell>
                                </TableRow>
                            ) : data.map((row, idx) => (
                                <TableRow
                                    key={idx}
                                    hover
                                    onClick={() => handleRowClick(row, idx)}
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
                                    <TableCell sx={{ ...cellStyle, color: "#ffd700", fontWeight: "bold" }}>
                                        {row.invoice_no}
                                    </TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>
                                        {row.guest_name || row.check_in_guest_name}
                                    </TableCell>
                                    <TableCell sx={cellStyle}>{row.room_no || row.room_number}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>
                                        {row.company_name}
                                    </TableCell>
                                    <TableCell sx={cellStyle}>{row.booking_id}</TableCell>
                                    <TableCell sx={cellStyle}>{row.phone_no || row.guest_phone_no}</TableCell>
                                    <TableCell sx={cellStyle}>{row.check_in_date}</TableCell>
                                    <TableCell sx={cellStyle}>{row.check_out_date}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </Box>
    );
}
