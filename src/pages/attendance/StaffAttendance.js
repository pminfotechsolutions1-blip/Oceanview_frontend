import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box, Typography, Button, Paper, Autocomplete, TextField, Avatar, Dialog, DialogTitle, DialogContent,
  DialogActions, IconButton, CircularProgress, Table, TableHead, TableBody, TableRow, TableCell, TableContainer,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import LoginIcon from "@mui/icons-material/Login";
import LogoutIcon from "@mui/icons-material/Logout";
import RefreshIcon from "@mui/icons-material/Refresh";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { getImageUrl } from "../../utils/getImageUrl";
import AttendanceEditDialog from "./AttendanceEditDialog";

const api = new API();

// Staff attendance (same as the reception app's page): pick the employee, take the IN / OUT photo.
// IN only when the roster gives a shift today; the server time of the upload is saved. Admin can edit.

const t12 = (hhmm) => (hhmm ? dayjs(`2000-01-01 ${hhmm}`).format("hh:mm A") : "-");
const at12 = (dt) => (dt ? dayjs(dt).format("hh:mm:ss A") : "-");
const shiftText = (s) => (s ? `SHIFT ${s.shift_name}  ${t12(s.in_time)} - ${t12(s.out_time)}` : "");
const role = () => (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");

const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap", bgcolor: "#1a253a" };
const cell = { color: "#fff", whiteSpace: "nowrap", borderColor: "#2a3a5a" };
const Pill = ({ children, bg, fg, outline }) => (
  <Box component="span" sx={{ px: 1, py: 0.3, borderRadius: "12px", fontSize: "12px", fontWeight: "bold", whiteSpace: "nowrap",
    bgcolor: outline ? "transparent" : bg, color: fg, border: outline ? `1px solid ${fg}` : "none" }}>{children}</Box>
);

// Camera: live preview -> capture -> retake / save. Falls back to the file picker.
function CameraDialog({ open, title, onClose, onConfirm, busy }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [shot, setShot] = useState(null);
  const [camError, setCamError] = useState("");

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!open || shot) return undefined;
    let cancelled = false;
    setCamError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Camera not available in this browser. Use Choose Photo.");
      return undefined;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setCamError("Camera permission denied or no camera. Use Choose Photo."));
    return () => { cancelled = true; stop(); };
  }, [open, shot]);

  useEffect(() => {
    if (!open) {
      stop();
      setShot((s) => { if (s) URL.revokeObjectURL(s.url); return null; });
    }
  }, [open]);

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    c.toBlob((blob) => { if (blob) { stop(); setShot({ blob, url: URL.createObjectURL(blob) }); } }, "image/jpeg", 0.85);
  };

  const pickFile = (f) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) return toast.error("Please choose a photo");
    stop();
    setShot({ blob: f, url: URL.createObjectURL(f) });
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm"
      PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b" } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", bgcolor: "#0e7c86", py: 1.2 }}>
        <Box sx={{ flex: 1, fontWeight: "bold" }}>{title}</Box>
        <IconButton size="small" onClick={onClose} disabled={busy} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ p: 2, mt: 1.5 }}>
        <Box sx={{ bgcolor: "#000", borderRadius: 2, overflow: "hidden", aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {shot ? (
            <img src={shot.url} alt="captured" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          ) : camError ? (
            <Typography sx={{ color: "#fff", p: 2, textAlign: "center" }}>{camError}</Typography>
          ) : (
            <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
          )}
        </Box>
        <Typography sx={{ mt: 1, fontSize: 12, color: "#8faac8", textAlign: "center" }}>The time is saved when you click SAVE.</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2, gap: 1, flexWrap: "wrap" }}>
        <Button component="label" variant="outlined" disabled={busy}>
          Choose Photo
          <input hidden type="file" accept="image/*" capture="user" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
        </Button>
        <Box sx={{ flex: 1 }} />
        {shot ? (
          <>
            <Button onClick={() => setShot((s) => { if (s) URL.revokeObjectURL(s.url); return null; })} disabled={busy} sx={{ color: "#8faac8" }}>Retake</Button>
            <Button variant="contained" color="success" disabled={busy} onClick={() => onConfirm(shot.blob)}>{busy ? "Saving..." : "Save"}</Button>
          </>
        ) : (
          <Button variant="contained" startIcon={<PhotoCameraIcon />} onClick={capture} disabled={!!camError}>Capture</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function StaffAttendance() {
  const isAdmin = ["admin", "superadmin"].includes(role());
  const [data, setData] = useState({ employees: [], date: null });
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [camera, setCamera] = useState(null);
  const [busy, setBusy] = useState(false);
  const [viewPhoto, setViewPhoto] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const [clock, setClock] = useState(dayjs());
  const offsetRef = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("api/attendance/today");
      setData(res?.data || { employees: [] });
      if (res?.data?.server_time) offsetRef.current = dayjs(res.data.server_time).diff(dayjs());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => setClock(dayjs().add(offsetRef.current, "ms")), 1000);
    return () => clearInterval(t);
  }, []);

  const employees = data.employees || [];
  const sel = employees.find((e) => e.id === selectedId) || null;
  const action = useMemo(() => {
    if (!sel) return null;
    if (sel.open) {
      if (sel.open.out_opens_at && clock.isBefore(dayjs(sel.open.out_opens_at))) {
        return sel.early_out_permit ? "out_early" : "out_closed"; // before the shift's out time: only with admin's access
      }
      return "out";
    }
    if (sel.today?.in_at && sel.today?.out_at) return "done";
    if (!sel.today_shift) return "noshift";
    if (sel.today?.in_at) return "done";
    if (sel.in_closes_at && clock.isAfter(dayjs(sel.in_closes_at))) {
      return sel.late_permit ? "in_late" : "closed"; // past the late time: only with admin's access
    }
    return "in";
  }, [sel, clock]);

  // kind: "in" = late IN, "out" = OUT before the shift's out time
  const setLateAccess = async (allow, kind = "in") => {
    if (!sel) return;
    setBusy(true);
    try {
      const res = await api.post("api/attendance/allow-late", { employee_id: sel.id, allow: allow ? 1 : 0, kind }, true);
      if (!res) return;
      toast.success(res?.data?.message || "Saved");
      await load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    } finally {
      setBusy(false);
    }
  };

  const save = async (blob) => {
    if (!sel || !camera) return;
    const fd = new FormData();
    fd.append("employee_id", sel.id);
    fd.append("type", camera);
    fd.append("photo", blob, `${camera}.jpg`);
    setBusy(true);
    try {
      const res = await api.post("api/attendance/punch", fd, true);
      if (!res) return;
      toast.success(res?.data?.message || "Saved");
      setCamera(null);
      await load();
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const list = useMemo(() => {
    const out = [];
    employees.forEach((e) => {
      [e.today, e.open].filter(Boolean).filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i).forEach((r) => out.push({ e, r }));
    });
    // SHIFT B (night) rows on top, then the rest; inside each, latest IN / OUT first
    const isB = (x) => (String(x.r.shift_name || "").toUpperCase() === "B" ? 0 : 1);
    return out.sort((a, b) => isB(a) - isB(b)
      || String(b.r.out_at || b.r.in_at).localeCompare(String(a.r.out_at || a.r.in_at)));
  }, [employees]);

  const Thumb = ({ path, label }) => (path ? (
    <Box component="img" src={getImageUrl(path)} alt="" onClick={() => setViewPhoto({ path, label })}
      sx={{ width: 46, height: 46, objectFit: "cover", borderRadius: "4px", cursor: "pointer", border: "1px solid #3a4a6b" }} />
  ) : <Box component="span" sx={{ color: "#5f7391" }}>-</Box>);

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
        <Typography variant="h6" sx={{ fontWeight: "bold", flex: 1 }}>STAFF ATTENDANCE</Typography>
        <Box sx={{ px: 2, py: 0.8, textAlign: "center", border: "1px solid #3a4a6b", borderRadius: "6px", bgcolor: "#0b1426" }}>
          <Typography sx={{ fontSize: 22, fontWeight: "bold", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>{clock.format("hh:mm:ss A")}</Typography>
          <Typography sx={{ fontSize: 12, color: "#8faac8" }}>{clock.format("dddd, DD-MM-YYYY")}</Typography>
        </Box>
        <IconButton onClick={load} title="Refresh" disabled={loading} sx={{ color: "#fff" }}><RefreshIcon /></IconButton>
      </Box>

      <Paper sx={{ p: 2, mb: 2, bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Autocomplete
          options={employees}
          value={sel}
          loading={loading}
          onChange={(_, v) => setSelectedId(v ? v.id : null)}
          getOptionLabel={(o) => o.employee_name || ""}
          isOptionEqualToValue={(o, v) => o.id === v.id}
          renderOption={(props, o) => (
            <Box component="li" {...props} key={o.id} sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
              <Avatar src={o.person_photo ? getImageUrl(o.person_photo) : undefined} sx={{ width: 32, height: 32 }}>{o.employee_name?.[0]}</Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: "bold", fontSize: 14 }}>{o.employee_name}</Typography>
                <Typography sx={{ fontSize: 12, color: o.today_shift || o.open ? "text.secondary" : "error.main" }}>
                  {o.designation} · {o.today_shift ? shiftText(o.today_shift) : (o.open ? "OUT pending" : "No shift today")}
                </Typography>
              </Box>
            </Box>
          )}
          renderInput={(p) => (
            <TextField {...p} label="Select Employee" placeholder="Type name"
              sx={{ "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" }, "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
                "& .MuiInputLabel-root": { color: "#8faac8" }, "& .MuiSvgIcon-root": { color: "#8faac8" } }} />
          )}
        />

        {sel && (
          <Box sx={{ mt: 2, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
            <Avatar src={sel.person_photo ? getImageUrl(sel.person_photo) : undefined} sx={{ width: 64, height: 64 }}>{sel.employee_name?.[0]}</Avatar>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Typography sx={{ fontWeight: "bold", fontSize: 18 }}>{sel.employee_name}</Typography>
              <Typography sx={{ color: "#00d7d7", fontSize: 13 }}>{sel.designation}</Typography>
              <Box sx={{ mt: 0.8, display: "flex", gap: 1, flexWrap: "wrap" }}>
                {sel.today_shift ? <Pill bg="#1565c0" fg="#fff">{shiftText(sel.today_shift)}</Pill> : <Pill outline fg="#ff6b6b">No shift today</Pill>}
                {sel.today_shift?.late_after && <Pill outline fg="#8faac8">Late after {t12(sel.today_shift.late_after)}</Pill>}
                {sel.open && <Pill bg="#e65100" fg="#fff">IN {at12(sel.open.in_at)} · SHIFT {sel.open.shift_name}</Pill>}
                {sel.today?.out_at && <Pill bg="#1b5e20" fg="#b9f6ca">IN {at12(sel.today.in_at)} · OUT {at12(sel.today.out_at)}</Pill>}
              </Box>
            </Box>
            {action === "in" && (
              <Button size="large" variant="contained" color="success" startIcon={<LoginIcon />} onClick={() => setCamera("in")}
                sx={{ px: 4, py: 1.5, fontWeight: "bold", fontSize: 16 }}>IN Photo</Button>
            )}
            {action === "out" && (
              <Button size="large" variant="contained" color="error" startIcon={<LogoutIcon />} onClick={() => setCamera("out")}
                sx={{ px: 4, py: 1.5, fontWeight: "bold", fontSize: 16 }}>OUT Photo</Button>
            )}
            {action === "out_closed" && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Box sx={{ maxWidth: 300, p: 1.2, borderRadius: "6px", border: "1px solid #ff6b6b", bgcolor: "#2a1215" }}>
                  <Typography sx={{ color: "#ff6b6b", fontWeight: "bold", fontSize: 14 }}>OUT NOT YET</Typography>
                  <Typography sx={{ color: "#ffcdd2", fontSize: 12 }}>
                    Shift out time is {dayjs(sel.open.out_opens_at).format("hh:mm A")}. {isAdmin ? "Give access to let reception take an early OUT photo." : "For early OUT ask admin to give access."}
                  </Typography>
                </Box>
                {isAdmin && (
                  <Button size="large" variant="contained" color="warning" disabled={busy} onClick={() => setLateAccess(true, "out")}
                    sx={{ px: 3, py: 1.5, fontWeight: "bold" }}>Give Access</Button>
                )}
              </Box>
            )}
            {action === "out_early" && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Box sx={{ maxWidth: 300 }}>
                  <Pill bg="#e65100" fg="#fff">Early OUT allowed by {sel.early_out_permit.allowed_by || "admin"}</Pill>
                  {isAdmin && (
                    <Button size="small" disabled={busy} onClick={() => setLateAccess(false, "out")} sx={{ display: "block", mt: 0.5, color: "#ff6b6b" }}>
                      Remove access
                    </Button>
                  )}
                </Box>
                <Button size="large" variant="contained" color="error" startIcon={<LogoutIcon />} onClick={() => setCamera("out")}
                  sx={{ px: 4, py: 1.5, fontWeight: "bold", fontSize: 16 }}>OUT Photo</Button>
              </Box>
            )}
            {action === "done" && <Pill bg="#1b5e20" fg="#b9f6ca">Today's attendance done</Pill>}
            {action === "closed" && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Box sx={{ maxWidth: 300, p: 1.2, borderRadius: "6px", border: "1px solid #ff6b6b", bgcolor: "#2a1215" }}>
                  <Typography sx={{ color: "#ff6b6b", fontWeight: "bold", fontSize: 14 }}>IN CLOSED</Typography>
                  <Typography sx={{ color: "#ffcdd2", fontSize: 12 }}>
                    Late time {dayjs(sel.in_closes_at).format("hh:mm A")} is over. {isAdmin ? "Give access to let reception take the IN photo." : "Ask admin to give access."}
                  </Typography>
                </Box>
                {isAdmin && (
                  <Button size="large" variant="contained" color="warning" disabled={busy} onClick={() => setLateAccess(true)}
                    sx={{ px: 3, py: 1.5, fontWeight: "bold" }}>Give Access</Button>
                )}
              </Box>
            )}
            {action === "in_late" && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Box sx={{ maxWidth: 300 }}>
                  <Pill bg="#e65100" fg="#fff">Late IN allowed by {sel.late_permit.allowed_by || "admin"}</Pill>
                  {isAdmin && (
                    <Button size="small" disabled={busy} onClick={() => setLateAccess(false)} sx={{ display: "block", mt: 0.5, color: "#ff6b6b" }}>
                      Remove access
                    </Button>
                  )}
                </Box>
                <Button size="large" variant="contained" color="success" startIcon={<LoginIcon />} onClick={() => setCamera("in")}
                  sx={{ px: 4, py: 1.5, fontWeight: "bold", fontSize: 16 }}>IN Photo</Button>
              </Box>
            )}
            {action === "noshift" && (
              <Typography sx={{ color: "#ff6b6b", fontWeight: "bold", fontSize: 13, maxWidth: 260 }}>
                No shift for today. Set the roster in Employee Details.
              </Typography>
            )}
          </Box>
        )}
      </Paper>

      <Typography sx={{ fontWeight: "bold", mb: 1 }}>TODAY'S ATTENDANCE ({list.length})</Typography>
      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {["Employee", "Shift", "IN Photo", "IN Time", "OUT Photo", "OUT Time", ...(isAdmin ? ["Action"] : [])].map((h) => (
                <TableCell key={h} sx={head}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {list.length ? list.map(({ e, r }) => (
              <TableRow key={r.id} hover>
                <TableCell sx={cell}>
                  <Typography sx={{ fontWeight: "bold", fontSize: 14 }}>{e.employee_name}</Typography>
                  <Typography sx={{ fontSize: 12, color: "#00d7d7" }}>{e.designation}</Typography>
                </TableCell>
                <TableCell sx={cell}>
                  SHIFT {r.shift_name}
                  <Typography sx={{ fontSize: 12, color: "#8faac8" }}>{t12(r.shift_in)} - {t12(r.shift_out)}</Typography>
                </TableCell>
                <TableCell sx={cell}><Thumb path={r.in_photo} label={`${e.employee_name} IN ${at12(r.in_at)}`} /></TableCell>
                <TableCell sx={cell}>
                  <Typography sx={{ fontWeight: "bold", fontSize: 14 }}>{at12(r.in_at)}</Typography>
                  {r.attendance_date !== data.date && <Typography sx={{ fontSize: 11, color: "#8faac8" }}>{dayjs(r.attendance_date).format("DD-MM-YYYY")}</Typography>}
                  {r.late_minutes > 0 && <Typography sx={{ fontSize: 12, color: "#ff6b6b", fontWeight: "bold" }}>Late {r.late_minutes} min</Typography>}
                </TableCell>
                <TableCell sx={cell}><Thumb path={r.out_photo} label={`${e.employee_name} OUT ${at12(r.out_at)}`} /></TableCell>
                <TableCell sx={cell}>
                  {r.out_at ? (
                    <>
                      <Typography sx={{ fontWeight: "bold", fontSize: 14 }}>{at12(r.out_at)}</Typography>
                      {r.early_minutes > 0 && <Typography sx={{ fontSize: 12, color: "#ffb74d", fontWeight: "bold" }}>Early {r.early_minutes} min</Typography>}
                    </>
                  ) : <Pill bg="#e65100" fg="#fff">Pending</Pill>}
                </TableCell>
                {isAdmin && (
                  <TableCell sx={cell}>
                    <Button size="small" sx={{ color: "#4B90FC" }}
                      onClick={() => setEditRow({ ...r, date: r.attendance_date, employee_id: e.id, employee_name: e.employee_name })}>Edit</Button>
                    {r.edited_by && <Typography sx={{ fontSize: 11, color: "#ffb74d" }}>Edited</Typography>}
                  </TableCell>
                )}
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={isAdmin ? 7 : 6} align="center" sx={{ ...cell, py: 3, color: "#8faac8" }}>
                {loading ? <CircularProgress size={22} /> : "No attendance yet today"}
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <CameraDialog open={!!camera} busy={busy} onClose={() => setCamera(null)} onConfirm={save}
        title={sel ? `${camera === "in" ? "IN" : "OUT"} Photo - ${sel.employee_name}` : ""} />

      <AttendanceEditDialog row={editRow} onClose={() => setEditRow(null)} onSaved={() => { setEditRow(null); load(); }} />

      <Dialog open={!!viewPhoto} onClose={() => setViewPhoto(null)} maxWidth="md"
        PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ display: "flex", alignItems: "center", py: 1 }}>
          <Box sx={{ flex: 1, fontSize: 15, fontWeight: "bold" }}>{viewPhoto?.label}</Box>
          <IconButton size="small" onClick={() => setViewPhoto(null)} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent>
          {viewPhoto && <img src={getImageUrl(viewPhoto.path)} alt="" style={{ maxWidth: "100%", maxHeight: "75vh", display: "block", margin: "0 auto" }} />}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
