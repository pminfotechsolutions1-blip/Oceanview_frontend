import { useEffect, useMemo, useState } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem, IconButton, CircularProgress, Select
} from "@mui/material";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import CloseIcon from "@mui/icons-material/Close";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { getImageUrl } from "../../utils/getImageUrl";
import ShiftRoster from "./ShiftRoster";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Attendance step 2: employee details (type dropdown + in / out / late time entry, salary, weekly off, 4 documents as photo / PDF)

const DOCS = [
  { key: "person_photo", label: "Person Photo" },
  { key: "aadhar_proof", label: "Aadhar Proof" },
  { key: "bio_data", label: "Bio Data" },
  { key: "bank_details", label: "Bank Details" },
];

const ampm = (t) => {
  if (!t) return "";
  const d = dayjs(`2000-01-01 ${String(t).slice(0, 5)}`);
  return d.isValid() ? d.format("hh:mm A") : t;
};
const isPdf = (p) => /\.pdf$/i.test(String(p || ""));

// "HH:mm" (24h, saved) <-> hour / minute / AM-PM selects
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const hhmm = (t) => (t ? String(t).slice(0, 5) : "");
// AM / PM has no default (06:30 was saved as AM when PM was meant): until it is picked the value is
// kept as "06:30?" and cannot be saved
const needsAmPm = (v) => String(v || "").endsWith("?");
const splitTime = (v) => {
  if (!v) return { h: "", m: "", ap: "" };
  if (needsAmPm(v)) {
    const [h, m] = String(v).slice(0, -1).split(":");
    return { h, m, ap: "" };
  }
  const [H, M] = String(v).split(":").map(Number);
  return { h: String(H % 12 === 0 ? 12 : H % 12).padStart(2, "0"), m: String(M || 0).padStart(2, "0"), ap: H >= 12 ? "PM" : "AM" };
};
const joinTime = ({ h, m, ap }) => {
  if (!h) return "";
  if (!ap) return `${h}:${m || "00"}?`;
  let H = Number(h) % 12;
  if (ap === "PM") H += 12;
  return `${String(H).padStart(2, "0")}:${m || "00"}`;
};

// shift length in minutes; out on or before in = next day (night shift)
const shiftMinutes = (inT, outT) => {
  const mins = (v) => { const [H, M] = v.split(":").map(Number); return H * 60 + M; };
  const d = mins(outT) - mins(inT);
  return d > 0 ? d : d + 1440;
};
const LONG_SHIFT_MIN = 14 * 60; // longer than this asks for confirmation (usually a wrong AM / PM)

// one input-looking box: [ 08 : 00  AM ] (hour / minute / AM-PM are small selects inside it)
function TimeEntry({ value, onChange, clearable }) {
  const t = splitTime(value);
  const change = (key) => (e) => onChange(joinTime({ ...t, m: t.m || "00", [key]: e.target.value }));
  const menu = { PaperProps: { sx: { maxHeight: 260, bgcolor: "#0e1729" } } };
  const sel = (w) => ({
    width: w, fontSize: "15px", fontWeight: 600, color: "#fff",
    "& .MuiSelect-select": { p: "0 !important", textAlign: "center" },
    "&.Mui-disabled .MuiSelect-select": { WebkitTextFillColor: "#5f7391" },
  });
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.3, height: 40,
      border: "1px solid #3a4a6b", borderRadius: "4px", bgcolor: "#0b1426", "&:hover": { borderColor: "#4B90FC" } }}>
      <Select variant="standard" disableUnderline IconComponent={() => null} value={t.h} displayEmpty MenuProps={menu}
        onChange={(e) => (e.target.value === "" ? onChange("") : change("h")(e))} sx={sel(28)}
        renderValue={(v) => v || <span style={{ color: "#5f7391" }}>HH</span>}>
        {clearable && <MenuItem value="">-- (none)</MenuItem>}
        {HOURS.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
      </Select>
      <Typography sx={{ color: "#00d7d7", fontWeight: "bold" }}>:</Typography>
      <Select variant="standard" disableUnderline IconComponent={() => null} value={t.h ? t.m : ""} displayEmpty MenuProps={menu}
        onChange={change("m")} disabled={!t.h} sx={sel(28)}
        renderValue={(v) => v || <span style={{ color: "#5f7391" }}>MM</span>}>
        {MINUTES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
      </Select>
      <Select variant="standard" disableUnderline IconComponent={() => null} value={t.ap} displayEmpty onChange={change("ap")} disabled={!t.h}
        renderValue={(v) => v || <span style={{ color: t.h ? "#ffd600" : "#5f7391" }}>{t.h ? "AM/PM" : "--"}</span>}
        sx={{ ...sel(t.h && !t.ap ? 50 : 34), ml: 0.8, fontSize: "13px", color: t.ap === "PM" ? "#ff8a80" : "#69f0ae" }}>
        <MenuItem value="AM">AM</MenuItem>
        <MenuItem value="PM">PM</MenuItem>
      </Select>
    </Box>
  );
}

