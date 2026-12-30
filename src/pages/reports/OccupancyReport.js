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
    TextField,
    Paper,
    Divider
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { Print } from "@mui/icons-material";

const api = new API();

const tableHeaderStyle = {
    bgcolor: "#0b1120",
    color: "#00d7d7",
    fontSize: "10px",
    fontWeight: "bold",
    border: "1px solid #1c2b4d",
    textAlign: "center",
    py: 1.2,
    px: 1,
    textTransform: "uppercase"
};

const cellStyle = {
    color: "#fff",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid #1c2b4d",
    textAlign: "center",
    py: 1,
    px: 1
};

const groupHeaderStyle = {
    bgcolor: "#111c31",
    color: "#ffd700",
    fontSize: "14px",
    fontWeight: "900",
    textAlign: "left",
    p: 1.5,
    border: "1px solid #1c2b4d",
    borderLeft: '4px solid #ffd700',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
};

const formatDate = (dateStr) => {
    if (!dateStr) return "";
    if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) return dateStr;
    return dayjs(dateStr).format("DD-MM-YYYY");
};

export default function OccupancyReport() {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [selectedRow, setSelectedRow] = useState(null);
    // Off (default): a stay checked in and checked out on the same day shows only under Check Out / Day Use.
    // On (click CHECK IN at the top): it shows under both Check In and Check Out.
    const [showSameDayIn, setShowSameDayIn] = useState(false);
    // Company filter next to TOTAL OCCUPIED: "ALL" (default) or one company from the Companies Master
    const [companyFilter, setCompanyFilter] = useState("ALL");
    const [companyNames, setCompanyNames] = useState([]);
    const byCompany = (list) => (companyFilter === "ALL" ? (list || [])
        : (list || []).filter((i) => String(i.company_name || "").trim().toUpperCase() === companyFilter));

    const stayKey = (i) => `${i.room_no}|${String(i.guest_name || "").trim().toUpperCase()}|${formatDate(i.check_in_date)}`;
    // Same-day check-outs come back under Day Use (backend), so match both lists
    const checkedOutKeys = new Set([...(data?.check_out_data || []), ...(data?.dayuse_data || [])].map(stayKey));
    const allCheckIns = byCompany(data?.check_in_data);
    const continueList = byCompany(data?.continue_data);
    const checkOutList = byCompany(data?.check_out_data);
    const dayUseList = byCompany(data?.dayuse_data);
    const isAll = companyFilter === "ALL";
    const checkInList = showSameDayIn ? allCheckIns : allCheckIns.filter((i) => !checkedOutKeys.has(stayKey(i)));
    const sameDayCount = allCheckIns.length - allCheckIns.filter((i) => !checkedOutKeys.has(stayKey(i))).length;

    const fetchData = useCallback(async (date) => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/occupancy?date=${date}`);
            setData(res?.data || null);
        } catch (e) {
            toast.error("Failed to fetch occupancy data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData(selectedDate);
    }, [selectedDate, fetchData]);

    // all company names for the dropdown
    useEffect(() => {
        api.get("api/company-masters").then((res) => {
            const rows = res?.data?.data || res?.data || [];
            const names = [...new Set((Array.isArray(rows) ? rows : [])
                .map((c) => String(c.company_name || "").trim().toUpperCase()).filter(Boolean))].sort();
            setCompanyNames(names);
        }).catch(() => setCompanyNames([]));
    }, []);

    const renderTable = (list, title, color = "#ffd700") => (
        <Box sx={{ mb: 4 }}>
            <Box sx={{ ...groupHeaderStyle, borderLeftColor: color, color: color }}>
                {title.toUpperCase()}
                <Typography sx={{ fontSize: '10px', opacity: 0.8, color: '#fff' }}>TOTAL: {list?.length || 0}</Typography>
            </Box>
            <TableContainer sx={{ border: "1px solid #1c2b4d", borderTop: 'none' }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                            <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                            <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                            <TableCell sx={tableHeaderStyle}>Booking ID</TableCell>
                            <TableCell sx={tableHeaderStyle}>Booking Type</TableCell>
                            <TableCell sx={tableHeaderStyle}>Room Type</TableCell>
                            <TableCell sx={tableHeaderStyle}>Check In</TableCell>
                            <TableCell sx={tableHeaderStyle}>Check Out</TableCell>
                            <TableCell sx={tableHeaderStyle}>Nights</TableCell>
                            <TableCell sx={tableHeaderStyle}>Gross</TableCell>
                            <TableCell sx={tableHeaderStyle}>Advance</TableCell>
                            <TableCell sx={tableHeaderStyle}>Balance</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody sx={{ bgcolor: "#0b1426" }}>
                        {list && list.length > 0 ? list.map((item, idx) => {
                            const rowKey = `${title}_${idx}`;
                            return (
                                <TableRow
                                    key={idx}
                                    hover
                                    onClick={() => setSelectedRow(rowKey)}
                                    sx={{
                                        '& td': { transition: 'background 0.25s ease' },
                                        '&:hover td': { bgcolor: 'rgba(255, 0, 0, 0.15)' },
                                        ...(selectedRow === rowKey ? {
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
                                <TableCell sx={cellStyle}>{item.room_no}</TableCell>
                                <TableCell sx={{ ...cellStyle, color: '#00d7d7', fontWeight: 'bold' }}>{item.company_name}</TableCell>
                                <TableCell sx={{ ...cellStyle, textAlign: 'left' }}>{(item.guest_name || "").toUpperCase()}</TableCell>
                                <TableCell sx={{ ...cellStyle, fontSize: '9px', color: '#8faac8' }}>{item.booking_id}</TableCell>
                                <TableCell sx={{ ...cellStyle, fontSize: '9px' }}>{item.room_type || "N/A"}</TableCell>
                                <TableCell sx={{ ...cellStyle, fontSize: '9px' }}>{item.booking_type || "N/A"}</TableCell>
                                <TableCell sx={cellStyle}>{formatDate(item.check_in_date)}</TableCell>
                                <TableCell sx={cellStyle}>{formatDate(item.check_out_date)}</TableCell>
                                <TableCell sx={cellStyle}>{item.no_of_nights || item.n_nights || 0}</TableCell>
                                <TableCell sx={cellStyle}>₹{parseFloat(item.total_gross || item.gross_amt || item.gross_amount || 0).toFixed(0)}</TableCell>
                                <TableCell sx={{ ...cellStyle, color: '#28a745' }}>₹{parseFloat(item.advance_amt || item.room_adv || item.advance || 0).toFixed(0)}</TableCell>
                                <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: parseFloat(item.balance_amt || item.balance || 0) > 0 ? '#ff4d4d' : '#8faac8' }}>
                                    ₹{parseFloat(item.balance_amt || item.balance || 0).toFixed(0)}
                                </TableCell>
                            </TableRow>
                            );
                        }) : (
                            <TableRow>
                                <TableCell colSpan={12} sx={{ ...cellStyle, py: 4, color: '#8faac8', fontStyle: 'italic' }}>No Data Available</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        const content = `
      <html>
        <head>
          <title>Occupancy Report - ${selectedDate}</title>
          <style>
            @page { size: A4 landscape; margin: 5mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 15px; color: #000; background: #fff; }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
            .title { font-size: 20px; font-weight: bold; text-transform: uppercase; }
            .info { display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 11px; font-weight: bold; border: 1px solid #000; padding: 10px; }
            .group-title { font-size: 13px; font-weight: bold; margin-top: 15px; padding: 5px 10px; background: #eee; border: 1px solid #000; border-bottom: none; width: fit-content; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
            th, td { border: 1px solid #000; padding: 6px; text-align: center; font-size: 9px; }
            th { background: #eee; font-weight: bold; }
            .footer { margin-top: 20px; font-size: 9px; display: flex; justify-content: space-between; border-top: 1px solid #000; padding-top: 5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">HOTEL OCEAN VIEW - OCCUPANCY REPORT</div>
          </div>
          <div class="info">
            <span>DATE: ${selectedDate} (${data?.day || ''})</span>
            <span>OCCUPANCY: ${data?.occupancy_pct}% (${data?.total_occupied}/${data?.total_rooms})</span>
            <span>REVENUE: ₹${parseFloat(data?.revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>

          ${['Continue', 'Check In', 'Check Out', 'Day Use'].map(t => {
                const list = t === 'Continue' ? continueList : (t === 'Check In' ? checkInList :(t === 'Check Out' ? checkOutList : dayUseList));
                return `
              <div class="group-title">${t}</div>
              <table>
                <thead>
                  <tr>
                    <th>Room No</th>
                    <th>Company Name</th>
                    <th>Guest Name</th>
                    <th>Booking ID</th>
                    <th>Booking Type</th>
                    <th>Room Type</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Nights</th>
                    <th>Gross</th>
                    <th>Advance</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  ${list && list.length > 0 ? list.map(item => `
                    <tr>
                      <td>${item.room_no}</td>
                      <td>${item.company_name}</td>
                      <td>${item.guest_name}</td>
                      <td>${item.booking_id}</td>
                      <td>${item.room_type || ""}</td>
                      <td>${item.booking_type || ""}</td>
                      <td>${formatDate(item.check_in_date)}</td>
                      <td>${formatDate(item.check_out_date)}</td>
                      <td>${item.no_of_nights || item.n_nights || 0}</td>
                      <td>${parseFloat(item.total_gross || item.gross_amt || item.gross_amount || 0).toFixed(0)}</td>
                      <td>${parseFloat(item.advance_amt || item.room_adv || item.advance || 0).toFixed(0)}</td>
                      <td>${parseFloat(item.balance_amt || item.balance || 0).toFixed(0)}</td>
                    </tr>
                  `).join('') : '<tr><td colspan="12">No Data</td></tr>'}
                </tbody>
              </table>
            `;
            }).join('')}

          <div class="footer">
            <span>Generated on: ${new Date().toLocaleString()}</span>
            <span>Page 1 of 1</span>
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
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 3 }}>
            {/* Header Control */}
            <Box sx={{ 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center", 
                mb: 3,
                bgcolor: "#111c31",
                p: 2,
                borderRadius: '8px',
                border: '1px solid #1c2b4d'
            }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        <Typography sx={{ color: "#ffd700", fontWeight: "900", fontSize: "20px", letterSpacing: '1px' }}>
                            OCCUPANCY REPORT
                        </Typography>
                        {data && (
                            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', bgcolor: '#0b1120', p: '4px 12px', borderRadius: '4px', border: '1px solid #1c2b4d' }}>
                                <Typography sx={{ color: "#ffd700", fontSize: "11px", fontWeight: "bold" }}>CONTINUE: <span style={{color:'#fff'}}>{isAll ? (data?.continue_count || 0) : continueList.length}</span></Typography>
                                <Typography
                                    onClick={() => setShowSameDayIn((v) => !v)}
                                    title={showSameDayIn ? "Hide same-day check-outs from Check In" : "Show same-day check-outs in Check In too"}
                                    sx={{
                                        color: "#4B90FC", fontSize: "11px", fontWeight: "bold", cursor: "pointer", userSelect: "none",
                                        px: 0.8, py: 0.2, borderRadius: '4px',
                                        border: `1px solid ${showSameDayIn ? '#4B90FC' : 'transparent'}`,
                                        bgcolor: showSameDayIn ? 'rgba(75,144,252,0.18)' : 'transparent',
                                        '&:hover': { bgcolor: 'rgba(75,144,252,0.12)' },
                                    }}
                                >
                                    CHECK IN: <span style={{color:'#fff'}}>{checkInList.length}</span>
                                    {sameDayCount > 0 && !showSameDayIn && <span style={{ color: '#8faac8', fontWeight: 'normal' }}> (+{sameDayCount})</span>}
                                </Typography>
                                <Typography sx={{ color: "#ff4d4d", fontSize: "11px", fontWeight: "bold" }}>CHECK OUT: <span style={{color:'#fff'}}>{isAll ? (data?.check_out_count || 0) : checkOutList.length}</span></Typography>
                                <Typography sx={{ color: "#00d7d7", fontSize: "11px", fontWeight: "bold" }}>DAY USE: <span style={{color:'#fff'}}>{isAll ? (data?.dayuse_count || 0) : dayUseList.length}</span></Typography>
                                <Typography sx={{ color: "#28a745", fontSize: "11px", fontWeight: "bold", borderLeft: '1px solid #3a4a6b', pl: 2 }}>TOTAL OCCUPIED: <span style={{color:'#fff'}}>{isAll ? (data?.total_occupied || 0) : continueList.length + allCheckIns.length}</span></Typography>
                                <TextField
                                    select
                                    size="small"
                                    value={companyFilter}
                                    onChange={(e) => setCompanyFilter(e.target.value)}
                                    SelectProps={{ native: true }}
                                    title="Company"
                                    sx={{
                                        minWidth: 150,
                                        backgroundColor: "#1a2035",
                                        borderRadius: '4px',
                                        "& .MuiInputBase-input": { color: '#fff', py: 0.4, fontSize: '11px', fontWeight: 'bold' },
                                        "& .MuiOutlinedInput-notchedOutline": { borderColor: '#3a4a6b' },
                                        "& .MuiNativeSelect-icon, & .MuiSelect-icon": { color: '#fff' },
                                        "& option": { color: '#000' },
                                    }}
                                >
                                    <option value="ALL">ALL</option>
                                    {companyNames.map((n) => <option key={n} value={n}>{n}</option>)}
                                </TextField>
                            </Box>
                        )}
                    </Box>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>
                        Daily occupancy statistics and revenue breakdown.
                    </Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                    <TextField
                        type="date"
                        size="small"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        sx={{
                            backgroundColor: "#1a2035",
                            borderRadius: '4px',
                            "& .MuiInputBase-input": { color: '#fff', py: 1, fontSize: '13px' },
                            "& .MuiOutlinedInput-notchedOutline": { borderColor: '#3a4a6b' }
                        }}
                    />
                    <Button
                        variant="contained"
                        startIcon={<Print />}
                        onClick={handlePrint}
                        disabled={!data}
                        sx={{ bgcolor: '#4B90FC', fontWeight: 'bold', "&:hover": { bgcolor: '#3a7bd5' } }}
                    >
                        PRINT REPORT
                    </Button>
                </Box>
            </Box>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                    <CircularProgress sx={{ color: "#ffd700" }} />
                </Box>
            ) : data ? (
                <Box>
                    {renderTable(continueList, "Continue", "#ffd700")}
                    {renderTable(checkInList, "Check In", "#4B90FC")}
                    {renderTable(checkOutList, "Check Out", "#ff4d4d")}
                    {renderTable(dayUseList, "Day Use", "#00d7d7")}
                    
                    {/* Summary Row Hidden */}
                </Box>
            ) : (
                <Box sx={{ textAlign: "center", py: 10, bgcolor: '#111c31', borderRadius: '8px', border: '1px solid #1c2b4d' }}>
                    <Typography sx={{ color: "#8faac8" }}>No data available for the selected date.</Typography>
                </Box>
            )}
        </Box>
    );
}
