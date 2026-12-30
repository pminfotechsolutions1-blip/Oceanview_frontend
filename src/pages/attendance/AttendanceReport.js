import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Typography, Button, TextField, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  CircularProgress, Dialog, DialogTitle, DialogContent, IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import dayjs from "dayjs";
import API from "../../API/API";
import { getImageUrl } from "../../utils/getImageUrl";
import AttendanceEditDialog from "./AttendanceEditDialog";

const api = new API();

// Attendance: present / absent report (admin). One row per employee per date with the IN / OUT photo and exact time.
// P = present (IN photo taken), A = absent (had a shift, no IN), OFF = no shift that day, PENDING = today, shift not started.

const STATUS = {
  P: { label: "PRESENT", bg: "#1b5e20", fg: "#b9f6ca" },
  A: { label: "ABSENT", bg: "#7f1d1d", fg: "#ffcdd2" },
  LEAVE: { label: "LEAVE", bg: "#ffd600", fg: "#b00000" },
  WO: { label: "WEEKLY OFF", bg: "#ffd600", fg: "#1b5e20" },
  HALF: { label: "HALF DAY LEAVE", bg: "#ff9800", fg: "#ffffff" },
  OFF: { label: "OFF", bg: "#3a3a1a", fg: "#ffd600" },
  PENDING: { label: "PENDING", bg: "#1d2a40", fg: "#8faac8" },
  "-": { label: "-", bg: "transparent", fg: "#5f7391" },
};
const leaveOf = (s) => (s.LEAVE || 0) + (s.WO || 0) + (s.HALF || 0); // approved leave / weekly off / half day leave
const t12 = (hhmm) => (hhmm ? dayjs(`2000-01-01 ${hhmm}`).format("hh:mm A") : "-");
const at12 = (dt) => (dt ? dayjs(dt).format("hh:mm:ss A") : "-");
const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap", bgcolor: "#1a253a" };
const cell = { color: "#fff", whiteSpace: "nowrap", borderColor: "#2a3a5a" };
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
  "& .MuiInputLabel-root": { color: "#8faac8" },
  "& input": { colorScheme: "dark" },
};

