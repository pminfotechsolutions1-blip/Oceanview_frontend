import React, { useState, useEffect, useMemo } from "react";
import {
  Paper, Typography, Button, Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  CircularProgress, Chip, Dialog, DialogContent, IconButton, TextField, InputAdornment,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import RefreshIcon from "@mui/icons-material/Refresh";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import LoginIcon from "@mui/icons-material/Login";
import LogoutIcon from "@mui/icons-material/Logout";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import API from "../../API/API";
import { getImageUrl } from "../../utils/imageHelper";
import { toast } from "react-toastify";
import dayjs from "dayjs";

const api = new API();

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#00d7d7", contrastText: "#ffffff" },
    background: { default: "#0E1729", paper: "#0b1120" },
    text: { primary: "#ffffff", secondary: "#8faac8" },
  },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: "none", borderRadius: 0, fontWeight: 600 } } },
    MuiPaper: { styleOverrides: { root: { borderRadius: 0, backgroundImage: "none" } } },
    MuiChip: { styleOverrides: { root: { borderRadius: 0, fontWeight: 600 } } },
  },
});

const darkField = {
  bgcolor: "#223344",
  borderRadius: "0px",
  border: "1px solid #4D5E69",
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiOutlinedInput-root": { color: "#ffffff !important", height: "32px", fontSize: "13px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "4px 8px", color: "#ffffff !important", WebkitTextFillColor: "#ffffff !important", fontSize: "13px" },
  "& .MuiSvgIcon-root": { color: "#8899bb" },
};

const IN_COLOR = "#4caf50";
const OUT_COLOR = "#ff9800";

const headCell = { fontWeight: 700, py: 0.8, px: 1.2, color: "#8faac8", fontSize: "11px", whiteSpace: "nowrap", borderBottom: "1px solid #4D5E69" };
const bodyCell = { py: 0.8, px: 1.2, whiteSpace: "nowrap", borderBottom: "1px solid #1d2a3a", verticalAlign: "middle" };

const fmtDateTime = (v) => (v ? dayjs(v).format("DD-MM-YYYY hh:mm A") : "-");
const fmtTime = (v) => (v ? dayjs(v).format("hh:mm A") : "-");
const money = (v) => parseFloat(v || 0).toFixed(2);

