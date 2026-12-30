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
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { Print } from "@mui/icons-material";

const api = new API();

// Complimentary Breakfast: CP (breakfast included) guests only, with no. of nights; upcoming CP reservations
// are listed too (not counted in the day's total). Same look as the Breakfast & Food report.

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

const HEADERS = ["Check In Date", "Check Out Date", "Company Name", "Booking ID", "Guest Name", "Plan", "No. of Nights",
    "Persons", "Childs", "Total", "Breakfast (Yes / No)", "Room No", "Room Status"];

// guests of the room who can take the breakfast
const roomPeople = (item) => (parseInt(item.persons || 0, 10) || 0) + (parseInt(item.childs || 0, 10) || 0);
const markText = (item) => (item.marked ? `Ate ${item.ate} / Not ${item.not_ate}` : "");

const getRowColor = (item) => {
    const s = (item.room_status || "").toUpperCase();
    if (item.type === "reservation") return "#7dd3fc";
    if (s.includes("CONTINUE")) return "#d8b4fe";
    if (s.includes("CHECK OUT") || s.includes("CHECKOUT")) return "#fca5a5";
    return "#fff";
};

export default function ComplimentaryBreakfastReport() {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null);
    // opens on tomorrow (next morning's breakfast); TODAY / TOMORROW buttons switch directly
    const [selectedDate, setSelectedDate] = useState(dayjs().add(1, "day").format("YYYY-MM-DD"));
    const [selectedRow, setSelectedRow] = useState(null);
    // YES = how many ate, NO = how many did not eat (the rest of the room is the other count)
    const [markDialog, setMarkDialog] = useState(null); // { item, mode: "yes" | "no", count }
    const [saving, setSaving] = useState(false);

    const fetchData = useCallback(async (date) => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/complimentary-breakfast?date=${date}`);
            setData(res?.data || null);
        } catch (e) {
            toast.error("Failed to fetch complimentary breakfast data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData(selectedDate);
    }, [selectedDate, fetchData]);

    const rows = Array.isArray(data?.data) ? data.data : [];
    const totals = data?.footer_totals || {};

    const openMark = (item, mode) => {
        const people = roomPeople(item);
        const current = mode === "yes" ? item.ate : item.not_ate;
        setMarkDialog({ item, mode, count: item.marked && current !== null ? current : people });
    };

    const saveMark = async () => {
        if (!markDialog) return;
        const people = roomPeople(markDialog.item);
        const count = parseInt(markDialog.count, 10);
        if (isNaN(count) || count < 0 || count > people) {
            toast.error(`Enter a number from 0 to ${people}`);
            return;
        }
        const ate = markDialog.mode === "yes" ? count : people - count;
        setSaving(true);
        try {
            await api.post("api/reports/complimentary-breakfast/mark", {
                date: selectedDate,
                check_in_id: markDialog.item.check_in_id,
                ate,
                not_ate: people - ate,
            });
            toast.success(`Room ${markDialog.item.room_no}: ${ate} ate, ${people - ate} did not eat`);
            setMarkDialog(null);
            fetchData(selectedDate);
        } catch (e) {
            toast.error(e?.response?.data?.message || "Failed to save breakfast");
        } finally {
            setSaving(false);
        }
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        const content = `
      <html>
        <head>
          <title>Complimentary Breakfast - ${selectedDate}</title>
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
            .reservation { color: #0369a1; font-weight: bold; }
            .footer-row td { background: #fff; font-weight: bold; font-size: 12px; border: 1px solid #000; }
            .highlight { background: yellow; border: 2px solid #000 !important; color: red !important; }
          </style>
        </head>
        <body>
          <div class="header">
            <span class="title">Complimentary Breakfast (CP)</span>
            <span class="title">Date Select: ${dayjs(selectedDate).format("DD-MM-YYYY")}</span>
            <span></span>
          </div>
          <table>
            <thead>
              <tr>${HEADERS.map((h) => `<th>${h}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${rows.map((item) => {
                const status = (item.room_status || "").toUpperCase();
                const cls = item.type === "reservation" ? "reservation"
                    : (status.includes("CONTINUE") ? "continue" : (status.includes("OUT") ? "checkout" : ""));
                return `
                <tr class="${cls}">
                  <td>${item.check_in_date || ""}</td>
                  <td>${item.check_out_date || ""}</td>
                  <td>${item.company_name || ""}</td>
                  <td>${item.booking_id || ""}</td>
                  <td>${item.guest_name || ""}</td>
                  <td>${item.plan || "CP"}</td>
                  <td>${item.nights || ""}</td>
                  <td>${item.persons || ""}</td>
                  <td>${item.childs || ""}</td>
                  <td>${item.type === "reservation" ? "" : (item.total || "")}</td>
                  <td>${markText(item)}</td>
                  <td>${item.room_no || ""}</td>
                  <td>${item.room_status || ""}</td>
                </tr>
              `}).join('')}
            </tbody>
            <tfoot>
              <tr class="footer-row">
                <td colspan="7" style="text-align: right">TOTAL (IN HOUSE)</td>
                <td>${totals.persons ?? 0}</td>
                <td>${totals.childs ?? 0}</td>
                <td class="highlight">${totals.total ?? 0}</td>
                <td>Ate ${totals.ate ?? 0} / Not ${totals.not_ate ?? 0}</td>
                <td colspan="2"></td>
              </tr>
              ${totals.reservations ? `<tr class="footer-row"><td colspan="13" style="text-align: left">Upcoming CP reservations (next 7 days): ${totals.reservations}, ${totals.reservation_persons} persons (not in total)</td></tr>` : ""}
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
                border: '1px solid #1c2b4d',
                flexWrap: 'wrap',
                gap: 2
            }}>
                <Box>
                    <Typography sx={{ color: "#ffd700", fontWeight: "900", fontSize: "20px", letterSpacing: '1px' }}>
                        COMPLIMENTARY BREAKFAST
                    </Typography>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>
                        CP (breakfast included) guests with no. of nights, and upcoming CP reservations.
                    </Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
                    {[
                        ["TODAY", dayjs().format("YYYY-MM-DD")],
                        ["TOMORROW", dayjs().add(1, "day").format("YYYY-MM-DD")],
                    ].map(([label, value]) => {
                        const active = selectedDate === value;
                        return (
                            <Button
                                key={label}
                                variant={active ? "contained" : "outlined"}
                                onClick={() => setSelectedDate(value)}
                                sx={{
                                    fontWeight: 'bold',
                                    color: active ? '#000' : '#ffd700',
                                    bgcolor: active ? '#ffd700' : 'transparent',
                                    borderColor: '#ffd700',
                                    "&:hover": { bgcolor: active ? '#e6c200' : 'rgba(255,215,0,0.1)', borderColor: '#ffd700' }
                                }}
                            >
                                {label}
                            </Button>
                        );
                    })}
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
                <TableContainer component={Paper} sx={{ border: "1px solid #1c2b4d", bgcolor: 'transparent' }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                {HEADERS.map((h) => <TableCell key={h} sx={tableHeaderStyle}>{h}</TableCell>)}
                            </TableRow>
                        </TableHead>
                        <TableBody sx={{ bgcolor: "#0b1426" }}>
                            {rows.length > 0 ? rows.map((item, idx) => {
                                const rowColor = getRowColor(item);
                                const isRes = item.type === "reservation";
                                return (
                                    <TableRow
                                        key={`${item.booking_id}-${item.room_no}-${idx}`}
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
                                                },
                                            } : {}),
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.check_in_date || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.check_out_date || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.company_name || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.booking_id || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, textAlign: 'left', color: rowColor }}>{item.guest_name || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.plan || "CP"}</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: rowColor }}>{item.nights || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.persons || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{item.childs || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, color: rowColor }}>{isRes ? "" : (item.total || "")}</TableCell>
                                        <TableCell sx={{ ...cellStyle, minWidth: 130 }} onClick={(e) => e.stopPropagation()}>
                                            {isRes ? "" : (
                                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.4 }}>
                                                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                        <Button size="small" onClick={() => openMark(item, "yes")}
                                                            sx={{ minWidth: 0, px: 1.2, py: 0, height: 22, fontSize: '10px', fontWeight: 'bold', color: '#fff', bgcolor: '#2e7d32', '&:hover': { bgcolor: '#1b5e20' } }}>
                                                            YES
                                                        </Button>
                                                        <Button size="small" onClick={() => openMark(item, "no")}
                                                            sx={{ minWidth: 0, px: 1.2, py: 0, height: 22, fontSize: '10px', fontWeight: 'bold', color: '#fff', bgcolor: '#c62828', '&:hover': { bgcolor: '#8e0000' } }}>
                                                            NO
                                                        </Button>
                                                    </Box>
                                                    {item.marked && (
                                                        <Typography title={item.marked_by ? `By ${item.marked_by}` : ""} sx={{ fontSize: '10px', fontWeight: 'bold' }}>
                                                            <span style={{ color: '#4ade80' }}>Ate {item.ate}</span>
                                                            <span style={{ color: '#8faac8' }}> / </span>
                                                            <span style={{ color: '#f87171' }}>Not {item.not_ate}</span>
                                                        </Typography>
                                                    )}
                                                </Box>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: rowColor }}>{item.room_no || ""}</TableCell>
                                        <TableCell sx={{ ...cellStyle, fontWeight: 'bold', color: rowColor }}>{item.room_status || ""}</TableCell>
                                    </TableRow>
                                );
                            }) : (
                                <TableRow>
                                    <TableCell colSpan={13} sx={{ ...cellStyle, py: 4, color: '#8faac8', fontStyle: 'italic' }}>No CP guests or reservations</TableCell>
                                </TableRow>
                            )}

                            {rows.length > 0 && (
                                <TableRow sx={{ bgcolor: "#111c31" }}>
                                    <TableCell colSpan={7} sx={{ ...cellStyle, textAlign: 'right', fontWeight: 'bold', fontSize: '12px' }}>TOTAL (IN HOUSE)</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px', color: '#ffd700' }}>{totals.persons ?? 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px' }}>{totals.childs ?? 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '14px', bgcolor: '#ffd700', color: '#000' }}>{totals.total ?? 0}</TableCell>
                                    <TableCell sx={{ ...cellStyle, fontWeight: 'bold', fontSize: '12px' }}>
                                        <span style={{ color: '#4ade80' }}>Ate {totals.ate ?? 0}</span>
                                        <span style={{ color: '#8faac8' }}> / </span>
                                        <span style={{ color: '#f87171' }}>Not {totals.not_ate ?? 0}</span>
                                        {totals.not_marked > 0 && (
                                            <div style={{ color: '#8faac8', fontSize: '10px', fontWeight: 'normal' }}>{totals.not_marked} room(s) not marked</div>
                                        )}
                                    </TableCell>
                                    <TableCell colSpan={2} sx={cellStyle}></TableCell>
                                </TableRow>
                            )}
                            {totals.reservations > 0 && (
                                <TableRow sx={{ bgcolor: "#111c31" }}>
                                    <TableCell colSpan={13} sx={{ ...cellStyle, textAlign: 'left', color: '#7dd3fc', fontWeight: 'bold' }}>
                                        Upcoming CP reservations (next 7 days): {totals.reservations}, {totals.reservation_persons} persons (not in total)
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            ) : (
                <Box sx={{ textAlign: "center", py: 10, bgcolor: '#111c31', borderRadius: '8px', border: '1px solid #1c2b4d' }}>
                    <Typography sx={{ color: "#8faac8" }}>No data available for the selected date.</Typography>
                </Box>
            )}

            {/* YES: how many ate / NO: how many did not eat */}
            <Dialog open={!!markDialog} onClose={() => !saving && setMarkDialog(null)} maxWidth="xs" fullWidth>
                {markDialog && (
                    <>
                        <DialogTitle sx={{ fontWeight: 'bold' }}>
                            Room {markDialog.item.room_no} - {markDialog.mode === "yes" ? "Breakfast: YES" : "Breakfast: NO"}
                        </DialogTitle>
                        <DialogContent>
                            <Typography sx={{ fontSize: '13px', mb: 2, color: '#b0b8c4' }}>
                                {markDialog.item.guest_name} · {roomPeople(markDialog.item)} guest(s)
                            </Typography>
                            <TextField
                                autoFocus
                                fullWidth
                                size="small"
                                type="number"
                                label={markDialog.mode === "yes" ? "How many ate?" : "How many did not eat?"}
                                value={markDialog.count}
                                onChange={(e) => setMarkDialog((prev) => ({ ...prev, count: e.target.value }))}
                                onKeyDown={(e) => e.key === "Enter" && saveMark()}
                                inputProps={{ min: 0, max: roomPeople(markDialog.item) }}
                            />
                            {(() => {
                                const people = roomPeople(markDialog.item);
                                const n = parseInt(markDialog.count, 10);
                                if (isNaN(n) || n < 0 || n > people) return null;
                                const ate = markDialog.mode === "yes" ? n : people - n;
                                return (
                                    <Typography sx={{ fontSize: '12px', mt: 1.5 }}>
                                        <span style={{ color: '#4ade80', fontWeight: 'bold' }}>Ate: {ate}</span>
                                        {"  ·  "}
                                        <span style={{ color: '#f87171', fontWeight: 'bold' }}>Did not eat: {people - ate}</span>
                                    </Typography>
                                );
                            })()}
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={() => setMarkDialog(null)} disabled={saving} sx={{ color: '#fff' }}>CANCEL</Button>
                            <Button variant="contained" onClick={saveMark} disabled={saving}
                                sx={{ bgcolor: markDialog.mode === "yes" ? '#2e7d32' : '#c62828', fontWeight: 'bold' }}>
                                {saving ? "SAVING..." : "SAVE"}
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
        </Box>
    );
}
