import React, { useState, useEffect, useCallback, useMemo } from "react";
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
    Paper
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
    px: 0.5,
    textTransform: "uppercase"
};

const cellStyle = {
    color: "#fff",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid #1c2b4d",
    textAlign: "center",
    py: 1,
    px: 0.5
};

export default function BreakfastPlanReport() {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
    const [selectedRow, setSelectedRow] = useState(null);

    const fetchData = useCallback(async (date) => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/ep-cp-data?date=${date}`);
            setData(res?.data || null);
        } catch (e) {
            toast.error("Failed to fetch breakfast data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData(selectedDate);
    }, [selectedDate, fetchData]);

    // Client-side calculations based on user logic
    const processedData = useMemo(() => {
        if (!data || !data.data) return [];
        return data.data.map(item => {
            const isEP = (item.ep === 'EP' || item.plan === 'EP');
            const isCP = (item.cp === 'CP' || item.plan === 'CP' || item.food_plan === 'CP');
            
            const p = parseInt(item.persons || item.no_of_persons || 0);
            const c = parseInt(item.childs || item.no_of_childs || 0);
            const t = parseInt(item.tomorrow || 0);

            // Row Total: If CP (Persons+Childs), If EP (Tomorrow)
            // Note: If someone has CP AND tomorrow value? Usually mutually exclusive in logic, but let's follow the sheet.
            // In the sheet: Row 1 is CP, T is empty, Total is 3. Row 2 is EP, T is 1, Total is 1.
            let rowTotal = 0;
            if (isCP) {
                rowTotal = p + c;
            } else if (isEP) {
                rowTotal = t;
            } else {
                // Fallback: If no plan specified but has values, maybe treat as CP?
                rowTotal = p + c + t;
            }

            return {
                ...item,
                isEP,
                isCP,
                p,
                c,
                t,
                rowTotal
            };
        });
    }, [data]);

    const footerTotals = useMemo(() => {
        let totalP = 0;
        let totalC = 0;
        let totalT = 0;
        let grandTotal = 0;

        processedData.forEach(item => {
            totalP += item.p;
            totalC += item.c;
            totalT += item.t;
            grandTotal += item.rowTotal;
        });

        // If API grand total is different, we prefer our calculated one to match "ep ki calculate cheyaku" rule
        return {
            persons: totalP,
            childs: totalC,
            tomorrow: totalT,
            total: grandTotal
        };
    }, [processedData]);

    const getRowColor = (item) => {
        const s = (item.room_status || item.status || "").toUpperCase();
        if (s.includes("CONTINUE")) return "#d8b4fe"; 
        if (s.includes("CHECK OUT") || s.includes("CHECKOUT")) return "#fca5a5";
        return "#fff";
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        const content = `
      <html>
        <head>
          <title>Breakfast & Food Report - ${selectedDate}</title>
          <style>
            @page { size: A4 landscape; margin: 5mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 15px; color: #000; background: #fff; }
            .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border: 1px solid #000; padding: 10px; }
            .title { font-size: 18px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #000; padding: 6px; text-align: center; font-size: 10px; }
            th { background: #8B0000; color: #fff; font-weight: bold; text-transform: uppercase; }
            .continue { color: purple; font-weight: bold; }
            .checkout { color: red; font-weight: bold; }
            .footer-row td { background: #fff; font-weight: bold; font-size: 12px; border: 1px solid #000; }
            .highlight { background: yellow; border: 2px solid #000 !important; color: red !important; }
          </style>
        </head>
        <body>
          <div class="header">
            <span class="title">Breakfast & Food</span>
            <span class="title">Date Select: ${dayjs(selectedDate).format("DD-MM-YYYY")}</span>
            <span></span>
          </div>

          <table>
            <thead>
              <tr>
                <th>Check Out Date</th>
                <th>Company Name</th>
                <th>Booking ID</th>
                <th>Guest Name</th>
                <th>EP</th>
                <th>CP</th>
                <th>Persons</th>
                <th>Childs</th>
                <th>Tomorrow</th>
                <th>Total</th>
                <th>Room No</th>
                <th>Room Status</th>
              </tr>
            </thead>
            <tbody>
              ${processedData.map((item) => {
                const status = (item.room_status || item.status || "").toUpperCase();
                const cls = status.includes("CONTINUE") ? "continue" : (status.includes("OUT") ? "checkout" : "");
                return `
                <tr class="${cls}">
                  <td>${item.check_out_date || ""}</td>
                  <td>${item.company_name || ""}</td>
                  <td>${item.booking_id || ""}</td>
                  <td>${(item.guest_name || "").toUpperCase()}</td>
                  <td>${item.isEP ? "EP" : ""}</td>
                  <td>${item.isCP ? "CP" : ""}</td>
                  <td>${item.p || ""}</td>
                  <td>${item.c || ""}</td>
                  <td>${item.t > 0 ? "BREAK FAST" : ""}</td>
                  <td>${item.rowTotal || ""}</td>
                  <td>${item.room_no || item.room_number || ""}</td>
                  <td>${item.room_status || item.status || ""}</td>
                </tr>
              `}).join('')}
            </tbody>
            <tfoot>
              <tr class="footer-row">
                <td colspan="6" style="text-align: right">TOTAL</td>
                <td>${footerTotals.persons}</td>
                <td>${footerTotals.childs}</td>
                <td>${footerTotals.tomorrow > 0 ? "BREAK FAST" : ""}</td>
                <td class="highlight">${footerTotals.total}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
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
                <Box>
                    <Typography sx={{ color: "#ffd700", fontWeight: "900", fontSize: "20px", letterSpacing: '1px' }}>
                        BREAKFAST & FOOD REPORT
                    </Typography>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>
                        Plan-wise breakfast allocation with Tomorrow's forecast.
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
                    <TableContainer component={Paper} sx={{ border: "1px solid #1c2b4d", bgcolor: 'transparent' }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={tableHeaderStyle}>Check Out Date</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Booking ID</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Guest Name</TableCell>
                                    <TableCell sx={tableHeaderStyle}>EP</TableCell>
                                    <TableCell sx={tableHeaderStyle}>CP</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Persons</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Childs</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Tomorrow</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Total</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                                    <TableCell sx={tableHeaderStyle}>Room Status</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody sx={{ bgcolor: "#0b1426" }}>
                                {processedData.length > 0 ? processedData.map((item, idx) => {
                                    const rowColor = getRowColor(item);
                                    return (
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
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.check_out_date || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.company_name || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.booking_id || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, textAlign: 'left', color: rowColor }}>{(item.guest_name || "").toUpperCase()}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.isEP ? "EP" : ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.isCP ? "CP" : ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.p || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.c || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.t > 0 ? "BREAK FAST" : ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.rowTotal || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: rowColor }}>{item.room_no || item.room_number || ""}</TableCell>
                                            <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: rowColor }}>{item.room_status || item.status || ""}</TableCell>
                                        </TableRow>
                                    );
                                }) : (
                                    <TableRow>
                                        <TableCell colSpan={12} sx={{ ...cellStyle, py: 4, color: '#8faac8', fontStyle: 'italic' }}>No Data Available</TableCell>
                                    </TableRow>
                                )}
                                
                                {/* Footer Table Row */}
                                {processedData.length > 0 && (
                                    <TableRow sx={{ bgcolor: "#111c31" }}>
                                        <TableCell colSpan={6} sx={{ ...cellStyle, textAlign: 'right', fontWeight: 'bold', fontSize: '12px' }}>TOTAL</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px', color: '#ffd700' }}>{footerTotals.persons}</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px', color: '#fff' }}>{footerTotals.childs}</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px' }}>{footerTotals.tomorrow > 0 ? "BREAK FAST" : ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px', bgcolor: '#ffd700', color: '#000' }}>{footerTotals.total}</TableCell>
                                        <TableCell colSpan={2} sx={cellStyle}></TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            ) : (
                <Box sx={{ textAlign: "center", py: 10, bgcolor: '#111c31', borderRadius: '8px', border: '1px solid #1c2b4d' }}>
                    <Typography sx={{ color: "#8faac8" }}>No data available for the selected date.</Typography>
                </Box>
            )}
        </Box>
    );
}
