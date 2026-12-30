import { useEffect, useMemo, useState } from "react";
import { Box, Typography, Button, TextField, MenuItem, IconButton, CircularProgress, Checkbox, FormControlLabel } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Attendance: which shift an employee works.
//  EVERY MONTH: days 1 - 10 SHIFT A (repeats every month)
//  ONE DATE:    05-12-2026 SHIFT B (that day only, overrides the monthly pattern)
// Same rule as the backend (EmployeeShiftRoster::activeFor).

const COLORS = ["#ffd600", "#4B90FC", "#ff8a80", "#69f0ae", "#ce93d8", "#ffb74d"];
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const fmt = (d) => dayjs(d).format("DD-MM-YYYY");
const ord = (n) => {
  const s = (n >= 11 && n <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  return `${n}${s}`;
};

// roster row deciding a date: date override first, else the shortest monthly day range (newest on a tie)
const activeOn = (rows, date) => {
  const o = rows.filter((r) => r.type === "date" && r.from_date <= date && r.to_date >= date).sort((a, b) => b.id - a.id)[0];
  if (o) return o;
  const d = dayjs(date).date();
  return rows.filter((r) => r.type === "monthly" && r.from_day <= d && r.to_day >= d)
    .sort((a, b) => ((a.to_day - a.from_day) - (b.to_day - b.from_day)) || (b.id - a.id))[0] || null;
};
const emptyDraft = { type: "monthly", shift_timing_id: "", from_day: "", to_day: "", date: "" };

export default function ShiftRoster({ employeeId, shifts, inputSx, field }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [month, setMonth] = useState(dayjs().startOf("month"));

  const label = (r) => (r.type === "monthly"
    ? `Every month: ${ord(r.from_day)}${r.to_day !== r.from_day ? ` to ${ord(r.to_day)}` : ""}`
    : `${fmt(r.from_date)} only`);
  const colorOf = (id) => COLORS[Math.max(0, shifts.findIndex((s) => s.id === id)) % COLORS.length];

  useEffect(() => {
    if (!employeeId) return;
    setLoading(true);
    api.get(`api/employees/${employeeId}/shift-roster`)
      .then((r) => setRows(r?.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [employeeId]);

  const add = async () => {
    const { type, shift_timing_id, from_day, to_day, date } = draft;
    if (!shift_timing_id) return toast.error("Please select shift!");
    if (type === "monthly") {
      if (!from_day || !to_day) return toast.error("Please select from day and to day!");
      if (Number(to_day) < Number(from_day)) return toast.error("To day must be on or after from day!");
    } else if (!date) return toast.error("Please select the date!");
    setBusy(true);
    try {
      const payload = type === "monthly" ? { type, shift_timing_id, from_day, to_day } : { type, shift_timing_id, date };
      const res = await api.post(`api/employees/${employeeId}/shift-roster`, payload, true);
      if (!res) return;
      setRows(res.data || []);
      setDraft({ ...emptyDraft, type });
      if (type === "date") setMonth(dayjs(date).startOf("month"));
    } catch (e) {
      const d = e?.response?.data;
      const first = d?.errors ? Object.values(d.errors)[0] : null;
      toast.error((Array.isArray(first) ? first[0] : first) || d?.message || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (r) => {
    if (!await appConfirm(`Remove SHIFT ${r.shift_name} (${label(r)})?`)) return;
    try {
      const res = await api.delete(`api/employees/${employeeId}/shift-roster/${r.id}`);
      if (res) setRows(res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  // month calendar cells
  const cells = useMemo(() => {
    const start = month.startOf("month");
    const lead = start.day(); // 0 = Sunday
    const total = start.daysInMonth();
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: total }, (_, i) => {
        const date = start.add(i, "day").format("YYYY-MM-DD");
        return { date, day: i + 1, r: activeOn(rows, date) };
      }),
    ];
  }, [month, rows]);

  const today = dayjs().format("YYYY-MM-DD");
  const todayRow = activeOn(rows, today);

  if (!employeeId) {
    return (
      <Typography sx={{ gridColumn: "1 / -1", color: "#8faac8", fontSize: "13px", fontStyle: "italic" }}>
        Save the employee first, then open Edit to set the shift dates.
      </Typography>
    );
  }

  return (
    <Box sx={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.25fr 1fr" }, gap: 2 }}>
      {/* left: add + list */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0 }}>
        {/* EVERY MONTH (day range) / ONE DATE (override) */}
        <Box sx={{ display: "flex", border: "1px solid #3a4a6b", borderRadius: "6px", overflow: "hidden", alignSelf: "flex-start" }}>
          {[["monthly", "Every Month (days)"], ["date", "One Date (change)"]].map(([k, t]) => (
            <Box key={k} onClick={() => setDraft((d) => ({ ...d, type: k }))}
              sx={{ px: 2, py: 0.8, cursor: "pointer", fontSize: "13px", fontWeight: "bold", userSelect: "none",
                bgcolor: draft.type === k ? "#0e7c86" : "transparent", color: draft.type === k ? "#fff" : "#8faac8" }}>
              {t}
            </Box>
          ))}
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: draft.type === "monthly" ? "1fr 1fr 1fr 90px" : "1fr 2fr 90px" }, gap: 1.5, alignItems: "end" }}>
          {field("Shift *", (
            <TextField select size="small" fullWidth sx={inputSx} value={draft.shift_timing_id}
              onChange={(e) => setDraft((d) => ({ ...d, shift_timing_id: e.target.value }))}
              SelectProps={{ displayEmpty: true, renderValue: (v) => {
                const s = shifts.find((x) => x.id === v);
                return s ? `SHIFT ${s.shift_name}` : <span style={{ color: "#5f7391" }}>{shifts.length ? "Select" : "Add shifts above"}</span>;
              } }}>
              {shifts.map((s) => <MenuItem key={s.id} value={s.id}>SHIFT {s.shift_name}</MenuItem>)}
            </TextField>
          ))}
          {draft.type === "monthly" ? (
            <>
              {field("From Day *", (
                <TextField select size="small" fullWidth sx={inputSx} value={draft.from_day}
                  onChange={(e) => setDraft((d) => ({ ...d, from_day: e.target.value, to_day: d.to_day && Number(d.to_day) >= Number(e.target.value) ? d.to_day : e.target.value }))}
                  SelectProps={{ displayEmpty: true, MenuProps: { PaperProps: { sx: { maxHeight: 280 } } },
                    renderValue: (v) => (v ? ord(v) : <span style={{ color: "#5f7391" }}>Day</span>) }}>
                  {DAYS.map((n) => <MenuItem key={n} value={n}>{ord(n)}</MenuItem>)}
                </TextField>
              ))}
              {field("To Day *", (
                <TextField select size="small" fullWidth sx={inputSx} value={draft.to_day}
                  onChange={(e) => setDraft((d) => ({ ...d, to_day: e.target.value }))}
                  SelectProps={{ displayEmpty: true, MenuProps: { PaperProps: { sx: { maxHeight: 280 } } },
                    renderValue: (v) => (v ? (Number(v) === 31 ? "31st (month end)" : ord(v)) : <span style={{ color: "#5f7391" }}>Day</span>) }}>
                  {DAYS.filter((n) => !draft.from_day || n >= Number(draft.from_day)).map((n) => (
                    <MenuItem key={n} value={n}>{n === 31 ? "31st (month end)" : ord(n)}</MenuItem>
                  ))}
                </TextField>
              ))}
            </>
          ) : field("Date *", (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <TextField type="date" size="small" fullWidth sx={{ ...inputSx, "& input": { colorScheme: "dark" } }} value={draft.date}
                onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
              <FormControlLabel sx={{ m: 0, whiteSpace: "nowrap", "& .MuiFormControlLabel-label": { fontSize: "13px", fontWeight: "bold" } }}
                control={<Checkbox size="small" sx={{ color: "#8faac8", p: 0.5 }} checked={draft.date === today}
                  onChange={(e) => setDraft((d) => ({ ...d, date: e.target.checked ? today : "" }))} />}
                label="Today" />
            </Box>
          ))}
          <Button variant="contained" onClick={add} disabled={busy || !draft.shift_timing_id}
            sx={{ height: 40, fontWeight: "bold", bgcolor: "#2e7d32", "&:hover": { bgcolor: "#1b5e20" },
              "&.Mui-disabled": { bgcolor: "#1d2a40", color: "#5f7391", border: "1px dashed #3a4a6b" } }}>
            {busy ? "..." : "+ Add"}
          </Button>
        </Box>
        <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>
          {draft.type === "monthly"
            ? "Repeats every month. e.g. 1st to 10th SHIFT A, 11th to 31st SHIFT B."
            : "That one day only, on a different shift. It overrides the monthly days."}
        </Typography>

        {loading ? <CircularProgress size={20} /> : rows.length ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.8, maxHeight: 230, overflowY: "auto", pr: 0.5 }}>
            {rows.map((r) => (
              <Box key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 1.2, py: 0.6, borderRadius: "6px",
                bgcolor: "#16223a", border: "1px solid #2a3a5a", borderLeft: `4px solid ${colorOf(r.shift_timing_id)}` }}>
                <Typography sx={{ fontWeight: "bold", color: colorOf(r.shift_timing_id), minWidth: 70, fontSize: "13px" }}>SHIFT {r.shift_name}</Typography>
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: "13px" }}>{label(r)}</Typography>
                  {!shifts.some((s) => s.id === r.shift_timing_id) && (
                    <Typography sx={{ fontSize: "11px", color: "#ff6b6b", fontWeight: "bold" }}>
                      ⚠ No timings for SHIFT {r.shift_name}. Add it in Shift Timings above, or delete this.
                    </Typography>
                  )}
                </Box>
                <Typography sx={{ fontSize: "11px", fontWeight: "bold", px: 0.8, py: 0.2, borderRadius: "4px",
                  color: r.type === "date" ? "#000" : "#8faac8", bgcolor: r.type === "date" ? "#ffb74d" : "transparent",
                  border: r.type === "date" ? "none" : "1px solid #3a4a6b" }}>
                  {r.type === "date" ? "CHANGE" : "MONTHLY"}
                </Typography>
                <IconButton size="small" onClick={() => remove(r)} title="Remove" sx={{ color: "#ff6b6b" }}><DeleteOutlineIcon fontSize="small" /></IconButton>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography sx={{ color: "#8faac8", fontSize: "13px", fontStyle: "italic" }}>No shift dates set yet.</Typography>
        )}
      </Box>

      {/* right: month calendar */}
      <Box sx={{ border: "1px solid #2a3a5a", borderRadius: "6px", p: 1, bgcolor: "#0b1426" }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 0.5 }}>
          <IconButton size="small" onClick={() => setMonth((m) => m.subtract(1, "month"))} sx={{ color: "#fff" }}><ChevronLeftIcon /></IconButton>
          <Typography sx={{ flex: 1, textAlign: "center", fontWeight: "bold", fontSize: "14px" }}>{month.format("MMMM YYYY").toUpperCase()}</Typography>
          <IconButton size="small" onClick={() => setMonth((m) => m.add(1, "month"))} sx={{ color: "#fff" }}><ChevronRightIcon /></IconButton>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 0.4 }}>
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <Typography key={i} sx={{ textAlign: "center", fontSize: "11px", color: "#8faac8", fontWeight: "bold" }}>{d}</Typography>
          ))}
          {cells.map((c, i) => c ? (
            <Box key={c.date} title={c.r ? `SHIFT ${c.r.shift_name}` : "No shift"}
              sx={{ height: 34, borderRadius: "4px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                bgcolor: c.r ? `${colorOf(c.r.shift_timing_id)}22` : "transparent",
                border: c.date === today ? "1px solid #fff" : `1px solid ${c.r ? `${colorOf(c.r.shift_timing_id)}55` : "#1d2a40"}` }}>
              <Typography sx={{ fontSize: "10px", color: "#8faac8", lineHeight: 1 }}>{c.day}</Typography>
              <Typography sx={{ fontSize: "12px", fontWeight: "bold", lineHeight: 1.2, color: c.r ? colorOf(c.r.shift_timing_id) : "#3a4a6b" }}>
                {c.r ? c.r.shift_name : "-"}
              </Typography>
            </Box>
          ) : <Box key={`x${i}`} />)}
        </Box>
        <Typography sx={{ mt: 0.8, fontSize: "12px", textAlign: "center", color: "#8faac8" }}>
          Today: <b style={{ color: todayRow ? colorOf(todayRow.shift_timing_id) : "#fff" }}>{todayRow ? `SHIFT ${todayRow.shift_name}` : "not set"}</b>
        </Typography>
      </Box>
    </Box>
  );
}