export default function GuestMovementReport() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ check_ins: 0, check_outs: 0, check_in_persons: 0, check_out_persons: 0 });
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | CHECK-IN | CHECK-OUT
  const [search, setSearch] = useState("");
  const [openImage, setOpenImage] = useState(null);

  const fetchData = async (d = date) => {
    setLoading(true);
    try {
      const res = await api.get("api/reports/guest-movement", { date: d });
      const body = res?.data || {};
      setRows(Array.isArray(body.data) ? body.data : []);
      setSummary(body.summary || { check_ins: 0, check_outs: 0, check_in_persons: 0, check_out_persons: 0 });
    } catch (e) {
      console.error("Guest movement report error:", e);
      toast.error("Failed to load report");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== "ALL" && r.event_type !== typeFilter) return false;
      if (!q) return true;
      return [r.room_number, r.guest_name, r.booking_guest_name, r.phone, r.company_name, r.booking_id, r.check_in_user, r.check_out_user, r.event_type]
        .some((v) => v && String(v).toLowerCase().includes(q));
    });
  }, [rows, typeFilter, search]);

  const shiftDate = (days) => setDate(dayjs(date).add(days, "day").format("YYYY-MM-DD"));

  const exportCsv = () => {
    if (!filtered.length) {
      toast.info("No rows to export");
      return;
    }
    const header = ["Type", "Time", "Room", "Guest Name", "Phone", "Company", "Booking ID", "Persons", "Child", "Nights",
      "Check-In", "Check-In By", "Check-Out", "Check-Out By", "Current Status", "Gross", "Advance", "Balance", "Credit", "Pay Mode", "Booking Type", "Food Plan"];
    const lines = filtered.map((r) => [
      r.event_type, fmtDateTime(r.event_at), r.room_number, r.guest_name, r.phone, r.company_name, r.booking_id, r.persons, r.child, r.nights,
      fmtDateTime(r.check_in_at), r.check_in_user || "", r.current_status === "CHECKED-OUT" ? fmtDateTime(r.check_out_at) : "", r.check_out_user || "",
      r.current_status, money(r.total_gross), money(r.advance_amt), money(r.balance_amt), money(r.credit), r.pay_mode || "", r.booking_type || "", r.food_plan || "",
    ]);
    const csv = [header, ...lines]
      .map((cols) => cols.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `guest-movement-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderImages = (imgs) => {
    if (!imgs || imgs.length === 0) return <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>No images</Typography>;
    return (
      <Box sx={{ display: "flex", gap: 0.6, alignItems: "center" }}>
        {imgs.map((img, i) => (
          <Box
            key={i}
            component="img"
            src={getImageUrl(img)}
            onClick={() => setOpenImage(getImageUrl(img))}
            sx={{ width: 34, height: 34, objectFit: "cover", border: "1px solid #4D5E69", cursor: "pointer", flexShrink: 0, "&:hover": { borderColor: "#00d7d7" } }}
          />
        ))}
      </Box>
    );
  };

  const filterBtn = (value, label, count, color) => (
    <Button
      onClick={() => setTypeFilter(value)}
      sx={{
        height: 32, px: 1.5, fontSize: "12px",
        border: `1px solid ${typeFilter === value ? color : "#4D5E69"}`,
        bgcolor: typeFilter === value ? `${color}22` : "#1a2236",
        color: typeFilter === value ? color : "#D1D3D4",
        "&:hover": { bgcolor: `${color}33` },
      }}
    >
      {label}
      <Box component="span" sx={{ ml: 1, px: 0.8, bgcolor: color, color: "#0b1120", fontWeight: 800, fontSize: "11px" }}>{count}</Box>
    </Button>
  );

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ width: "100%", minHeight: "calc(100vh - 70px)", bgcolor: "#0E1729", py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 2 }, color: "#ffffff" }}>
        <Paper elevation={0} sx={{ bgcolor: "#0b1120", border: "1px solid #4D5E69", minHeight: 450, overflow: "hidden" }}>
          {/* Header */}
          <Box sx={{ bgcolor: "#2C8D8D", py: 0.8, px: 2, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #4D5E69", gap: 1, flexWrap: "wrap" }}>
            <Typography sx={{ color: "#ffffff", fontSize: { xs: "13px", sm: "14px" }, fontWeight: 600 }}>
              Check-In / Check-Out Report
            </Typography>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button size="small" startIcon={<RefreshIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={() => fetchData()}
                sx={{ bgcolor: "#1a2236", color: "#00d7d7", border: "1px solid #4D5E69", fontSize: "11px", height: 28, "&:hover": { bgcolor: "#223344" } }}>
                Refresh
              </Button>
              <Button size="small" startIcon={<FileDownloadIcon sx={{ fontSize: "0.9rem !important" }} />} onClick={exportCsv}
                sx={{ bgcolor: "#1a2236", color: "#00d7d7", border: "1px solid #4D5E69", fontSize: "11px", height: 28, "&:hover": { bgcolor: "#223344" } }}>
                Export
              </Button>
            </Box>
          </Box>

          <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            {/* Controls */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <IconButton size="small" onClick={() => shiftDate(-1)} sx={{ border: "1px solid #4D5E69", borderRadius: 0, height: 34, color: "#D1D3D4" }}>
                  <ChevronLeftIcon fontSize="small" />
                </IconButton>
                <TextField type="date" size="small" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} sx={{ width: 150, ...darkField }} />
                <IconButton size="small" onClick={() => shiftDate(1)} sx={{ border: "1px solid #4D5E69", borderRadius: 0, height: 34, color: "#D1D3D4" }}>
                  <ChevronRightIcon fontSize="small" />
                </IconButton>
              </Box>
              {filterBtn("ALL", "All", summary.check_ins + summary.check_outs, "#00d7d7")}
              {filterBtn("CHECK-IN", "Check-Ins", summary.check_ins, IN_COLOR)}
              {filterBtn("CHECK-OUT", "Check-Outs", summary.check_outs, OUT_COLOR)}
              <TextField
                size="small"
                placeholder="Search room, guest, phone, company, user..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ flex: 1, minWidth: 220, ...darkField }}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" sx={{ color: "#8899bb" }} /></InputAdornment> }}
              />
            </Box>

            {/* Summary */}
            <Box sx={{ display: "flex", gap: 3, mb: 1.5, flexWrap: "wrap" }}>
              <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>
                Check-Ins: <b style={{ color: IN_COLOR }}>{summary.check_ins}</b> rooms / <b style={{ color: IN_COLOR }}>{summary.check_in_persons}</b> persons
              </Typography>
              <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>
                Check-Outs: <b style={{ color: OUT_COLOR }}>{summary.check_outs}</b> rooms / <b style={{ color: OUT_COLOR }}>{summary.check_out_persons}</b> persons
              </Typography>
            </Box>

            {loading ? (
              <Box display="flex" justifyContent="center" alignItems="center" height={250}>
                <CircularProgress size={28} sx={{ color: "#00d7d7" }} />
              </Box>
            ) : (
              <TableContainer sx={{ overflowX: "auto", border: "1px solid #4D5E69", "&::-webkit-scrollbar": { height: 6 }, "&::-webkit-scrollbar-thumb": { backgroundColor: "#4D5E69" } }}>
                <Table sx={{ minWidth: 1300 }} size="small">
                  <TableHead sx={{ bgcolor: "#131B2E" }}>
                    <TableRow>
                      <TableCell sx={headCell}>TYPE / TIME</TableCell>
                      <TableCell sx={headCell}>ROOM</TableCell>
                      <TableCell sx={headCell}>GUEST / PH NO</TableCell>
                      <TableCell sx={headCell}>ID IMAGES</TableCell>
                      <TableCell sx={headCell}>COMPANY</TableCell>
                      <TableCell sx={{ ...headCell, textAlign: "center" }}>PERSONS</TableCell>
                      <TableCell sx={headCell}>CHECK-IN</TableCell>
                      <TableCell sx={headCell}>CHECK-OUT</TableCell>
                      <TableCell sx={{ ...headCell, textAlign: "center" }}>NIGHTS</TableCell>
                      <TableCell sx={{ ...headCell, textAlign: "right" }}>AMOUNT</TableCell>
                      <TableCell sx={headCell}>STATUS NOW</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filtered.length > 0 ? (
                      filtered.map((r, idx) => {
                        const isIn = r.event_type === "CHECK-IN";
                        const color = isIn ? IN_COLOR : OUT_COLOR;
                        const checkedOut = r.current_status === "CHECKED-OUT";
                        return (
                          <TableRow key={r.key} sx={{ bgcolor: idx % 2 === 0 ? "#0b1120" : "#111927", "&:hover": { bgcolor: "#1a2738" }, borderLeft: `3px solid ${color}` }}>
                            {/* Type / time */}
                            <TableCell sx={bodyCell}>
                              <Chip
                                icon={isIn ? <LoginIcon sx={{ fontSize: "13px !important", color: "#fff !important" }} /> : <LogoutIcon sx={{ fontSize: "13px !important", color: "#fff !important" }} />}
                                label={r.event_type}
                                size="small"
                                sx={{ height: 20, fontSize: "10px", fontWeight: 800, bgcolor: color, color: "#fff" }}
                              />
                              <Typography sx={{ fontSize: "14px", fontWeight: 800, color, mt: 0.4 }}>{fmtTime(r.event_at)}</Typography>
                              <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>by {r.event_user || "-"}</Typography>
                            </TableCell>

                            {/* Room */}
                            <TableCell sx={bodyCell}>
                              <Box sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", border: "1px solid #ef5350", px: 1.2, height: 24, minWidth: 42, bgcolor: "#142233", color: "#ef5350", fontWeight: 800, fontSize: "1.1rem" }}>
                                {r.room_number || "-"}
                              </Box>
                            </TableCell>

                            {/* Guest */}
                            <TableCell sx={bodyCell}>
                              <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#ffffff", textTransform: "uppercase" }}>{r.guest_name || "-"}</Typography>
                              <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#00d7d7" }}>{r.phone || "-"}</Typography>
                              {r.id_proof_type && (
                                <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>{r.id_proof_type} {r.id_proof_no || ""}</Typography>
                              )}
                            </TableCell>

                            {/* Images */}
                            <TableCell sx={bodyCell}>{renderImages(r.images)}</TableCell>

                            {/* Company */}
                            <TableCell sx={bodyCell}>
                              <Typography sx={{ fontSize: "12px", fontWeight: 600, color: "#ffffff", textTransform: "uppercase" }}>{r.company_name || "-"}</Typography>
                              <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>{r.booking_id || ""}</Typography>
                              <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>{[r.booking_type, r.food_plan].filter(Boolean).join(" / ")}</Typography>
                            </TableCell>

                            {/* Persons */}
                            <TableCell sx={{ ...bodyCell, textAlign: "center" }}>
                              <Typography sx={{ fontSize: "15px", fontWeight: 800 }}>{r.persons || "-"}</Typography>
                              {Number(r.child) > 0 && <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>+ {r.child} Child</Typography>}
                            </TableCell>

                            {/* Check-in */}
                            <TableCell sx={bodyCell}>
                              <Typography sx={{ fontSize: "12px", color: isIn ? IN_COLOR : "#D1D3D4", fontWeight: isIn ? 700 : 400 }}>{fmtDateTime(r.check_in_at)}</Typography>
                              <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>by {r.check_in_user || "-"}</Typography>
                            </TableCell>

                            {/* Check-out */}
                            <TableCell sx={bodyCell}>
                              {checkedOut ? (
                                <>
                                  <Typography sx={{ fontSize: "12px", color: !isIn ? OUT_COLOR : "#D1D3D4", fontWeight: !isIn ? 700 : 400 }}>{fmtDateTime(r.check_out_at)}</Typography>
                                  <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>by {r.check_out_user || "-"}</Typography>
                                </>
                              ) : (
                                <>
                                  <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>{fmtDateTime(r.check_out_at)}</Typography>
                                  <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>(planned)</Typography>
                                </>
                              )}
                            </TableCell>

                            {/* Nights */}
                            <TableCell sx={{ ...bodyCell, textAlign: "center" }}>
                              <Typography sx={{ fontSize: "13px", fontWeight: 700 }}>{r.nights || "-"}</Typography>
                            </TableCell>

                            {/* Amount */}
                            <TableCell sx={{ ...bodyCell, textAlign: "right" }}>
                              <Typography sx={{ fontSize: "12px", fontWeight: 700 }}>₹{money(r.total_gross)}</Typography>
                              <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>
                                {parseFloat(r.credit || 0) > 0 ? `Credit ₹${money(r.credit)}` : `Adv ₹${money(r.advance_amt)} | Bal ₹${money(r.balance_amt)}`}
                              </Typography>
                              {r.pay_mode && <Typography sx={{ fontSize: "10px", color: "#8faac8" }}>{r.pay_mode}</Typography>}
                            </TableCell>

                            {/* Current status */}
                            <TableCell sx={bodyCell}>
                              <Chip label={r.current_status} size="small"
                                sx={{ height: 18, fontSize: "9px", fontWeight: 700, bgcolor: checkedOut ? "#616161" : "#ef5350", color: "#fff" }} />
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={11} align="center" sx={{ py: 4, color: "#8faac8", fontSize: "12px" }}>
                          No check-ins or check-outs on {dayjs(date).format("DD-MM-YYYY")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Paper>

        <Dialog open={Boolean(openImage)} onClose={() => setOpenImage(null)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: "#0b1120", border: "1px solid #4D5E69" } }}>
          <IconButton onClick={() => setOpenImage(null)} sx={{ position: "absolute", right: 4, top: 4, color: "white" }}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <DialogContent sx={{ p: 2, display: "flex", justifyContent: "center" }}>
            {openImage && <Box component="img" src={openImage} sx={{ maxWidth: "100%", maxHeight: "75vh", objectFit: "contain" }} />}
          </DialogContent>
        </Dialog>
      </Box>
    </ThemeProvider>
  );
}
