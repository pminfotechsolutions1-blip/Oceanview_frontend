import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Typography, Button, TextField, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  CircularProgress,
} from "@mui/material";
import dayjs from "dayjs";
import API from "../../API/API";

const api = new API();

// In / Out Time report (admin): one employee, one month. For every day with an IN:
//   In  + minutes from the shift IN time   (9:20 AM for a 9:00 shift → 20; early → minus)
//   Out + minutes from the shift OUT time  (6:05 PM for a 6:00 shift → 5; left early → minus)

const t12 = (dt) => (dt ? dayjs(dt).format("hh:mm A") : "-");
const shift12 = (hhmm) => (hhmm ? dayjs(`2000-01-01 ${hhmm}`).format("hh:mm A") : "");

/** minutes between the punch and the shift time on that date (night shift OUT is next day) */
function durations(r) {
  const at = (hhmm) => dayjs(`${r.date} ${String(hhmm).slice(0, 5)}`);
  const inMin = r.in_at && r.shift_in ? dayjs(r.in_at).diff(at(r.shift_in), "minute") : null;
  let outMin = null;
  if (r.out_at && r.shift_out) {
    let end = at(r.shift_out);
    if (r.shift_in && String(r.shift_out).slice(0, 5) <= String(r.shift_in).slice(0, 5)) end = end.add(1, "day");
    outMin = dayjs(r.out_at).diff(end, "minute");
  }
  return { inMin, outMin };
}

const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap", bgcolor: "#1a253a", borderColor: "#2a3a5a", textAlign: "center" };
const cell = { color: "#e0e6f0", whiteSpace: "nowrap", borderColor: "#2a3a5a", textAlign: "center", py: 1 };
const infoLabel = { color: "#8faac8", fontSize: "11px", fontWeight: "bold" };
const infoValue = { color: "#fff", fontSize: "15px", fontWeight: "bold" };
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
  "& .MuiInputLabel-root": { color: "#8faac8" },
  "& input": { colorScheme: "dark" },
};