export default function AttendanceReport() {
  const [from, setFrom] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(dayjs().format("YYYY-MM-DD"));
  // the quick button whose dates are showing is highlighted; other dates typed by hand highlight none
  const todayStr = dayjs().format("YYYY-MM-DD");
  const activeRange = to !== todayStr ? "" : from === todayStr ? "today"
    : from === dayjs().startOf("month").format("YYYY-MM-DD") ? "month" : "";
  const rangeBtnSx = (on) => (on ? { bgcolor: "#1976d2", color: "#fff", fontWeight: "bold", borderColor: "#1976d2", "&:hover": { bgcolor: "#1565c0" } } : {});
  const [employeeId, setEmployeeId] = useState("");
  const [status, setStatus] = useState("");
  const [employees, setEmployees] = useState([]);
  const [data, setData] = useState({ rows: [], summary: [] });
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [editRow, setEditRow] = useState(null);

  useEffect(() => {
    api.get("api/employees").then((r) => setEmployees((r?.data || []).filter((e) => e.is_active))).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = `from=${from}&to=${to}${employeeId ? `&employee_id=${employeeId}` : ""}`;
      const res = await api.get(`api/attendance/report?${q}`);
      setData(res?.data || { rows: [], summary: [] });
    } catch (e) {
      setData({ rows: [], summary: [] });
    } finally {
      setLoading(false);
    }
  }, [from, to, employeeId]);

  useEffect(() => { load(); }, [load]);

  // newest date first; hide future "-" rows
  const rows = useMemo(() => data.rows
    .filter((r) => r.status !== "-" && (!status || r.status === status || (status === "L" && r.late_minutes > 0)
      || (status === "LV" && ["LEAVE", "WO", "HALF"].includes(r.status)) || (status === "OM" && r.out_missing)))
    .sort((a, b) => b.date.localeCompare(a.date) || a.employee_name.localeCompare(b.employee_name)), [data.rows, status]);

  const total = data.summary.reduce((s, x) => ({ P: s.P + x.P, A: s.A + x.A, L: s.L + x.L, OFF: s.OFF + x.OFF,
    LV: s.LV + leaveOf(x), OM: s.OM + (x.OUT_MISSING || 0) }), { P: 0, A: 0, L: 0, OFF: 0, LV: 0, OM: 0 });

  const Thumb = ({ path, label }) => (path ? (
    <Box component="img" src={getImageUrl(path)} alt="" onClick={() => setPhoto({ path, label })}
      sx={{ width: 40, height: 40, objectFit: "cover", borderRadius: "4px", cursor: "pointer", border: "1px solid #3a4a6b", verticalAlign: "middle" }} />
  ) : <Box component="span" sx={{ color: "#5f7391" }}>-</Box>);

  const Card = ({ label, value, color, k }) => (
    <Box onClick={() => setStatus((s) => (s === k ? "" : k))}
      sx={{ cursor: "pointer", flex: "1 1 140px", p: 1.5, borderRadius: "6px", bgcolor: "#16223a",
        border: `1px solid ${status === k ? color : "#2a3a5a"}`, borderLeft: `4px solid ${color}` }}>
      <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>{label}</Typography>
      <Typography sx={{ color, fontSize: "26px", fontWeight: "bold", lineHeight: 1.2 }}>{value}</Typography>
    </Box>
  );

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>ATTENDANCE REPORT (PRESENT / ABSENT)</Typography>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
        <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} sx={inputSx} value={from}
          onChange={(e) => setFrom(e.target.value)} />
        <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} sx={inputSx} value={to}
          inputProps={{ min: from }} onChange={(e) => setTo(e.target.value)} />
        <TextField size="small" select label="Employee" sx={{ ...inputSx, minWidth: 200 }} value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}>
          <MenuItem value="">ALL EMPLOYEES</MenuItem>
          {employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.employee_name}</MenuItem>)}
        </TextField>
        <Button variant="outlined" sx={rangeBtnSx(activeRange === "today")} onClick={() => { setFrom(dayjs().format("YYYY-MM-DD")); setTo(dayjs().format("YYYY-MM-DD")); }}>Today</Button>
        <Button variant="outlined" sx={rangeBtnSx(activeRange === "month")} onClick={() => { setFrom(dayjs().startOf("month").format("YYYY-MM-DD")); setTo(dayjs().format("YYYY-MM-DD")); }}>This Month</Button>
        {loading && <CircularProgress size={22} />}
      </Box>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mb: 2 }}>
        <Card k="P" label="PRESENT" value={total.P} color="#69f0ae" />
        <Card k="A" label="ABSENT" value={total.A} color="#ff6b6b" />
        <Card k="L" label="LATE" value={total.L} color="#ffb74d" />
        <Card k="LV" label="LEAVE / WEEKLY OFF" value={total.LV} color="#ff9800" />
        <Card k="OM" label="OUT MISSING" value={total.OM} color="#ff1744" />
        <Card k="OFF" label="OFF (NO SHIFT)" value={total.OFF} color="#ffd600" />
      </Box>

      {/* per employee totals */}
      {data.summary.length > 1 && (
        <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b", mb: 2 }}>
          <Table size="small">
            <TableHead><TableRow>
              {["Employee", "Present", "Absent", "Late", "Leave / W.Off", "OUT Missing", "Off"].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
            </TableRow></TableHead>
            <TableBody>
              {data.summary.map((s) => (
                <TableRow key={s.employee_id} hover onClick={() => setEmployeeId(s.employee_id)} sx={{ cursor: "pointer" }}>
                  <TableCell sx={{ ...cell, fontWeight: "bold" }}>{s.employee_name}</TableCell>
                  <TableCell sx={{ ...cell, color: "#69f0ae", fontWeight: "bold" }}>{s.P}</TableCell>
                  <TableCell sx={{ ...cell, color: "#ff6b6b", fontWeight: "bold" }}>{s.A}</TableCell>
                  <TableCell sx={{ ...cell, color: "#ffb74d", fontWeight: "bold" }}>{s.L}</TableCell>
                  <TableCell sx={{ ...cell, color: "#ff9800", fontWeight: "bold" }}>{leaveOf(s)}</TableCell>
                  <TableCell sx={{ ...cell, color: s.OUT_MISSING ? "#ff1744" : "#5f7391", fontWeight: "bold" }}>{s.OUT_MISSING || 0}</TableCell>
                  <TableCell sx={{ ...cell, color: "#ffd600" }}>{s.OFF}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead><TableRow>
            {["Date", "Employee", "Shift", "Status", "IN Photo", "IN Time", "OUT Photo", "OUT Time", "Taken By", "Action"].map((h) => (
              <TableCell key={h} sx={head}>{h}</TableCell>
            ))}
          </TableRow></TableHead>
          <TableBody>
            {rows.length ? rows.map((r) => {
              const st = STATUS[r.status] || STATUS["-"];
              return (
                <TableRow key={`${r.employee_id}-${r.date}`} hover>
                  <TableCell sx={cell}>
                    {dayjs(r.date).format("DD-MM-YYYY")}
                    <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{dayjs(r.date).format("dddd")}</Typography>
                  </TableCell>
                  <TableCell sx={cell}>
                    <Typography sx={{ fontWeight: "bold", fontSize: "14px" }}>{r.employee_name}</Typography>
                    <Typography sx={{ fontSize: "11px", color: "#00d7d7" }}>{r.designation}</Typography>
                  </TableCell>
                  <TableCell sx={cell}>
                    {r.shift_name ? <>SHIFT {r.shift_name}<Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{t12(r.shift_in)} - {t12(r.shift_out)}</Typography></> : "-"}
                  </TableCell>
                  <TableCell sx={cell}>
                    <Box component="span" sx={{ px: 1, py: 0.3, borderRadius: "4px", fontSize: "12px", fontWeight: "bold", bgcolor: st.bg, color: st.fg }}>{st.label}</Box>
                  </TableCell>
                  <TableCell sx={cell}><Thumb path={r.in_photo} label={`${r.employee_name} IN ${dayjs(r.date).format("DD-MM-YYYY")} ${at12(r.in_at)}`} /></TableCell>
                  <TableCell sx={cell}>
                    <Typography sx={{ fontWeight: "bold", fontSize: "14px" }}>{at12(r.in_at)}</Typography>
                    {r.late_minutes > 0 && <Typography sx={{ fontSize: "12px", color: "#ff6b6b", fontWeight: "bold" }}>Late {r.late_minutes} min</Typography>}
                  </TableCell>
                  <TableCell sx={cell}><Thumb path={r.out_photo} label={`${r.employee_name} OUT ${at12(r.out_at)}`} /></TableCell>
                  <TableCell sx={cell}>
                    <Typography sx={{ fontWeight: "bold", fontSize: "14px" }}>{at12(r.out_at)}</Typography>
                    {r.out_at && dayjs(r.out_at).format("YYYY-MM-DD") !== r.date && (
                      <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{dayjs(r.out_at).format("DD-MM-YYYY")}</Typography>
                    )}
                    {r.early_minutes > 0 && <Typography sx={{ fontSize: "12px", color: "#ffb74d", fontWeight: "bold" }}>Early {r.early_minutes} min</Typography>}
                    {r.in_at && !r.out_at && (r.out_missing
                      ? <Box component="span" sx={{ px: 0.8, py: 0.2, borderRadius: "4px", fontSize: "12px", fontWeight: "bold", bgcolor: "#ff1744", color: "#fff" }}>OUT MISSING</Box>
                      : <Typography sx={{ fontSize: "12px", color: "#ffb74d" }}>OUT pending</Typography>)}
                  </TableCell>
                  <TableCell sx={{ ...cell, fontSize: "12px", color: "#8faac8" }}>
                    {r.in_by && <div>IN: {r.in_by}</div>}
                    {r.late_allowed_by && <div style={{ color: "#ffb74d" }}>LATE ALLOWED: {r.late_allowed_by}</div>}
                    {r.early_out_allowed_by && <div style={{ color: "#ffb74d" }}>EARLY OUT ALLOWED: {r.early_out_allowed_by}</div>}
                    {r.out_by && <div>OUT: {r.out_by}</div>}
                    {r.marked_by && <div>MARKED: {r.marked_by}</div>}
                    {r.edited_by && <div style={{ color: "#ffb74d" }} title={r.edit_note || ""}>EDITED: {r.edited_by}</div>}
                  </TableCell>
                  <TableCell sx={cell}>
                    {r.id ? (
                      <Button size="small" sx={{ color: "#4B90FC" }} onClick={() => setEditRow(r)}>Edit</Button>
                    ) : r.status !== "-" ? (
                      <Button size="small" sx={{ color: "#69f0ae" }} onClick={() => setEditRow(r)}>+ Add</Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            }) : (
              <TableRow><TableCell colSpan={10} align="center" sx={{ ...cell, py: 3, color: "#8faac8" }}>
                {loading ? "Loading..." : "No records"}
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <AttendanceEditDialog row={editRow} onClose={() => setEditRow(null)} onSaved={() => { setEditRow(null); load(); }} />

      <Dialog open={!!photo} onClose={() => setPhoto(null)} maxWidth="md"
        PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ display: "flex", alignItems: "center", py: 1 }}>
          <Box sx={{ flex: 1, fontSize: "15px", fontWeight: "bold" }}>{photo?.label}</Box>
          <IconButton size="small" onClick={() => setPhoto(null)} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent>
          {photo && <img src={getImageUrl(photo.path)} alt="" style={{ maxWidth: "100%", maxHeight: "75vh", display: "block", margin: "0 auto" }} />}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
