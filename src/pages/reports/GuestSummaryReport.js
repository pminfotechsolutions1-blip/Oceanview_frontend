import React, { useState, useEffect, useCallback, useRef, useLayoutEffect } from "react";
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
import { glassBtn } from "../../components/common/formTheme";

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

export default function GuestSummaryReport() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [selectedRow, setSelectedRow] = useState(null);
    const [data, setData] = useState([]);
    const [fromDate, setFromDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [searchTerm, setSearchTerm] = useState("");
    const [company, setCompany] = useState("ALL");
    const [companies, setCompanies] = useState([]);

    const [apiSummary, setApiSummary] = useState(null);
    const [allDates, setAllDates] = useState(false); // the rows shown are a search over every date
    const lastRequest = useRef(0);

    // Company dropdown options (Companies master)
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

    // Typing in Search looks in all dates and all columns; GET DATA / TODAY / THIS MONTH
    // keep to their dates (with the search text, when there is one)
    const fetchData = useCallback(async (period = null) => {
        const requestNo = ++lastRequest.current;
        const search = searchTerm.trim();
        const searchParam = search ? `&search_all=1&search=${encodeURIComponent(search)}` : "";
        const overall = period === "search" && search !== "";
        setLoading(true);
        try {
            let url = "";
            const companyParam = company && company !== "ALL" ? `&company=${encodeURIComponent(company)}` : "";
            // No low_invest_admin here: that filter returns only low-price-approved check-ins (Low Price Data Report)
            if (period === "this_month") {
                url = `api/reports/guest-summary?this_month=true${searchParam}${companyParam}`;
            } else if (period === "today") {
                url = `api/reports/guest-summary?today=true${searchParam}${companyParam}`;
            } else if (overall) {
                url = `api/reports/guest-summary?${searchParam.slice(1)}${companyParam}`;
            } else {
                url = `api/reports/guest-summary?from_date=${fromDate}&to_date=${toDate}${searchParam}${companyParam}`;
            }

            const res = await api.get(url);
            if (requestNo !== lastRequest.current) return; // a newer search was started meanwhile
            setAllDates(overall);
            setSelectedRow(null);
            const list = res?.data?.data || (Array.isArray(res?.data) ? res?.data : []);
            setData(list);
            if (res?.data?.summary) {
                setApiSummary(res.data.summary);
            } else {
                setApiSummary(null);
            }

            if (period === "this_month") {
                setFromDate(dayjs().startOf('month').format("YYYY-MM-DD"));
                setToDate(dayjs().endOf('month').format("YYYY-MM-DD"));
            } else if (period === "today") {
                setFromDate(dayjs().format("YYYY-MM-DD"));
                setToDate(dayjs().format("YYYY-MM-DD"));
            }
        } catch (e) {
            if (requestNo === lastRequest.current) toast.error("Failed to fetch guest summary data");
        } finally {
            if (requestNo === lastRequest.current) setLoading(false);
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
    const otaTotal = data.reduce((s, row) => s + (parseFloat(row.ota_payments) || 0), 0);
    const payAtHotelTotal = data.reduce((s, row) => s + (parseFloat(row.pay_at_hotel) || 0), 0);

    // Difference = Ota Payments - Pay At Hotel (still to come from the OTA / company)
    const otaDifference = (row) => Math.round(((parseFloat(row.ota_payments) || 0) - (parseFloat(row.pay_at_hotel) || 0)) * 100) / 100;

    const downloadExcel = () => {
        if (data.length === 0) {
            toast.warning("No data to download");
            return;
        }

        const headers = [
            "Invoice No", "Guest Name", "Room No", "Company Name", "Booking Id", "Phone No",
            "Check In Dt", "Check In Time", "Check Out Dt", "Check Out Time", "Persons",
            "Booking Type", "Room Type", "Food Plan", "Charges", "Nights", "Total Charges",
            "Total Tax", "Total Invoice", "Total Adv", "Advance Details", "Ch-Out Pay",
            "Ch-Out Pay Details", "Additional Details", "Addl Total", "Cash", "Upi", "Card",
            "Cheque", "Bank", "Credit", "Refund", "Refund Voucher", "Credit Company",
            "Comm %", "Commission", "Gst 18%", "TCS", "TDS", "Total Commission",
            "Ota Payments", "Pay At Hotel", "Difference", "Receipt No", "Trans Date", "Trans No",
            "Guest Gst Company", "Guest Gst No", "Referance", "Remark", "Id Proof Type",
            "Id Proof No", "Visiting Purpose", "Reservation Id"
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
            escapeCsv(forceStr(row.invoice_no)), escapeCsv(row.guest_name), escapeCsv(row.no_show ? "NO SHOW" : forceStr(row.room_no)),
            escapeCsv(row.company_name), escapeCsv(forceStr(row.booking_id)), escapeCsv(forceStr(row.phone_no)),
            escapeCsv(forceStr(formatDisplayDate(row.check_in_date))), escapeCsv(forceStr(row.check_in_time)), escapeCsv(forceStr(formatDisplayDate(row.check_out_date))),
            escapeCsv(forceStr(row.check_out_time)), escapeCsv(row.persons), escapeCsv(row.room_type),
            escapeCsv(row.booking_type), escapeCsv(row.food_plan), escapeCsv(parseFloat(row.charges || 0).toFixed(2)),
            escapeCsv(row.nights), escapeCsv(parseFloat(row.total_charges || 0).toFixed(2)),
            escapeCsv(parseFloat(row.total_tax || 0).toFixed(2)), escapeCsv(parseFloat(row.total_invoice || 0).toFixed(2)),
            escapeCsv(parseFloat(row.total_adv || 0).toFixed(2)), escapeCsv(row.advance_payment_details),
            escapeCsv(parseFloat(row.checkout_pay || row.ch_out_pay || 0).toFixed(2)),
            escapeCsv(row.checkout_payment_details || row.checkout_pay_details || row.ch_out_pay_details || row.pay_mode),
            escapeCsv(row.additional_services_details), escapeCsv(parseFloat(row.addl_total || 0).toFixed(2)),
            escapeCsv(parseFloat(row.cash || 0).toFixed(2)), escapeCsv(parseFloat(row.upi || 0).toFixed(2)),
            escapeCsv(parseFloat(row.card || 0).toFixed(2)), escapeCsv(parseFloat(row.cheque || 0).toFixed(2)),
            escapeCsv(parseFloat(row.bank || 0).toFixed(2)), escapeCsv(parseFloat(row.credit || 0).toFixed(2)),
            escapeCsv(parseFloat(row.refund || 0).toFixed(2)), escapeCsv(forceStr(row.refund_voucher)), escapeCsv(row.credit_company),
            escapeCsv(parseFloat(row.comm_per || 0).toFixed(2)), escapeCsv(parseFloat(row.commission || 0).toFixed(2)),
            escapeCsv(parseFloat(row.gst_18 || 0).toFixed(2)), escapeCsv(parseFloat(row.tcs_05 || 0).toFixed(2)),
            escapeCsv(parseFloat(row.tcs_01 || 0).toFixed(2)), escapeCsv(parseFloat(row.total_commission || 0).toFixed(2)),
            escapeCsv(parseFloat(row.ota_payments || 0).toFixed(2)), escapeCsv(parseFloat(row.pay_at_hotel || 0).toFixed(2)), escapeCsv(otaDifference(row).toFixed(2)),
            escapeCsv(forceStr(row.receipt_no)), escapeCsv(forceStr(row.transaction_date)), escapeCsv(forceStr(row.transaction_no)),
            escapeCsv(row.guest_gst_company), escapeCsv(forceStr(row.guest_gst_no)), escapeCsv(forceStr(row.reference)), escapeCsv(row.remark),
            escapeCsv(row.id_proof_type), escapeCsv(forceStr(row.id_proof_no)), escapeCsv(row.visiting_purpose), escapeCsv(forceStr(row.reservation_id))
        ]);

        const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows.map(r => r.join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const _fromDate = dayjs(fromDate).format("DD-MM-YYYY");
        const _toDate = dayjs(toDate).format("DD-MM-YYYY");
        link.href = URL.createObjectURL(blob);
        link.download = allDates ? "Guest_Summary_Search_All_Dates.csv" : `Guest_Summary_${_fromDate}_to_${_toDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const firstLoad = useRef(true);
    useEffect(() => {
        if (firstLoad.current) {
            firstLoad.current = false;
            fetchData("search");
            return undefined;
        }
        // wait until the typing stops
        const timer = setTimeout(() => fetchData("search"), 400);
        return () => clearTimeout(timer);
    }, [searchTerm, company]); // Only refetch on search term / company change, or manual trigger

    // The grid ends at the bottom of the window, so the page itself never scrolls (one vertical
    // scrollbar, the grid's) and the grid's horizontal scrollbar is always visible under it
    const tableRef = useRef(null);
    const [tableHeight, setTableHeight] = useState(400);
    useLayoutEffect(() => {
        const fit = () => {
            if (!tableRef.current) return;
            const top = tableRef.current.getBoundingClientRect().top;
            setTableHeight(Math.max(200, Math.floor(window.innerHeight - top - 16)));
        };
        fit();
        window.addEventListener("resize", fit);
        // the filter bar can wrap to another line once the totals load, which moves the grid down
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
        const bar = tableRef.current?.parentElement?.previousElementSibling;
        if (ro && bar) ro.observe(bar);
        return () => { window.removeEventListener("resize", fit); if (ro) ro.disconnect(); };
    }, []);

    return (
        <Box sx={{ bgcolor: "#0b1120", p: 1 }}>
            {/* Header Filter Bar */}
            <Box sx={{
                bgcolor: "#111c31", p: 1, mb: 1.5, borderRadius: "4px", border: "1px solid #1c2b4d",
                display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap",
                // white calendar icons on the dark date boxes
                "& input[type='date']::-webkit-calendar-picker-indicator": { filter: "brightness(0) invert(1)", opacity: 1, cursor: "pointer" }
            }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>FROM:</Typography>
                    <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "2px 5px", fontSize: "12px", outline: "none" }}
                    />
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>TO:</Typography>
                    <input
                        type="date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "2px 5px", fontSize: "12px", outline: "none" }}
                    />
                </Box>

                <Box sx={{ display: "flex", gap: 1 }}>
                    <Button onClick={() => fetchData()} sx={{ ...glassBtn("#4B90FC", "30px"), minWidth: 90 }}>GET DATA</Button>
                    <Button onClick={() => fetchData("today")} sx={{ ...glassBtn("#00be0d", "30px"), minWidth: 80 }}>TODAY</Button>
                    <Button onClick={() => fetchData("this_month")} sx={{ ...glassBtn("#ff9800", "30px"), minWidth: 100 }}>THIS MONTH</Button>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px", fontWeight: "bold" }}>COMPANY:</Typography>
                    <select
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "3px 6px", fontSize: "12px", outline: "none", minWidth: "140px" }}
                    >
                        <option value="ALL">ALL</option>
                        {companies.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <input
                        placeholder="Search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && fetchData("search")}
                        style={{ backgroundColor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", padding: "3px 8px", fontSize: "12px", outline: "none", width: "120px" }}
                    />

                </Box>

                <Box sx={{ display: "flex", gap: 2, mr: 2, flexWrap: "wrap", alignItems: "center", justifyContent: "flex-start" }}>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CASH</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.cash.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>UPI</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.upi.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CARD</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.card.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CHEQUE</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.cheque.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>BANK</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.bank.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CREDIT</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.credit.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>REFUND</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.refund.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>TOTAL ADV</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.total_adv.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>TOTAL INV</Typography>
                        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>{summary.total_invoice.toFixed(2)}</Typography>
                    </Box>
                    {/* OTA payments vs pay at hotel (sum of the rows) and their difference */}
                    <Box sx={{ textAlign: "center", borderLeft: "1px solid #3a4a6b", pl: 1.5 }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CREDIT AMOUNT</Typography>
                        <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{otaTotal.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>CLEARANCE AMOUNT</Typography>
                        <Typography sx={{ color: "#00d7d7", fontSize: "12px", fontWeight: "bold" }}>{payAtHotelTotal.toFixed(2)}</Typography>
                    </Box>
                    <Box sx={{ textAlign: "center" }}>
                        <Typography sx={{ color: "#8faac8", fontSize: "10px" }}>DIFFERENCE</Typography>
                        <Typography sx={{ color: "#FFD700", fontSize: "12px", fontWeight: "bold" }}>{(otaTotal - payAtHotelTotal).toFixed(2)}</Typography>
                    </Box>
                    {/* EXCEL / CLOSE right after the totals, same line */}
                    <Button onClick={downloadExcel} sx={{ ...glassBtn("#00be0d", "30px"), minWidth: 80, ml: 1 }}>EXCEL</Button>
                    <Button onClick={() => window.history.back()} sx={{ ...glassBtn("#ff0000", "30px"), minWidth: 80 }}>CLOSE</Button>
                </Box>
            </Box>

            {/* Main Table */}
            <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", bgcolor: "#111c31" }}>
                <Box sx={{ py: 1.5, borderBottom: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#000" }}>
                    <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
                        TOTAL SUMMARY REPORT ( {allDates ? "SEARCH - ALL DATES" : `${dayjs(fromDate).format("DD-MM-YYYY")} TO ${dayjs(toDate).format("DD-MM-YYYY")}`} )
                    </Typography>
                </Box>

                <TableContainer ref={tableRef} sx={{
                    height: tableHeight,
                    overflow: "auto",
                    '&::-webkit-scrollbar': { height: '8px', width: '8px' },
                    '&::-webkit-scrollbar-track': { bgcolor: '#0e1729' },
                    '&::-webkit-scrollbar-thumb': { bgcolor: '#3a4a6b', borderRadius: '4px' },
                    bgcolor: "#111c31 !important"
                }}>
                    <Table size="small" stickyHeader sx={{ minWidth: "4000px", bgcolor: "#111c31 !important" }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeaderStyle}>Invoice No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Id</TableCell>
                                <TableCell sx={tableHeaderStyle}>Phone No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check In Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check In Time</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check Out Dt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Check Out Time</TableCell>
                                <TableCell sx={tableHeaderStyle}>Persons</TableCell>
                                <TableCell sx={tableHeaderStyle}>Booking Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Room Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Food Plan</TableCell>
                                <TableCell sx={tableHeaderStyle}>Charges</TableCell>
                                <TableCell sx={tableHeaderStyle}>Nights</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Charges</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Tax</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Invoice</TableCell>
                                <TableCell sx={{ ...tableHeaderStyle, color: '#E040FB' }}>Original Amt</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Adv</TableCell>
                                <TableCell sx={tableHeaderStyle}>Advance Details</TableCell>
                                <TableCell sx={tableHeaderStyle}>Ch-Out Pay</TableCell>
                                <TableCell sx={tableHeaderStyle}>Ch-Out Pay Details</TableCell>
                                <TableCell sx={tableHeaderStyle}>Additional Details</TableCell>
                                <TableCell sx={tableHeaderStyle}>Addl Total</TableCell>
                                <TableCell sx={tableHeaderStyle}>Cash</TableCell>
                                <TableCell sx={tableHeaderStyle}>Upi</TableCell>
                                <TableCell sx={tableHeaderStyle}>Card</TableCell>
                                <TableCell sx={tableHeaderStyle}>Cheque</TableCell>
                                <TableCell sx={tableHeaderStyle}>Bank</TableCell>
                                <TableCell sx={tableHeaderStyle}>Credit</TableCell>
                                <TableCell sx={tableHeaderStyle}>Refund</TableCell>
                                <TableCell sx={tableHeaderStyle}>Refund Voucher</TableCell>
                                <TableCell sx={tableHeaderStyle}>Credit Company</TableCell>
                                <TableCell sx={tableHeaderStyle}>Comm %</TableCell>
                                <TableCell sx={tableHeaderStyle}>Commission</TableCell>
                                <TableCell sx={tableHeaderStyle}>Gst 18%</TableCell>
                                <TableCell sx={tableHeaderStyle}>TCS</TableCell>
                                <TableCell sx={tableHeaderStyle}>TDS</TableCell>
                                <TableCell sx={tableHeaderStyle}>Total Commission</TableCell>
                                <TableCell sx={tableHeaderStyle}>Ota Payments</TableCell>
                                <TableCell sx={tableHeaderStyle}>Pay At Hotel</TableCell>
                                <TableCell sx={tableHeaderStyle}>Difference</TableCell>
                                <TableCell sx={tableHeaderStyle}>Receipt No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Trans Date</TableCell>
                                <TableCell sx={tableHeaderStyle}>Trans No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Gst Company</TableCell>
                                <TableCell sx={tableHeaderStyle}>Guest Gst No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Referance</TableCell>
                                <TableCell sx={tableHeaderStyle}>Remark</TableCell>
                                <TableCell sx={tableHeaderStyle}>Id Proof Type</TableCell>
                                <TableCell sx={tableHeaderStyle}>Id Proof No</TableCell>
                                <TableCell sx={tableHeaderStyle}>Visiting Purpose</TableCell>
                                <TableCell sx={tableHeaderStyle}>Reservation Id</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#111c31 !important" }}>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={55} align="center" sx={{ py: 10 }}>
                                        <CircularProgress color="inherit" />
                                        <Typography sx={{ mt: 2, color: "#8faac8" }}>Loading Full Report...</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={55} align="left" sx={{ py: 5, pl: '40vw', color: "#8faac8" }}>No data available</TableCell>
                                </TableRow>
                            ) : data.map((row, idx) => (
                                <TableRow
                                    key={idx}
                                    hover
                                    onClick={() => setSelectedRow(idx)}
                                    onDoubleClick={() => (localStorage.getItem("role") || "").toLowerCase() !== "user" && navigate(`/invoice-modification/${row.check_in_id || row.id}`, { state: { reportData: row } })}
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
                                    <TableCell sx={cellStyle}>{row.invoice_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_name}</TableCell>
                                    <TableCell sx={cellStyle}>{row.no_show ? "NO SHOW" : row.room_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.company_name}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.booking_id}</TableCell>
                                    <TableCell sx={cellStyle}>{row.phone_no}</TableCell>
                                    <TableCell sx={cellStyle}>{formatDisplayDate(row.check_in_date)}</TableCell>
                                    <TableCell sx={cellStyle}>{row.check_in_time}</TableCell>
                                    <TableCell sx={cellStyle}>{formatDisplayDate(row.check_out_date)}</TableCell>
                                    <TableCell sx={cellStyle}>{row.check_out_time}</TableCell>
                                    <TableCell sx={cellStyle}>{row.persons}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.room_type}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.booking_type}</TableCell>
                                    <TableCell sx={cellStyle}>{row.food_plan}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.charges || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={cellStyle}>{row.nights}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_charges || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_tax || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_invoice || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right", color: (row.low_price_approved || row.low_price) ? '#E040FB' : '#fff', fontWeight: (row.low_price_approved || row.low_price) ? 'bold' : 'normal' }}>
                                        {row.original_gross || row.original_room_charge || row.original_gross_amount || row.original_price ? parseFloat(row.original_gross || row.original_room_charge || row.original_gross_amount || row.original_price).toFixed(2) : '-'}
                                    </TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_adv || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontSize: '10px', minWidth: '200px', textAlign: "left" }}>{row.advance_payment_details}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.checkout_pay || row.ch_out_pay || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.checkout_payment_details || row.checkout_pay_details || row.ch_out_pay_details || row.pay_mode}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontSize: '10px', minWidth: '200px', textAlign: "left" }}>{row.additional_services_details}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.addl_total || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.cash || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.upi || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.card || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.cheque || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.bank || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.credit || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.refund || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.refund_voucher}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.credit_company}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.comm_per || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.commission || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.gst_18 || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.tcs_05 || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.tcs_01 || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.total_commission || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.ota_payments || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right" }}>{parseFloat(row.pay_at_hotel || 0).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "right", color: "#FFD700" }}>{otaDifference(row).toFixed(2)}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontSize: '9px', minWidth: '150px', textAlign: "left" }}>{row.receipt_no}</TableCell>
                                    <TableCell sx={cellStyle}>{row.transaction_date}</TableCell>
                                    <TableCell sx={cellStyle}>{row.transaction_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_gst_company}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.guest_gst_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.reference}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.remark}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.id_proof_type}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.id_proof_no}</TableCell>
                                    <TableCell sx={{ ...cellStyle, textAlign: "left" }}>{row.visiting_purpose}</TableCell>
                                    <TableCell sx={cellStyle}>{row.reservation_id}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        </Box>
    );
}
