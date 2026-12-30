import { useEffect, useMemo, useState } from "react";
import {
  Box, Typography, Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions, IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { getImageUrl } from "../../utils/getImageUrl";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Admin: change the IN / OUT time and photo of an attendance, add one for an absent day, or delete it.
// row: { id|null, employee_id, employee_name, date, shift_name, shift_in, shift_out, in_at, out_at, in_photo, out_photo, edit_note, edited_by, edited_at }

const toLocal = (dt) => (dt ? dayjs(dt).format("YYYY-MM-DDTHH:mm:ss") : "");
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
  "& .MuiInputLabel-root": { color: "#8faac8" },
  "& input": { colorScheme: "dark" },
};

function PhotoPick({ label, saved, file, onPick }) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : (saved ? getImageUrl(saved) : null)), [file, saved]);
  useEffect(() => () => { if (file && url) URL.revokeObjectURL(url); }, [file, url]);
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Box sx={{ width: 72, height: 72, borderRadius: "6px", border: "1px solid #3a4a6b", bgcolor: "#0b1426", overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {url ? <img src={url} alt={label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <Typography sx={{ color: "#5f7391", fontSize: "11px" }}>No photo</Typography>}
      </Box>
      <Button component="label" size="small" variant="outlined">
        {url ? "Change Photo" : "Add Photo"}
        <input hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
      </Button>
    </Box>
  );
}

export default function AttendanceEditDialog({ row, onClose, onSaved }) {
  const [inAt, setInAt] = useState("");
  const [outAt, setOutAt] = useState("");
  const [inPhoto, setInPhoto] = useState(null);
  const [outPhoto, setOutPhoto] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!row) return;
    setInAt(row.in_at ? toLocal(row.in_at) : (row.shift_in ? `${row.date}T${row.shift_in}:00` : `${row.date}T09:00:00`));
    setOutAt(toLocal(row.out_at));
    setInPhoto(null);
    setOutPhoto(null);
    setNote(row.edit_note || "");
  }, [row]);

  const save = async () => {
    if (!inAt) return toast.error("IN time is required");
    const fd = new FormData();
    if (row.id) fd.append("id", row.id);
    else { fd.append("employee_id", row.employee_id); fd.append("attendance_date", row.date); }
    fd.append("in_at", inAt.replace("T", " "));
    if (outAt) fd.append("out_at", outAt.replace("T", " "));
    else if (row.out_at) fd.append("remove_out", "1");
    if (inPhoto) fd.append("in_photo", inPhoto);
    if (outPhoto && outAt) fd.append("out_photo", outPhoto);
    if (note) fd.append("edit_note", note);
    setBusy(true);
    try {
      const res = await api.post("api/attendance/admin-save", fd, true);
      if (!res) return;
      toast.success("Attendance saved");
      onSaved?.();
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!await appConfirm(`Delete ${row.employee_name}'s attendance of ${dayjs(row.date).format("DD-MM-YYYY")}? Photos will be deleted.`)) return;
    setBusy(true);
    try {
      const res = await api.delete(`api/attendance/${row.id}`);
      if (!res) return;
      toast.success("Attendance deleted");
      onSaved?.();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!row} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm"
      PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "8px" } }}>
      {row && (
        <>
          <DialogTitle sx={{ display: "flex", alignItems: "center", bgcolor: "#0e7c86", py: 1.2 }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: "bold" }}>{row.id ? "Edit Attendance" : "Add Attendance"} - {row.employee_name}</Typography>
              <Typography sx={{ fontSize: "12px", opacity: 0.9 }}>
                {dayjs(row.date).format("DD-MM-YYYY dddd")}{row.shift_name ? ` · SHIFT ${row.shift_name}` : ""}
              </Typography>
            </Box>
            <IconButton size="small" onClick={onClose} disabled={busy} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
          </DialogTitle>
          <DialogContent sx={{ pt: "16px !important", display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ p: 1.5, border: "1px solid #2a3a5a", borderLeft: "4px solid #69f0ae", borderRadius: "6px", display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Typography sx={{ color: "#69f0ae", fontWeight: "bold", fontSize: "13px" }}>IN</Typography>
              <TextField size="small" type="datetime-local" label="IN Time *" InputLabelProps={{ shrink: true }} inputProps={{ step: 1 }}
                sx={inputSx} value={inAt} onChange={(e) => setInAt(e.target.value)} />
              <PhotoPick label="IN" saved={row.in_photo} file={inPhoto} onPick={setInPhoto} />
            </Box>
            <Box sx={{ p: 1.5, border: "1px solid #2a3a5a", borderLeft: "4px solid #ff6b6b", borderRadius: "6px", display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <Typography sx={{ color: "#ff6b6b", fontWeight: "bold", fontSize: "13px", flex: 1 }}>OUT</Typography>
                {outAt && <Button size="small" sx={{ color: "#8faac8" }} onClick={() => { setOutAt(""); setOutPhoto(null); }}>Clear OUT</Button>}
              </Box>
              <TextField size="small" type="datetime-local" label="OUT Time" InputLabelProps={{ shrink: true }} inputProps={{ step: 1 }}
                sx={inputSx} value={outAt} onChange={(e) => setOutAt(e.target.value)} helperText={outAt ? "" : "Empty = OUT not taken yet"}
                FormHelperTextProps={{ sx: { color: "#8faac8" } }} />
              {outAt && <PhotoPick label="OUT" saved={row.out_photo} file={outPhoto} onPick={setOutPhoto} />}
            </Box>
            <TextField size="small" label="Reason / Note" sx={inputSx} value={note} onChange={(e) => setNote(e.target.value)} />
            {row.edited_by && (
              <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>
                Last edited by {row.edited_by} on {dayjs(row.edited_at).format("DD-MM-YYYY hh:mm A")}
              </Typography>
            )}
          </DialogContent>
          <DialogActions sx={{ borderTop: "1px solid #3a4a6b", px: 3, py: 1.5 }}>
            {row.id && <Button color="error" onClick={remove} disabled={busy}>Delete</Button>}
            <Box sx={{ flex: 1 }} />
            <Button color="inherit" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button variant="contained" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
