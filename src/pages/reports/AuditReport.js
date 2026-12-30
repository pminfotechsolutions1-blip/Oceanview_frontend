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
    bgcolor: "#1a3e6f",
    color: "#ffffff",
    fontSize: "11px",
    fontWeight: "bold",
    border: "1px solid #e0e0e0",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 1,
    px: 2
};

const cellStyle = {
    color: "#000000",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid #e8e8e8",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 0.5,
    px: 1,
    bgcolor: "#ffffff"
};

const formatDisplayDate = (val) => {
    if (!val) return "";
    const d = dayjs(val, ["YYYY-MM-DD", "DD-MM-YYYY"]);
    return d.isValid() ? d.format("DD-MM-YYYY") : val;
};

export default function AuditReport() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [selectedRow, setSelectedRow] = useState(null);
    const [data, setData] = useState([]);
    // opens with this month's data (1st to last day)
    const [fromDate, setFromDate] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
    const [toDate, setToDate] = useState(dayjs().endOf("month").format("YYYY-MM-DD"));
    const [searchTerm, setSearchTerm] = useState("");
    const [company, setCompany] = useState("ALL");
    const [companies, setCompanies] = useState([]);

    const [apiSummary, setApiSummary] = useState(null);
    const isUser = (localStorage.getItem("role") || "").toLowerCase() === "user";

    // Company dropdown options (Companies master), same as the Total Summary report
    useEffect(() => {
        api.get("api/companies", null, true)
            .then((res) => {
                const list = res?.data?.data || res?.data || [];
                if (Array.isArray(list)) {
                    setCompanies([...new Set(list.map((c) => (c.company_name || "").trim()).filter(Boolean))].sort());
                }
            })
            .catch(() => { });
    }, []);

    const fetchData = useCallback(async (period = null) => {
        setLoading(true);
        try {
            let url = "";
            const companyParam = company && company !== "ALL" ? `&company=${encodeURIComponent(company)}` : "";
            if (period === "this_month") {
                url = `api/reports/guest-summary?this_month=true&search=${searchTerm}${companyParam}`;
            } else if (period === "today") {
                url = `api/reports/guest-summary?today=true&search=${searchTerm}${companyParam}`;
            } else {
                url = `api/reports/guest-summary?from_date=${fromDate}&to_date=${toDate}&search=${searchTerm}${companyParam}`;
            }

            const res = await api.get(url);
            const list = res?.data?.data || (Array.isArray(res?.data) ? res?.data : []);
            const validList = list.filter(row => {
                const inv = String(row.invoice_no || "").trim().toLowerCase();
                return inv !== "" && inv !== "no bill" && inv !== "n/a" && inv !== "null" && inv !== "undefined";
            });
            setData(validList);
            setApiSummary(null);

            if (period === "this_month") {
                setFromDate(dayjs().startOf('month').format("YYYY-MM-DD"));
                setToDate(dayjs().endOf('month').format("YYYY-MM-DD"));
            } else if (period === "today") {
                setFromDate(dayjs().format("YYYY-MM-DD"));
                setToDate(dayjs().format("YYYY-MM-DD"));
            }
        } catch (e) {
            toast.error("Failed to fetch audit report data");
        } finally {
            setLoading(false);
        }
    }, [fromDate, toDate, searchTerm, company]);

    const calculateSummary = () => {
        if (apiSummary) {
            return {
                cash: parseFloat(apiSummary.cash || 0),
                upi: parseFloat(apiSummary.upi || 0),
                bank: parseFloat(apiSummary.bank || 0),
                card: parseFloat(apiSummary.card || 0),
                cheque: parseFloat(apiSummary.cheque || 0),
                credit: parseFloat(apiSummary.credit || 0),
                total_invoice: parseFloat(apiSummary.total_invoice || apiSummary.total_gross || 0),
                total_adv: parseFloat(apiSummary.total_adv || 0),
                refund: parseFloat(apiSummary.refund || 0)
            };
        }
        const summary = {
            cash: 0,
            upi: 0,
            bank: 0,
            card: 0,
            cheque: 0,
            credit: 0,
            total_invoice: 0,
            total_adv: 0,
            refund: 0
        };
        data.forEach(row => {
            summary.cash += parseFloat(row.cash || 0);
            summary.upi += parseFloat(row.upi || 0);
            summary.bank += parseFloat(row.bank || 0);
            summary.card += parseFloat(row.card || 0);
            summary.cheque += parseFloat(row.cheque || 0);
            summary.credit += parseFloat(row.credit || 0);
            summary.total_invoice += parseFloat(row.total_invoice || 0);
            summary.total_adv += parseFloat(row.total_adv || 0);
            summary.refund += parseFloat(row.refund || 0);
        });
        return summary;
    };

    const summary = calculateSummary();
    // sum of the "Total Tax" column of the rows in the report
    const totalTax = data.reduce((s, row) => s + (parseFloat(row.total_tax) || 0), 0);

    const downloadExcel = () => {
        if (data.length === 0) {
            toast.warning("No data to download");
            return;
        }

        const headers = [
            "Invoice No", "Guest Name", "Room No", "Company Name", "Booking Id",
            "Check In Dt", "Check Out Dt", "Persons", "Booking Type", "Room Type",
            "Food Plan", "Charges", "Nights", "Total Charges", "Total Tax",
            "Total Invoice", "Guest Gst Company", "Guest Gst No"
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

        const rows = data.map(row => [
            escapeCsv(forceStr(row.invoice_no)), escapeCsv(row.guest_name),
            escapeCsv(row.no_show ? "NO SHOW" : forceStr(row.room_no)),
            escapeCsv(row.company_name), escapeCsv(forceStr(row.booking_id)),
            escapeCsv(forceStr(formatDisplayDate(row.check_in_date))), escapeCsv(forceStr(formatDisplayDate(row.check_out_date))),
            escapeCsv(row.persons), escapeCsv(row.room_type),
            escapeCsv(row.booking_type), escapeCsv(row.food_plan),
            escapeCsv(parseFloat(row.charges || 0).toFixed(2)),
            escapeCsv(row.nights), escapeCsv(parseFloat(row.total_charges || 0).toFixed(2)),
            escapeCsv(parseFloat(row.total_tax || 0).toFixed(2)),
            escapeCsv(parseFloat(row.total_invoice || 0).toFixed(2)),
            escapeCsv(row.guest_gst_company), escapeCsv(forceStr(row.guest_gst_no))
        ]);

        const csvContent = "﻿" + [headers.map(escapeCsv).join(","), ...rows.map(r => r.join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const _fromDate = dayjs(fromDate).format("DD-MM-YYYY");
        const _toDate = dayjs(toDate).format("DD-MM-YYYY");
        link.href = URL.createObjectURL(blob);
        link.download = `Audit_Report_${_fromDate}_to_${_toDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    useEffect(() => {
        fetchData();
    }, [searchTerm, company]);

    return (
        <Box sx={{ bgcolor: "#ffffff", minHeight: "100%", height: { md: "100%" }, boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: { md: "hidden" }, p: 1 }}>
            {/* Header Filter Bar */}
            <Box sx={{
                flexShrink: 0, bgcolor: "#f0f4f8", p: 1, mb: 0, borderRadius: "4px", border: "1px solid #c0c0c0",
                display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap"
            }}>
                {/* role user: only Search and Close */}
                {!isUser && (<>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography sx={{ color: "#cc0000", fontSize: "11px", fontWeight: "bold" }}>FROM:</Typography>
                    <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        style={{ backgroundColor: "#ffffff", color: "#000000", border: "1px solid #999", borderRadius: "4px", padding: "2px 5px", fontSize: "12px", outline: "none" }}
                    />
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography sx={{ color: "#cc0000", fontSize: "11px", fontWeight: "bold" }}>TO:</Typography>
                    <input
                        type="date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        style={{ backgroundColor: "#ffffff", color: "#000000", border: "1px solid #999", borderRadius: "4px", padding: "2px 5px", fontSize: "12px", outline: "none" }}
                    />
                </Box>

                <Box sx={{ display: "flex", gap: 0.5 }}>
                    <Button
                        variant="contained" size="small" onClick={() => fetchData()}
                        sx={{ bgcolor: "#1a73e8", color: "#fff", "&:hover": { bgcolor: "#1557b0" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", minWidth: "auto", px: 1.5 }}
                    >GET DATA</Button>
                    <Button
                        variant="contained" size="small" onClick={() => fetchData("today")}
                        sx={{ bgcolor: "#2e7d32", color: "#fff", "&:hover": { bgcolor: "#1b5e20" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", minWidth: "auto", px: 1.5 }}
                    >TODAY</Button>
                    <Button
                        variant="contained" size="small" onClick={() => fetchData("this_month")}
                        sx={{ bgcolor: "#e67e22", color: "#fff", "&:hover": { bgcolor: "#d35400" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", minWidth: "auto", px: 1.5 }}
                    >THIS MONTH</Button>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold" }}>COMPANY:</Typography>
                    <select
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        style={{ backgroundColor: "#ffffff", color: "#000000", border: "1px solid #999", borderRadius: "4px", padding: "3px 6px", fontSize: "12px", outline: "none", minWidth: "140px" }}
                    >
                        <option value="ALL">ALL</option>
                        {companies.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </Box>
                </>)}

                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography sx={{ color: "#333", fontSize: "11px", fontWeight: "bold" }}>SEARCH</Typography>
                    <input
                        placeholder="Search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && fetchData()}
                        style={{ backgroundColor: "#ffffff", color: "#000000", border: "1px solid #999", borderRadius: "4px", padding: "3px 8px", fontSize: "12px", outline: "none", width: "120px" }}
                    />

                </Box>

                {!isUser && (
                <Box sx={{ display: "flex", gap: 1.5, ml: "auto", mr: 1, flexWrap: "wrap", alignItems: "center" }}>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={downloadExcel}
                        sx={{ bgcolor: "#2e7d32", color: "#fff", "&:hover": { bgcolor: "#1b5e20" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", minWidth: "auto", px: 1.5 }}
                    >
                        EXCEL
                    </Button>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#d32f2f", fontSize: "9px", fontWeight: "bold" }}>TAX</Typography>
                        <Typography sx={{ color: "#d32f2f", fontSize: "11px", fontWeight: "bold" }}>{totalTax.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>CASH</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.cash.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>UPI</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.upi.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>CARD</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.card.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>CHEQUE</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.cheque.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>BANK</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.bank.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>CREDIT</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.credit.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>REFUND</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.refund.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>TOTAL ADV</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.total_adv.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#555", fontSize: "9px" }}>TOTAL INV</Typography>
                        <Typography sx={{ color: "#000", fontSize: "11px", fontWeight: "bold" }}>{summary.total_invoice.toFixed(2)}</Typography>
                    </Box>
                </Box>
                )}

                <Button
                    variant="contained"
                    size="small"
                    onClick={() => window.history.back()}
                    sx={{ ...(isUser && { ml: "auto" }), bgcolor: "#d32f2f", color: "#fff", "&:hover": { bgcolor: "#b71c1c" }, fontSize: "10px", fontWeight: "bold", textTransform: "none", minWidth: "auto", px: 1.5 }}
                >
                    CLOSE
                </Button>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #e0e0e0", borderTop: "none", overflow: "hidden", bgcolor: "#ffffff", display: "flex", flexDirection: "column", minHeight: { md: 0 } }}>
                <Box sx={{ flexShrink: 0, py: 1, borderBottom: "1px solid #e0e0e0", textAlign: "center", bgcolor: "#e8f0fe" }}>
                    <Typography sx={{ color: "#1a3e6f", fontWeight: "bold", fontSize: "15px", letterSpacing: "1px", textTransform: "uppercase" }}>
                        AUDIT REPORT ( {dayjs(fromDate).format("DD-MM-YYYY")} TO {dayjs(toDate).format("DD-MM-YYYY")} )
                    </Typography>
                </Box>

                <TableContainer sx={{
                    // only the rows scroll, never the page; nothing to scroll down to without data
                    maxHeight: { xs: "calc(100vh - 150px)", md: "none" },
                    minHeight: 0,
                    overflowY: !loading && data.length === 0 ? "hidden" : "auto",
                    '&::-webkit-scrollbar': { height: '8px', width: '8px' },
                    '&::-webkit-scrollbar-track': { bgcolor: '#f0f0f0' },
                    '&::-webkit-scrollbar-thumb': { bgcolor: '#aaa', borderRadius: '4px' },
                    bgcolor: "#ffffff !important"
                }}>
                    <Table size="small" stickyHeader sx={{ minWidth: "1400px", bgcolor: "#ffffff !important", tableLayout: "auto", borderCollapse: "collapse" }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeaderStyle}>Invoice No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Id</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check In Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check Out Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Persons</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Food Plan</TableCell>
                                <TableCell sx={tableHeaderStyle}>Charges</TableCell>
                                <TableCell sx={tableHeaderStyle}>Nights</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Charges</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Tax</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Invoice</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Gst Company</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Gst No</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#ffffff !important" }}>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={18} align="center" sx={{ py: 10, border: "1px solid #e8e8e8" }}>
                                        <CircularProgress color="primary" />
                                        <Typography sx={{ mt: 2, color: "#555" }}>Loading Audit Report...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <>
                                    {/* Empty grid rows to match the image design */}
                                    {Array.from({ length: 15 }).map((_, i) => (
                                        <TableRow key={`empty-${i}`}>
                                            {Array.from({ length: 18 }).map((_, j) => (
                                                <TableCell key={j} sx={{ ...cellStyle, py: 1.2, color: "transparent" }}>&nbsp;</TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </>
                            ) : data.map((row, idx) => (
                                <TableRow
                                    key={idx}
                                    hover
                                    onClick={() => setSelectedRow(idx)}
                                    // same as Total Summary: opens the record's edit page (not for role user)
                                    onDoubleClick={() => (localStorage.getItem("role") || "").toLowerCase() !== "user" && navigate(`/invoice-modification/${row.check_in_id || row.id}`, { state: { reportData: row } })}
                                    sx={{
                                        bgcolor: idx % 2 === 0 ? "#ffffff" : "#f5f7fa",
                                        '& td': { transition: 'background 0.25s ease' },
                                        '&:hover td': { bgcolor: '#dbeafe' },
                                        ...(selectedRow === idx ? {
                                            '& td': {
                                                bgcolor: '#1a73e8 !important',
                                                color: '#FFFFFF !important',
                                                fontWeight: 'bold',
                                                transition: 'background 0.25s ease',
                                            },
                                            '& td:last-child': {
                                                bgcolor: '#1557b0 !important',
                                            }
                                        } : {}),
                                        cursor: 'pointer',
                                    }}
                                >
                                    <TableCell sx={cellStyle}>{row.invoice_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_name}</TableCell>
                                    <TableCell sx={cellStyle}>{row.no_show ? "NO SHOW" : row.room_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.booking_id}</TableCell>
                                    <TableCell sx={cellStyle}>{formatDisplayDate(row.check_in_date)}</TableCell>
                                    <TableCell sx={cellStyle}>{formatDisplayDate(row.check_out_date)}</TableCell>
                                    <TableCell sx={cellStyle}>{row.persons}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.room_type}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.booking_type}</TableCell>
                                    <TableCell sx={cellStyle}>{row.food_plan}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.charges || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={cellStyle}>{row.nights}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_charges || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_tax || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_invoice || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_gst_company}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_gst_no}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </Box>
    );
}
