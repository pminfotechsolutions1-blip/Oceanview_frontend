import { useCallback, useEffect, useState } from "react";
import {
  Box, Typography, Button, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  CircularProgress, Menu, MenuItem,
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

// Monthly attendance grid (admin). Codes from the server:
//   P present (red P = late) · H half day (shown 1/2) · W weekly off · L leave · "" = no data / future
// Click a day to change it (P / 1/2 / L / W) or put it back to automatic. Payment = salary minus salary/30 per L / A day (half for 1/2).

const LABEL = { P: "P", H: "1/2", L: "L", W: "W", A: "A" };
const money = (n) => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const half = (n) => (Number(n) % 1 ? `${Math.floor(n) || ""}${Math.floor(n) ? "-" : ""}1/2` : String(n));

const border = "#2a3a5a";
const head = { color: "#8faac8", fontWeight: "bold", whiteSpace: "nowrap", bgcolor: "#1a253a", borderColor: border, textAlign: "center", px: 1 };
const dayHead = { ...head, px: 0, minWidth: 30, width: 30 };
const cell = { color: "#e0e6f0", whiteSpace: "nowrap", borderColor: border, px: 1, py: 0.6 };
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#0b1426", color: "#fff" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" },
  "& .MuiInputLabel-root": { color: "#8faac8" },
  "& input": { colorScheme: "dark" },
};

function codeStyle(c) {
  switch (c.code) {
    case "P": return { color: c.late ? "#ff5252" : "#4B90FC" };
    case "W": return { color: "#2e7d32", bgcolor: "#ffd600" };
    case "L": return { color: "#d50000", bgcolor: "#ffd600" };
    case "H": return c.half_leave
      ? { color: "#ffffff", bgcolor: "#ff9800", fontSize: "11px" } // approved half day leave
      : { color: "#d50000", bgcolor: "#ffd600", fontSize: "11px" }; // worked less than half the shift
    case "A": return { color: c.off_used ? "#69f0ae" : "#ff6b6b" }; // green = covered by the weekly off count, no cut
    default: return { color: "#3a4a6b" };
  }
}

