import { useCallback, useEffect, useState } from "react";
import {
  Box, Typography, Button, TextField, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions,
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Leave / Week Off requests (admin). Reception raises them in Staff Attendance (hotel-app); admin approves / rejects here.
// Only APPROVED days show W / L on MONTHLY ATTENDANCE. A request added here also starts PENDING.

const TYPE = { W: "Week Off", L: "Leave", H: "Half Day Leave" };
const BADGE = { W: "W", L: "L", H: "1/2" };
const STATUS_COLOR = { PENDING: "#ffb74d", APPROVED: "#69f0ae", REJECTED: "#ff6b6b" };
const fmt = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "-");

const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap", bgcolor: "#1a253a", borderColor: "#2a3a5a" };
const cell = { color: "#e0e6f0", borderColor: "#2a3a5a", py: 1 };
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
  "& .MuiInputLabel-root": { color: "#8faac8" },
  "& input": { colorScheme: "dark" },
  "& .MuiSvgIcon-root": { color: "#8faac8" },
};
const emptyForm = { employee_id: "", type: "W", from_date: dayjs().format("YYYY-MM-DD"), to_date: dayjs().format("YYYY-MM-DD"), reason: "" };

export default function LeaveRequests() {
  const [status, setStatus] = useState("PENDING");
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [rows, setRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const isSuperAdmin = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "") === "superadmin";

  const openEdit = (r) => {
    setForm({ employee_id: r.employee_id, type: r.type, from_date: String(r.from_date).slice(0, 10), to_date: String(r.from_date).slice(0, 10), reason: r.reason || "" });
    setEditId(r.id);
    setOpen(true);
  };

  useEffect(() => {
    api.get("api/employees").then((r) => setEmployees((r?.data || []).filter((e) => e.is_active))).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (status) q.set("status", status);
      if (month) q.set("month", month);
      const res = await api.get(`api/attendance/leave-requests?${q.toString()}`);
      setRows(res?.data || []);
    } catch (e) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [status, month]);

  useEffect(() => { load(); }, [load]);

  // week offs allowed / used in the chosen date's month: W is disabled once they are used up
  const [weekOff, setWeekOff] = useState(null);
  useEffect(() => {
    setWeekOff(null);
    if (!open || !form.employee_id || !form.from_date) return;
    let alive = true;
    const q = new URLSearchParams({ employee_id: form.employee_id, date: form.from_date });
    if (editId) q.set("except_id", editId);
    api.get(`api/attendance/leave-requests/week-off?${q.toString()}`)
      .then((r) => { if (alive && r?.data) setWeekOff(r.data); }).catch(() => {});
    return () => { alive = false; };
  }, [open, form.employee_id, form.from_date, editId]);
  const weekOffFull = !!weekOff && weekOff.left <= 0;
  useEffect(() => {
    if (weekOffFull && form.type === "W") setForm((f) => ({ ...f, type: "L" }));
  }, [weekOffFull, form.type]);

  const decide = async (r, next) => {
    if (next === "REJECTED" && !await appConfirm(`Reject ${r.employee_name}'s ${TYPE[r.type]} request?`)) return;
    setBusyId(r.id);
    try {
      const res = await api.post(`api/attendance/leave-requests/${r.id}/decide`, { status: next }, true);
      if (!res) return;
      toast.success(`${r.employee_name}: ${res.data?.message || next}`);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (r) => {
    if (!await appConfirm(`Delete ${r.employee_name}'s ${TYPE[r.type]} request (${fmt(r.from_date)})?`)) return;
    try {
      await api.delete(`api/attendance/leave-requests/${r.id}`);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Delete failed");
    }
  };

  const save = async () => {
    if (!form.employee_id) return toast.error("Please select employee!");
    if (!form.from_date) return toast.error("Please select date!");
    setSaving(true);
    try {
      const payload = { employee_id: form.employee_id, type: form.type, from_date: form.from_date, reason: form.reason };
      const res = await api.post(editId ? `api/attendance/leave-requests/${editId}` : "api/attendance/leave-requests", payload, true);
      if (!res) return;
      toast.success(res.data?.message || "Saved");
      setOpen(false);
      load();
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: "bold" }}>LEAVE / WEEK OFF REQUESTS</Typography>
        <Button variant="contained" onClick={() => { setForm(emptyForm); setEditId(null); setOpen(true); }} sx={{ fontWeight: "bold" }}>+ Add Leave / Week Off</Button>
      </Box>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
        <TextField size="small" select label="Status" sx={{ ...inputSx, minWidth: 170 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          <MenuItem value="">ALL</MenuItem>
          <MenuItem value="PENDING">PENDING</MenuItem>
          <MenuItem value="APPROVED">APPROVED</MenuItem>
          <MenuItem value="REJECTED">REJECTED</MenuItem>
        </TextField>
        <TextField size="small" type="month" label="Month" InputLabelProps={{ shrink: true }} sx={{ ...inputSx, minWidth: 200 }}
          value={month} onChange={(e) => setMonth(e.target.value)} />
        <Button variant="outlined" onClick={() => setMonth(dayjs().format("YYYY-MM"))}>This Month</Button>
        {month && <Button onClick={() => setMonth("")} sx={{ color: "#8faac8" }}>All Months</Button>}
        {loading && <CircularProgress size={22} />}
      </Box>

      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b", borderRadius: 0, boxShadow: "none" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {["S.NO", "Employee", "Type", "Date", "Reason", "Requested By", "Status", "Action"].map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length ? rows.map((r, i) => (
              <TableRow key={r.id} hover>
                <TableCell sx={cell}>{i + 1}</TableCell>
                <TableCell sx={{ ...cell, whiteSpace: "nowrap" }}>
                  <b>{r.employee_name}</b>
                  <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{r.designation} · Weekly Off {r.weekly_off}</Typography>
                </TableCell>
                <TableCell sx={{ ...cell, fontWeight: "bold", whiteSpace: "nowrap" }}>
                  <Box component="span" sx={{ bgcolor: "#ffd600", color: r.type === "W" ? "#2e7d32" : "#d50000", px: 0.8, borderRadius: "3px", mr: 1 }}>{BADGE[r.type] || r.type}</Box>
                  {TYPE[r.type]}
                </TableCell>
                <TableCell sx={{ ...cell, whiteSpace: "nowrap" }}>
                  {fmt(r.from_date)}
                  {r.to_date !== r.from_date && <> to {fmt(r.to_date)}</>}
                  <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{dayjs(r.from_date).format("dddd")}</Typography>
                </TableCell>
                <TableCell sx={{ ...cell, maxWidth: 220 }}>{r.reason || "-"}</TableCell>
                <TableCell sx={{ ...cell, whiteSpace: "nowrap" }}>
                  {r.requested_by || "-"}
                  <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>{dayjs(r.created_at).format("DD-MM-YYYY hh:mm A")}</Typography>
                </TableCell>
                <TableCell sx={{ ...cell, whiteSpace: "nowrap" }}>
                  <Box sx={{ color: STATUS_COLOR[r.status], fontWeight: "bold" }}>{r.status}</Box>
                  {r.decided_by && <Typography sx={{ fontSize: "11px", color: "#8faac8" }}>by {r.decided_by}</Typography>}
                </TableCell>
                <TableCell sx={{ ...cell, whiteSpace: "nowrap" }}>
                  {r.status !== "APPROVED" && (
                    <Button size="small" variant="contained" color="success" disabled={busyId === r.id} onClick={() => decide(r, "APPROVED")} sx={{ mr: 1 }}>Approve</Button>
                  )}
                  {r.status !== "REJECTED" && (
                    <Button size="small" variant="outlined" color="error" disabled={busyId === r.id} onClick={() => decide(r, "REJECTED")} sx={{ mr: 1 }}>Reject</Button>
                  )}
                  {isSuperAdmin && (
                    <Button size="small" sx={{ color: "#4B90FC", minWidth: 0, mr: 1 }} onClick={() => openEdit(r)}>Edit</Button>
                  )}
                  <Button size="small" sx={{ color: "#8faac8", minWidth: 0 }} onClick={() => remove(r)}>Delete</Button>
                  {r.admin_note && <Typography sx={{ fontSize: "10px", color: "#8faac8", whiteSpace: "normal", maxWidth: 260 }}>{r.admin_note}</Typography>}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={8} sx={{ ...cell, py: 3, textAlign: "center", color: "#8faac8" }}>
                {loading ? "Loading..." : (status === "PENDING" ? "No pending requests" : "No requests")}
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="xs"
        PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ fontWeight: "bold", bgcolor: "#0e7c86", py: 1.5 }}>{editId ? "Edit Leave / Week Off" : "Add Leave / Week Off"}</DialogTitle>
        <DialogContent sx={{ pt: "16px !important", display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField size="small" select label="Employee" sx={inputSx} value={form.employee_id} disabled={!!editId}
            onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))}>
            {employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.employee_name}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Type" sx={inputSx} value={form.type === "H" ? "L" : form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            helperText={weekOff ? (weekOffFull
              ? `Weekly off already used (${weekOff.used} of ${weekOff.allowed}) in ${weekOff.month}`
              : `Weekly off used ${weekOff.used} of ${weekOff.allowed} in ${weekOff.month}`) : ""}
            FormHelperTextProps={{ sx: { color: weekOffFull ? "#ff6b6b !important" : "#8faac8", mx: 0, fontWeight: weekOffFull ? "bold" : "normal" } }}>
            <MenuItem value="W" disabled={weekOffFull}>W - Week Off{weekOffFull ? " (already used)" : ""}</MenuItem>
            <MenuItem value="L">L - Leave</MenuItem>
          </TextField>
          {/* half day is only for leave: L = full day, H = half day */}
          {form.type !== "W" && (
            <TextField size="small" select label="Leave For" sx={inputSx} value={form.type === "H" ? "H" : "L"}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
              <MenuItem value="L">Full Day</MenuItem>
              <MenuItem value="H">Half Day (1/2)</MenuItem>
            </TextField>
          )}
          <TextField size="small" type="date" label="Date" InputLabelProps={{ shrink: true }} sx={inputSx} value={form.from_date}
            onChange={(e) => setForm((f) => ({ ...f, from_date: e.target.value }))} />
          <TextField size="small" label="Reason" sx={inputSx} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving}>{saving ? "Saving..." : (editId ? "Update" : "Save")}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