export default function InOutTimeReport() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [employeeId, setEmployeeId] = useState("");
  const [employees, setEmployees] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("api/employees").then((r) => {
      const list = (r?.data || []).filter((e) => e.is_active);
      setEmployees(list);
      if (list.length) setEmployeeId((id) => id || list[0].id);
    }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!employeeId || !month) { setRows([]); return; }
    setLoading(true);
    try {
      const from = dayjs(`${month}-01`).format("YYYY-MM-DD");
      const end = dayjs(`${month}-01`).endOf("month");
      const to = (end.isAfter(dayjs()) ? dayjs() : end).format("YYYY-MM-DD");
      const res = await api.get(`api/attendance/report?from=${from}&to=${to}&employee_id=${employeeId}`);
      setRows((res?.data?.rows || []).filter((r) => r.in_at).sort((a, b) => a.date.localeCompare(b.date)));
    } catch (e) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [employeeId, month]);

  useEffect(() => { load(); }, [load]);

  const emp = employees.find((e) => String(e.id) === String(employeeId));
  const name = emp?.employee_name || rows[0]?.employee_name || "";
  const designation = rows[0]?.designation || emp?.designation || "";
  const monthLabel = dayjs(`${month}-01`).format("MMM YYYY");

  const lines = useMemo(() => rows.map((r) => ({ ...r, ...durations(r) })), [rows]);
  const lateDays = lines.filter((l) => l.inMin > 0).length;
  const earlyOutDays = lines.filter((l) => l.outMin < 0).length;


  // Excel (.xls from an HTML table: opens in Excel with the same layout)
  const downloadExcel = () => {
    const th = 'style="font-weight:bold;border:1px solid #000;text-align:center"';
    const td = 'style="border:1px solid #000;text-align:center"';
    const body = lines.map((l) => `<tr><td ${td}>${dayjs(l.date).format("DD-MM-YYYY")}</td><td ${td}>${t12(l.in_at)}</td>`
      + `<td ${td}>${l.inMin ?? ""}</td><td ${td}>${l.out_at ? t12(l.out_at) : ""}</td><td ${td}>${l.outMin ?? ""}</td></tr>`).join("");
    const html = `<html><head><meta charset="utf-8"></head><body><table>`
      + `<tr><th ${th}>Employee Name</th><th ${th}>Designation</th><th ${th}>Month Year</th><th ${th}></th><th ${th}></th></tr>`
      + `<tr><th ${th}>${name}</th><th ${th}>${designation}</th><th ${th}>${monthLabel}</th><th ${th}></th><th ${th}></th></tr>`
      + `<tr><th ${th}>Date</th><th ${th}>In</th><th ${th}>Time Duration</th><th ${th}>Out</th><th ${th}>Time Duration</th></tr>`
      + body + `</table></body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `InOut_${String(name).replace(/\s+/g, "_")}_${month}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>IN / OUT TIME REPORT</Typography>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
        <TextField size="small" select label="Employee" sx={{ ...inputSx, minWidth: 220 }} value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}>
          {employees.map((e) => <MenuItem key={e.id} value={e.id}>{e.employee_name}</MenuItem>)}
        </TextField>
        <TextField size="small" type="month" label="Month" InputLabelProps={{ shrink: true }} sx={{ ...inputSx, minWidth: 200 }} value={month}
          inputProps={{ max: dayjs().format("YYYY-MM") }} onChange={(e) => setMonth(e.target.value)} />
        <Button variant="outlined" onClick={() => setMonth(dayjs().format("YYYY-MM"))}
          sx={month === dayjs().format("YYYY-MM") ? { bgcolor: "#1976d2", color: "#fff", fontWeight: "bold", borderColor: "#1976d2", "&:hover": { bgcolor: "#1565c0" } } : {}}>This Month</Button>
        <Button variant="contained" color="success" disabled={!lines.length} onClick={downloadExcel}>Excel</Button>
        {loading && <CircularProgress size={22} />}
      </Box>

      <Box sx={{ maxWidth: 760 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", border: "1px solid #3a4a6b", borderBottom: "none",
        bgcolor: "#0e1729", "& > div": { px: 2, py: 1.2, borderRight: "1px solid #2a3a5a" }, "& > div:last-of-type": { borderRight: "none" } }}>
        <Box><Typography sx={infoLabel}>EMPLOYEE NAME</Typography><Typography sx={infoValue}>{name || "-"}</Typography></Box>
        <Box><Typography sx={infoLabel}>DESIGNATION</Typography><Typography sx={infoValue}>{designation || "-"}</Typography></Box>
        <Box><Typography sx={infoLabel}>MONTH YEAR</Typography><Typography sx={infoValue}>{monthLabel}</Typography></Box>
        <Box>
          <Typography sx={infoLabel}>DAYS</Typography>
          <Typography sx={{ ...infoValue, fontSize: "13px", lineHeight: "22px" }}>
            {lines.length} Present{lateDays > 0 ? ` · ${lateDays} Late` : ""}{earlyOutDays > 0 ? ` · ${earlyOutDays} Early Out` : ""}
          </Typography>
        </Box>
      </Box>
      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b", borderRadius: 0, boxShadow: "none" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {["Date", "In", "Time Duration", "Out", "Time Duration"].map((h, i) => <TableCell key={i} sx={head}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.length ? lines.map((l) => (
              <TableRow key={l.date} hover>
                <TableCell sx={cell}>{dayjs(l.date).format("DD-MM-YYYY")}</TableCell>
                <TableCell sx={cell} title={l.shift_in ? `Shift ${l.shift_name || ""} in ${shift12(l.shift_in)}` : ""}>{t12(l.in_at)}</TableCell>
                <TableCell sx={cell}>{l.inMin ?? "-"}</TableCell>
                <TableCell sx={cell} title={l.shift_out ? `Shift ${l.shift_name || ""} out ${shift12(l.shift_out)}` : ""}>
                  {l.out_at ? t12(l.out_at) : l.out_missing ? <span style={{ color: "#ff1744", fontWeight: "bold" }}>OUT MISSING</span> : "-"}
                </TableCell>
                <TableCell sx={cell}>{l.outMin ?? "-"}</TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} sx={{ ...cell, py: 3, color: "#8faac8" }}>
                {loading ? "Loading..." : "No IN / OUT in this month"}
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography sx={{ mt: 1, fontSize: "11px", color: "#5f7391" }}>
        Time Duration = minutes from the shift time (In: + late, − early · Out: + after, − before).
      </Typography>
      </Box>
    </Box>
  );
}