export default function MonthlyAttendance() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [data, setData] = useState({ days: 30, rows: [], keep_from: "" });
  const [loading, setLoading] = useState(false);
  const [menu, setMenu] = useState(null); // { anchor, row, cell }

  const load = useCallback(async () => {
    if (!month) return;
    setLoading(true);
    try {
      const res = await api.get(`api/attendance/monthly?month=${month}`);
      setData(res?.data || { days: 30, rows: [] });
    } catch (e) {
      setData({ days: 30, rows: [] });
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const today = dayjs().format("YYYY-MM-DD");
  const canEdit = (c) => c.date <= today && (!data.keep_from || c.date >= data.keep_from);

  const saveMark = async (code) => {
    const { row, cell: c } = menu;
    setMenu(null);
    try {
      const res = await api.post("api/attendance/day-mark", { employee_id: row.employee_id, date: c.date, code }, true);
      if (!res) return;
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Save failed");
    }
  };

  const days = Array.from({ length: data.days }, (_, i) => i + 1);
  const total = data.rows.reduce((s, r) => s + Number(r.payment || 0), 0);
  const monthLabel = dayjs(`${month}-01`).format("MMMM YYYY");

  const downloadExcel = () => {
    const b = "border:1px solid #000;text-align:center";
    const th = `style="font-weight:bold;${b}"`;
    const xl = { A: "color:#ff0000", P: "color:#1f5fbf", W: "color:#2e7d32;background:#ffff00", L: "color:#d50000;background:#ffff00", H: "color:#d50000;background:#ffff00" };
    const body = data.rows.map((r) => `<tr><td style="border:1px solid #000">${r.employee_name}</td><td style="border:1px solid #000">${r.designation || ""}</td>`
      + `<td style="${b}">${r.weekly_off}</td><td style="${b}">${half(r.present)}</td><td style="${b}">${half(r.leave)}</td>`
      + `<td style="border:1px solid #000;text-align:right">${money(r.salary)}</td>`
      + r.days.map((c) => `<td style="${b};font-weight:bold;${c.code === "P" && c.late ? "color:#ff0000" : (c.half_leave ? "color:#ffffff;background:#ff9800" : (xl[c.code] || ""))}">${LABEL[c.code] || ""}</td>`).join("")
      + `<td style="border:1px solid #000;text-align:right;color:#d50000">${money(r.payment)}</td></tr>`).join("");
    const html = `<html><head><meta charset="utf-8"></head><body><table>`
      + `<tr><th colspan="${days.length + 7}" style="font-weight:bold;font-size:14px">ATTENDANCE REPORT - ${monthLabel.toUpperCase()}</th></tr>`
      + `<tr><th ${th}>Employee Name</th><th ${th}>Designation</th><th ${th}>Weekly Off</th><th ${th}>Present</th><th ${th}>Leave</th><th ${th}>Salary</th>`
      + days.map((d) => `<th ${th}>${d}</th>`).join("") + `<th ${th}>Payment</th></tr>`
      + body
      + `<tr><td colspan="${days.length + 6}" style="${b};font-weight:bold;text-align:right">TOTAL</td><td style="border:1px solid #000;text-align:right;font-weight:bold">${money(total)}</td></tr>`
      + `</table></body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Attendance_${month}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Box sx={{ p: 2, color: "#fff" }}>
      <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>MONTHLY ATTENDANCE</Typography>

      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center", mb: 2 }}>
        <TextField size="small" type="month" label="Month" InputLabelProps={{ shrink: true }} sx={{ ...inputSx, minWidth: 200 }} value={month}
          inputProps={{ max: dayjs().format("YYYY-MM") }} onChange={(e) => setMonth(e.target.value)} />
        <Button variant="outlined" onClick={() => setMonth(dayjs().format("YYYY-MM"))}
          sx={month === dayjs().format("YYYY-MM") ? { bgcolor: "#1976d2", color: "#fff", fontWeight: "bold", borderColor: "#1976d2", "&:hover": { bgcolor: "#1565c0" } } : {}}>This Month</Button>
        <Button variant="contained" color="success" disabled={!data.rows.length} onClick={downloadExcel}>Excel</Button>
        {loading && <CircularProgress size={22} />}
        <Box sx={{ ml: "auto", display: "flex", gap: 1.5, fontSize: "12px", color: "#8faac8", alignItems: "center", flexWrap: "wrap" }}>
          {[["P", "Present", { code: "P" }], ["P", "Late", { code: "P", late: true }], ["1/2", "Half Day", { code: "H" }], ["1/2", "Half Day Leave", { code: "H", half_leave: true }], ["L", "Leave", { code: "L" }], ["W", "Weekly Off", { code: "W" }], ["A", "Absent", { code: "A" }],
            ["A", "Absent (weekly off, no cut)", { code: "A", off_used: true }], ["P!", "OUT Missing", { code: "P", out_missing: true }]]
            .map(([t, label, c]) => (
              <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Box sx={{ ...codeStyle(c), fontWeight: "bold", px: 0.6, borderRadius: "3px", fontSize: "12px" }}>{t}</Box>{label}
              </Box>
            ))}
        </Box>
      </Box>

      <TableContainer component={Paper} sx={{ bgcolor: "#0e1729", border: "1px solid #3a4a6b", borderRadius: 0, boxShadow: "none" }}>
        <Table size="small" sx={{ "& td, & th": { borderRight: `1px solid ${border}` } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...head, textAlign: "left", position: "sticky", left: 0, zIndex: 3 }}>Employee Name</TableCell>
              <TableCell sx={head}>Designation</TableCell>
              <TableCell sx={head}>Weekly Off</TableCell>
              <TableCell sx={head}>Present</TableCell>
              <TableCell sx={head}>Leave</TableCell>
              <TableCell sx={head}>Salary</TableCell>
              {days.map((d) => <TableCell key={d} sx={dayHead}>{d}</TableCell>)}
              <TableCell sx={head}>Payment</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.rows.length ? data.rows.map((r) => (
              <TableRow key={r.employee_id} hover>
                <TableCell sx={{ ...cell, fontWeight: "bold", position: "sticky", left: 0, bgcolor: "#0e1729", zIndex: 1 }}>
                  {r.employee_name}{!r.is_active && <Box component="span" sx={{ color: "#ff6b6b", fontSize: "10px", ml: 0.5 }}>(INACTIVE)</Box>}
                </TableCell>
                <TableCell sx={cell}>{r.designation || "-"}</TableCell>
                <TableCell sx={{ ...cell, textAlign: "center" }}>{r.weekly_off}</TableCell>
                <TableCell sx={{ ...cell, textAlign: "center" }}>{half(r.present)}</TableCell>
                <TableCell sx={{ ...cell, textAlign: "center" }}>
                  {half(r.leave)}
                  {r.half_leave > 0 && (
                    <div style={{ fontSize: "10px", color: "#ff9800", fontWeight: "normal" }}>{r.half_leave} × 1/2 leave</div>
                  )}
                </TableCell>
                <TableCell sx={{ ...cell, textAlign: "right" }}>{money(r.salary)}</TableCell>
                {r.days.map((c) => {
                  const edit = canEdit(c);
                  return (
                    <TableCell key={c.day} onClick={edit ? (e) => setMenu({ anchor: e.currentTarget, row: r, cell: c }) : undefined}
                      title={[c.date, c.half_leave && "Half day leave (approved)", c.in_at && `IN ${c.in_at}`, c.out_at && `OUT ${c.out_at}`, c.out_missing && "OUT MISSING", c.off_used && "counted as weekly off (no cut)", c.manual && `changed by ${c.marked_by || "admin"}`].filter(Boolean).join(" · ")}
                      sx={{ ...cell, px: 0, textAlign: "center", fontWeight: "bold", cursor: edit ? "pointer" : "default", ...codeStyle(c),
                        outline: c.manual ? "1px dashed #4B90FC" : "none", outlineOffset: "-3px",
                        "&:hover": edit ? { filter: "brightness(1.3)", boxShadow: "inset 0 0 0 1px #4B90FC" } : {} }}>
                      {LABEL[c.code] || ""}{c.out_missing && <Box component="span" sx={{ color: "#ff1744" }}>!</Box>}
                    </TableCell>
                  );
                })}
                <TableCell sx={{ ...cell, textAlign: "right", color: "#ff6b6b", fontWeight: "bold" }}>
                  {money(r.payment)}
                  {r.off_used > 0 && (
                    <div style={{ fontSize: "11px", fontWeight: "normal", color: "#69f0ae" }}>{r.off_used} absent = weekly off</div>
                  )}
                  {r.before_join > 0 && (
                    <div style={{ fontSize: "11px", fontWeight: "normal", color: "#ffb74d" }}>Joined {dayjs(r.join_date).format("DD-MM-YYYY")}</div>
                  )}
                  {Number(r.deduction) > 0 && (
                    <div style={{ fontSize: "11px", fontWeight: "normal", color: "#8faac8" }}>
                      -{money(r.deduction)} ({r.cut_days} {Number(r.cut_days) === 1 ? "day" : "days"})
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={days.length + 7} sx={{ ...cell, py: 3, textAlign: "center", color: "#8faac8" }}>
                {loading ? "Loading..." : "No employees"}
              </TableCell></TableRow>
            )}
            {data.rows.length > 0 && (
              <TableRow>
                <TableCell colSpan={days.length + 6} sx={{ ...cell, textAlign: "right", fontWeight: "bold", color: "#8faac8", bgcolor: "#1a253a" }}>TOTAL</TableCell>
                <TableCell sx={{ ...cell, textAlign: "right", fontWeight: "bold", color: "#fff", bgcolor: "#1a253a" }}>{money(total)}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography sx={{ mt: 1, fontSize: "11px", color: "#5f7391" }}>
        W / L = approved Leave / Week Off request · Day without IN and without approval = A · Half day (yellow 1/2) = worked less than half the shift · Orange 1/2 = approved half day leave ·
        Click a day to change it (dashed box = changed by admin) · Payment = salary − (salary ÷ 30) per L / A day, half for 1/2 (W and late = no cut) ·
        Absent days up to the Weekly Off count (less approved W) are not cut (green A) · Joined in this month = paid from the joining date · P! = OUT photo missing · Data of the last 60 days only.
      </Typography>

      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}
        PaperProps={{ sx: { bgcolor: "#111C31", color: "#fff", border: "1px solid #3a4a6b" } }}>
        {menu && <MenuItem disabled sx={{ fontSize: "12px", opacity: "1 !important", color: "#8faac8" }}>
          {menu.row.employee_name} · {dayjs(menu.cell.date).format("DD-MM-YYYY")}
        </MenuItem>}
        {["P", "H", "L", "W", "A"].map((k) => (
          <MenuItem key={k} selected={menu?.cell.code === k} onClick={() => saveMark(k)} sx={{ fontWeight: "bold" }}>
            {LABEL[k]} <Box component="span" sx={{ color: "#8faac8", fontWeight: "normal", ml: 1, fontSize: "12px" }}>
              {{ P: "Present", H: "Half Day", L: "Leave", W: "Weekly Off", A: "Absent" }[k]}
            </Box>
          </MenuItem>
        ))}
        {menu?.cell.manual && <MenuItem onClick={() => saveMark("")} sx={{ color: "#ffb74d", fontSize: "13px" }}>
          Auto ({LABEL[menu.cell.auto] || "-"})
        </MenuItem>}
      </Menu>
    </Box>
  );
}