const emptyForm = {
  employee_name: "", phone_no: "", email: "", designation: "", employee_type_id: "",
  shift_times: [], // [{ id, in_time, out_time, late_after }] this employee's timings per shift
  weekly_off: "4", join_date: "", salary: "", remark: "", is_active: "1",
};

const LABEL = "#7BA8D5";
const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap" };
const cell = { color: "white", whiteSpace: "nowrap" };

// One document box: pick an image / PDF, shows the picked file or the saved one with view / remove
function DocBox({ label, saved, file, onPick, onRemove }) {
  const preview = useMemo(() => (file && !/pdf/i.test(file.type) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const hasSaved = !file && saved;
  const showPdf = file ? /pdf/i.test(file.type) : isPdf(saved);
  const imgSrc = file ? preview : (saved ? getImageUrl(saved) : null);

  return (
    <Box sx={{ border: "1px dashed #f5d000", bgcolor: "#1d2a40", borderRadius: "6px", p: 1, display: "flex", flexDirection: "column", gap: 0.6, minHeight: 140 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography sx={{ color: "#ffd600", fontWeight: "bold", fontSize: "13px" }}>{label}</Typography>
        {(file || saved) && (
          <IconButton size="small" onClick={onRemove} sx={{ color: "#ff6b6b", p: 0.3 }} title="Remove">
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 64 }}>
        {(file || saved) ? (
          showPdf ? (
            <Box component={hasSaved ? "a" : "div"} href={hasSaved ? getImageUrl(saved) : undefined} target="_blank" rel="noreferrer"
              sx={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#ff8a80", textDecoration: "none" }}>
              <PictureAsPdfIcon sx={{ fontSize: 40 }} />
              <Typography sx={{ fontSize: "11px", color: "#fff", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {file ? file.name : "View PDF"}
              </Typography>
            </Box>
          ) : (
            <Box component="a" href={hasSaved ? imgSrc : undefined} target="_blank" rel="noreferrer">
              <img src={imgSrc} alt={label} style={{ maxWidth: "100%", maxHeight: 64, objectFit: "contain", borderRadius: 4 }} />
            </Box>
          )
        ) : (
          <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>No file</Typography>
        )}
      </Box>
      <Button component="label" size="small" variant="outlined" startIcon={<UploadFileIcon />}
        sx={{ borderColor: "#f5d000", color: "#ffd600", fontSize: "11px" }}>
        {file || saved ? "Change" : "Upload"}
        <input hidden type="file" accept="image/*,application/pdf"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
      </Button>
    </Box>
  );
}

export default function EmployeeDetails() {
  const [rows, setRows] = useState([]);
  const [types, setTypes] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [files, setFiles] = useState({});     // key -> File picked now
  const [removed, setRemoved] = useState({}); // key -> true when a saved file is removed
  const [saving, setSaving] = useState(false);

  const fetchRows = async () => {
    setLoading(true);
    try {
      const res = await api.get("api/employees");
      setRows(res?.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
    api.get("api/employee-types").then((r) => setTypes(r?.data || [])).catch(() => {});
    api.get("api/shift-timings").then((r) => setShifts(r?.data || [])).catch(() => {});
  }, []);

  // shifts of the chosen designation. One shift is picked at a time, its timings set and SAVE adds it to the list;
  // then the next shift (SHIFT B ...) the same way. form.shift_times = the saved list.
  const emptyDraft = { id: "", in_time: "", out_time: "", late_after: "" };
  const [draft, setDraft] = useState(emptyDraft);
  const shiftName = (id) => shifts.find((s) => s.id === Number(id))?.shift_name || "?";
  const typeShifts = shifts.filter((s) => String(s.employee_type_id) === String(form.employee_type_id));
  const pickShift = (id) => {
    const saved = form.shift_times.find((t) => t.id === Number(id));
    setDraft(saved ? { ...saved } : { ...emptyDraft, id: Number(id) });
  };
  const draftOk = (d) => d.id && d.in_time && d.out_time;
  // AM / PM not picked -> stop; a shift over 14 hours -> ask
  const draftChecked = async (d) => {
    const missing = [["in_time", "In Time"], ["out_time", "Out Time"], ["late_after", "Late After"]]
      .filter(([k]) => needsAmPm(d[k])).map(([, label]) => label);
    if (missing.length) {
      toast.error(`Please select AM or PM for ${missing.join(", ")}!`);
      return false;
    }
    if (!draftOk(d)) return true;
    const min = shiftMinutes(d.in_time, d.out_time);
    if (min <= LONG_SHIFT_MIN) return true;
    const len = `${Math.floor(min / 60)} hours${min % 60 ? ` ${min % 60} min` : ""}`;
    return await appConfirm(`SHIFT ${shiftName(d.id)}: ${ampm(d.in_time)} to ${ampm(d.out_time)} = ${len}.\nPlease check AM / PM. Is this correct?`);
  };
  const upsert = (list, d) => [...list.filter((t) => t.id !== d.id), { ...d }]
    .sort((a, b) => shiftName(a.id).localeCompare(shiftName(b.id)));
  // For a saved employee (same designation) the shift list is saved straight away; otherwise it goes with SAVE / UPDATE.
  const [shiftSaving, setShiftSaving] = useState(false);
  const persistShifts = async (list) => {
    if (!editRow || String(form.employee_type_id) !== String(editRow.employee_type_id)) return true;
    setShiftSaving(true);
    try {
      const res = await api.post(`api/employees/${editRow.id}/shift-times`, { shift_times: list }, true);
      if (!res) return false;
      setEditRow(res.data);
      setRows((rs) => rs.map((r) => (r.id === res.data.id ? res.data : r)));
      return true;
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Shift save failed");
      return false;
    } finally {
      setShiftSaving(false);
    }
  };
  const saveDraft = async () => {
    if (!draft.id) return toast.error("Please select shift!");
    if (!draft.in_time || !draft.out_time) return toast.error("Please set in time and out time!");
    if (!(await draftChecked(draft))) return;
    const list = upsert(form.shift_times, draft);
    if (!(await persistShifts(list))) return;
    setForm((f) => ({ ...f, shift_times: list }));
    setDraft(emptyDraft);
  };
  const removeShift = async (id) => {
    const list = form.shift_times.filter((t) => t.id !== id);
    if (editRow && !list.length) return toast.error("An employee needs at least one shift.");
    if (!await appConfirm(`Remove SHIFT ${shiftName(id)}?`)) return;
    if (!(await persistShifts(list))) return;
    setForm((f) => ({ ...f, shift_times: list }));
    if (draft.id === id) setDraft(emptyDraft);
  };

  const openForm = (row = null) => {
    setEditRow(row);
    setForm(row ? {
      employee_name: row.employee_name || "", phone_no: row.phone_no || "", email: row.email || "",
      designation: row.designation || "", employee_type_id: row.employee_type_id || "",
      shift_times: (row.shifts || []).map((s) => ({
        id: Number(s.id), in_time: hhmm(s.in_time), out_time: hhmm(s.out_time), late_after: hhmm(s.late_after),
      })),
      weekly_off: String(row.weekly_off ?? 4), join_date: String(row.join_date || "").slice(0, 10), salary: row.salary ?? "", remark: row.remark || "",
      is_active: row.is_active ? "1" : "0",
    } : emptyForm);
    setFiles({});
    setRemoved({});
    setDraft(emptyDraft);
    setOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setOpen(false);
    setEditRow(null);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async () => {
    if (!form.employee_name.trim()) return toast.error("Please enter employee name!");
    if (!form.employee_type_id) return toast.error("Please select designation!");
    if (!(await draftChecked(draft))) return;
    // a filled-in shift that was not SAVEd yet is taken along
    const shiftTimes = draftOk(draft) ? upsert(form.shift_times, draft) : form.shift_times;
    if (!shiftTimes.length) return toast.error("Please add at least one shift with timings!");
    if (form.phone_no && !/^\d{10}$/.test(form.phone_no)) return toast.error("Phone number must be 10 digits!");

    const fd = new FormData();
    Object.entries({ ...form, shift_times: shiftTimes }).forEach(([k, v]) => {
      if (k === "shift_times") {
        v.forEach((t, i) => ["id", "in_time", "out_time", "late_after"].forEach((p) => fd.append(`shift_times[${i}][${p}]`, t[p] || "")));
      }
      else fd.append(k, v ?? "");
    });
    DOCS.forEach(({ key }) => {
      if (files[key]) fd.append(key, files[key]);
      else if (removed[key]) fd.append(`remove_${key}`, "1");
    });

    setSaving(true);
    try {
      const url = editRow ? `api/employees/${editRow.id}` : "api/employees";
      const res = await api.post(url, fd, true);
      if (!res) return;
      toast.success(editRow ? "Employee updated successfully" : "Employee added successfully");
      setOpen(false);
      setEditRow(null);
      fetchRows();
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row) => {
    if (!await appConfirm(`Delete employee ${row.employee_name}?`)) return;
    try {
      const res = await api.delete(`api/employees/${row.id}`);
      if (!res) return;
      toast.success("Employee deleted");
      fetchRows();
    } catch (e) {
      console.error(e);
    }
  };

  // label above the input (compact form)
  const field = (label, input, span = 1) => (
    <Box sx={{ gridColumn: { xs: "span 1", md: `span ${span}` }, minWidth: 0 }}>
      <Typography sx={{ color: LABEL, fontSize: "12px", fontWeight: "bold", mb: 0.5, textTransform: "uppercase", letterSpacing: 0.3 }}>
        {label}
      </Typography>
      {input}
    </Box>
  );
  const section = (title) => (
    <Typography sx={{ gridColumn: "1 / -1", color: "#00d7d7", fontSize: "13px", fontWeight: "bold", letterSpacing: 0.5,
      borderBottom: "1px solid #2a3a5a", pb: 0.5, mt: 1 }}>
      {title}
    </Typography>
  );
  const inputSx = {
    "& .MuiInputBase-root": { bgcolor: "#0b1426", borderRadius: "4px" },
    "& .MuiInputBase-input, & .MuiSelect-select": { fontSize: "14px !important", fontWeight: "500 !important", py: "9px" },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
    "& .MuiInputBase-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#4B90FC" },
  };

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: "bold", color: "#fff" }}>EMPLOYEE DETAILS</Typography>
        <Button variant="contained" onClick={() => openForm()} sx={{ fontWeight: "bold" }}>+ Add Employee</Button>
      </Box>

      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b", borderRadius: 0 }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              {["S.NO", "Photo", "Employee Name", "Phone No", "Designation", "Shift", "Today Shift", "Timings", "Weekly Off", "Salary", "Status", "Actions"]
                .map((h) => <TableCell key={h} sx={head}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={12} align="center" sx={{ py: 3 }}><CircularProgress size={24} /></TableCell></TableRow>
            ) : rows.length ? rows.map((r, i) => (
              <TableRow key={r.id} hover sx={{ opacity: r.is_active ? 1 : 0.55 }}>
                <TableCell sx={cell}>{i + 1}</TableCell>
                <TableCell sx={cell}>
                  {r.person_photo && !isPdf(r.person_photo)
                    ? <img src={getImageUrl(r.person_photo)} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: "50%" }} />
                    : "-"}
                </TableCell>
                <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.employee_name}</TableCell>
                <TableCell sx={cell}>{r.phone_no || "-"}</TableCell>
                <TableCell sx={{ ...cell, color: "#00d7d7" }}>{r.employee_type_name || "-"}</TableCell>
                <TableCell sx={{ ...cell, fontWeight: "bold" }}>{r.shift_name || "-"}</TableCell>
                <TableCell sx={{ ...cell, fontWeight: "bold", color: r.today_shift ? "#69f0ae" : "#8faac8" }}>
                  {r.today_shift ? `SHIFT ${r.today_shift.shift_name}` : "Not set"}
                </TableCell>
                <TableCell sx={cell}>
                  {(r.shifts || []).length ? r.shifts.map((s) => (
                    <Box key={s.id}>
                      <b>{s.shift_name}:</b> {ampm(s.in_time)} to {ampm(s.out_time)}
                      {s.late_after && <Box component="span" sx={{ color: "#ffb74d", ml: 1 }}>(late {ampm(s.late_after)})</Box>}
                    </Box>
                  )) : "-"}
                </TableCell>
                <TableCell sx={cell}>{r.weekly_off}</TableCell>
                <TableCell sx={cell}>{Number(r.salary || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</TableCell>
                <TableCell sx={cell}>
                  <Box component="span" sx={{ fontWeight: "bold", fontSize: "12px", px: 1, py: 0.3, borderRadius: "4px",
                    border: `1px solid ${r.is_active ? "#2e7d32" : "#c62828"}`, color: r.is_active ? "#69f0ae" : "#ff6b6b" }}>
                    {r.is_active ? "ACTIVE" : "INACTIVE"}
                  </Box>
                </TableCell>
                <TableCell sx={cell}>
                  <Button size="small" sx={{ color: "#4B90FC" }} onClick={() => openForm(r)}>Edit</Button>
                  <Button size="small" sx={{ color: "#ff4d4d" }} onClick={() => remove(r)}>Delete</Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={12} align="center" sx={{ py: 3, color: "#8faac8" }}>No Employees Found</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={closeForm} fullWidth maxWidth="lg"
        PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "8px" } }}>
        <DialogTitle sx={{ fontWeight: "bold", bgcolor: "#0e7c86", color: "#fff", py: 1.5, display: "flex", alignItems: "center" }}>
          <Box sx={{ flex: 1 }}>{editRow ? "Edit Employee" : "Add Employee"}</Box>
          <IconButton size="small" onClick={closeForm} sx={{ color: "#fff" }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: "12px !important", pb: 1 }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(4, 1fr)" }, columnGap: 2, rowGap: 1.5 }}>
            {section("PERSONAL DETAILS")}
            {field("Employee Name *", <TextField size="small" fullWidth autoFocus sx={inputSx} value={form.employee_name}
              onChange={(e) => setForm((f) => ({ ...f, employee_name: e.target.value.toUpperCase() }))} />, 2)}
            {field("Phone Number", <TextField size="small" fullWidth sx={inputSx} value={form.phone_no} inputProps={{ maxLength: 10 }}
              onChange={(e) => setForm((f) => ({ ...f, phone_no: e.target.value.replace(/\D/g, "") }))} />)}
            {field("E-Mail ID", <TextField size="small" fullWidth sx={inputSx} value={form.email} onChange={set("email")} />)}

            {section("JOB & SALARY")}
            {field("Designation *", (
              <TextField select size="small" fullWidth sx={inputSx} value={form.employee_type_id}
                onChange={(e) => { setForm((f) => ({ ...f, employee_type_id: e.target.value, shift_times: [] })); setDraft(emptyDraft); }}>
                {types.map((t) => <MenuItem key={t.id} value={t.id}>{t.type_name}</MenuItem>)}
              </TextField>
            ))}
            {field("Weekly Off (days / month)", (
              <TextField select size="small" fullWidth sx={inputSx} value={form.weekly_off} onChange={set("weekly_off")}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <MenuItem key={n} value={String(n)}>{n}</MenuItem>)}
              </TextField>
            ))}
            {field("Salary Amount (₹)", <TextField size="small" fullWidth type="number" sx={inputSx} value={form.salary}
              inputProps={{ min: 0, step: "0.01" }} onChange={set("salary")} />)}
            {field("Status", (
              <TextField select size="small" fullWidth value={form.is_active} onChange={set("is_active")}
                sx={{ ...inputSx, "& .MuiSelect-select": { fontWeight: "bold !important", color: form.is_active === "1" ? "#69f0ae" : "#ff6b6b" } }}>
                <MenuItem value="1">ACTIVE</MenuItem>
                <MenuItem value="0">INACTIVE</MenuItem>
              </TextField>
            ))}
            {field("Joining Date", <TextField size="small" fullWidth type="date" value={form.join_date} onChange={set("join_date")}
              sx={{ ...inputSx, "& input": { colorScheme: "dark" } }} title="In the joining month salary is paid from this date. Empty = whole month." />)}
            {field("Remark", <TextField size="small" fullWidth sx={inputSx} value={form.remark} onChange={set("remark")} />, 3)}

            {section("SHIFT TIMINGS")}
            {/* pick one shift, set its timings, ADD; then the next shift */}
            <Box sx={{ gridColumn: "1 / -1", display: "grid", alignItems: "end", columnGap: 2, rowGap: 1.5,
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr 1fr 150px" } }}>
              {field("Shift *", (
                <TextField select size="small" fullWidth sx={inputSx} value={draft.id}
                  onChange={(e) => pickShift(e.target.value)} disabled={!form.employee_type_id}
                  SelectProps={{ displayEmpty: true, renderValue: (v) => (v ? `SHIFT ${shiftName(v)}`
                    : <span style={{ color: "#5f7391" }}>{form.employee_type_id ? (typeShifts.length ? "Select shift" : "No shifts in master") : "Select designation first"}</span>) }}>
                  {typeShifts.map((s) => {
                    const done = form.shift_times.some((t) => t.id === s.id);
                    return (
                      <MenuItem key={s.id} value={s.id}>
                        SHIFT {s.shift_name}
                        {done && <Box component="span" sx={{ color: "#69f0ae", ml: 1, fontSize: "12px" }}>✓ added</Box>}
                      </MenuItem>
                    );
                  })}
                </TextField>
              ))}
              {field("In Time *", <TimeEntry value={draft.in_time} onChange={(v) => setDraft((d) => ({ ...d, in_time: v }))} />)}
              {field("Out Time *", <TimeEntry value={draft.out_time} onChange={(v) => setDraft((d) => ({ ...d, out_time: v }))} />)}
              {field("Late After", <TimeEntry clearable value={draft.late_after} onChange={(v) => setDraft((d) => ({ ...d, late_after: v }))} />)}
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button fullWidth variant="contained" onClick={saveDraft} disabled={!draft.id || shiftSaving}
                  sx={{ height: 40, fontWeight: "bold", bgcolor: "#2e7d32", "&:hover": { bgcolor: "#1b5e20" },
                    "&.Mui-disabled": { bgcolor: "#1d2a40", color: "#5f7391", border: "1px dashed #3a4a6b" } }}>
                  {form.shift_times.some((t) => t.id === draft.id) ? "Update" : "+ Add"}
                </Button>
                {draft.id !== "" && (
                  <IconButton onClick={() => setDraft(emptyDraft)} title="Clear" sx={{ color: "#8faac8", border: "1px solid #3a4a6b", borderRadius: "4px", width: 40, height: 40 }}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>
            </Box>

            {/* added shifts of this employee */}
            <Box sx={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              {form.shift_times.length ? form.shift_times.map((t) => (
                <Box key={t.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, pl: 1.5, pr: 0.5, py: 0.8, borderRadius: "6px",
                  bgcolor: "#16223a", border: `1px solid ${draft.id === t.id ? "#4B90FC" : "#2a3a5a"}` }}>
                  <Box sx={{ bgcolor: "#ffd600", color: "#000", fontWeight: "bold", fontSize: "12px", px: 1, py: 0.3, borderRadius: "4px" }}>
                    SHIFT {shiftName(t.id)}
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: "bold", fontSize: "14px", lineHeight: 1.3 }}>
                      {ampm(t.in_time)} → {ampm(t.out_time)}
                    </Typography>
                    <Typography sx={{ color: "#ffb74d", fontSize: "12px", lineHeight: 1.3 }}>
                      {t.late_after ? `Late after ${ampm(t.late_after)}` : "No late time"}
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex" }}>
                    <IconButton size="small" onClick={() => pickShift(t.id)} title="Edit" sx={{ color: "#4B90FC" }}><EditIcon fontSize="small" /></IconButton>
                    <IconButton size="small" onClick={() => removeShift(t.id)} title="Remove" sx={{ color: "#ff6b6b" }}><DeleteOutlineIcon fontSize="small" /></IconButton>
                  </Box>
                </Box>
              )) : (
                <Typography sx={{ color: "#8faac8", fontSize: "13px", fontStyle: "italic" }}>
                  No shifts added yet. Select a shift, set its timings and click + ADD.
                </Typography>
              )}
            </Box>

            {section("ACTIVE SHIFT BY DATE (ROSTER)")}
            {/* saved straight away (no need to click UPDATE); uses the shifts already saved for this employee */}
            <ShiftRoster employeeId={editRow?.id}
              shifts={form.shift_times.map((t) => ({ id: t.id, shift_name: shiftName(t.id) }))}
              inputSx={inputSx} field={field} />

            {section("DOCUMENTS (PHOTO / PDF)")}
            <Box sx={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5 }}>
              {DOCS.map(({ key, label }) => (
                <DocBox key={key} label={label}
                  saved={removed[key] ? null : editRow?.[key]}
                  file={files[key]}
                  onPick={(f) => {
                    if (f.size > 10 * 1024 * 1024) return toast.error("File must be under 10 MB");
                    setFiles((x) => ({ ...x, [key]: f }));
                  }}
                  onRemove={() => {
                    setFiles((x) => ({ ...x, [key]: null }));
                    if (editRow?.[key]) setRemoved((x) => ({ ...x, [key]: true }));
                  }}
                />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ borderTop: "1px solid #3a4a6b", px: 3, py: 1.5 }}>
          <Button onClick={closeForm} color="inherit" disabled={saving}>Cancel</Button>
          <Button onClick={save} variant="contained" disabled={saving}>
            {saving ? "Saving..." : (editRow ? "Update" : "Save")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
