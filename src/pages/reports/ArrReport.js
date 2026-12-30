import React, { useState, useEffect, useMemo } from "react";
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Button, CircularProgress, TextField, Select, MenuItem, Checkbox, ListItemText
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import API from "../../API/API";

const api = new API();

const darkInput = {
  bgcolor: "transparent", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", height: "32px",
  "& .MuiInputBase-root": { height: "32px", color: "#fff", fontSize: "12px" },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiSelect-icon": { color: "#fff" },
  "& input": { color: "#fff", fontSize: "12px", py: 0.5, px: 1, colorScheme: "dark" },
};
const th = { bgcolor: "#0b1120", color: "#00d7d7", fontSize: "11px", fontWeight: "bold", border: "1px solid #1c2b4d", textAlign: "center", whiteSpace: "nowrap", py: 0.8, px: 1.2 };
const td = { color: "#fff", fontSize: "11px", fontWeight: 500, border: "1px solid #1c2b4d", textAlign: "center", bgcolor: "#111c31 !important", whiteSpace: "nowrap", py: 0.5, px: 1.2 };
const btn = (bg, hover, color = "#fff") => ({ bgcolor: bg, color, fontSize: "11px", fontWeight: "bold", height: "32px", px: 2, "&:hover": { bgcolor: hover } });

const card = { bgcolor: "#111c31", border: "1px solid #1c2b4d", borderRadius: "6px", px: 2, py: 1.5 };
const PAX = [["single", "Single"], ["double", "Double"], ["triple", "Triple"]];
const DEFAULT_COMPANIES = ["TREEBO", "TREEBO-WALKIN"];

const GROUPS = { ONLINE: "Online", WALKIN: "Walk In", HOURLY: "Hourly / Day Use" };
const money = (v) => Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ddmmyyyy = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");

// rooms, nights, single/double/triple and ARR (tariff without tax / room nights) for a set of stays
const summarize = (list) => {
  const s = { rooms: list.length, nights: 0, total: 0, single: 0, double: 0, triple: 0 };
  const pt = { single: { n: 0, t: 0 }, double: { n: 0, t: 0 }, triple: { n: 0, t: 0 } };
  list.forEach((r) => {
    const n = Number(r.days || 0), t = Number(r.total || 0);
    s.nights += n;
    s.total += t;
    const p = Number(r.pax || 0);
    const k = p >= 3 ? "triple" : p === 2 ? "double" : "single";
    s[k] += 1;
    pt[k].n += n;
    pt[k].t += t;
  });
  s.arr = s.nights > 0 ? s.total / s.nights : 0;
  // ARR of only the single / double / triple stays
  ["single", "double", "triple"].forEach((k) => { s[`${k}Arr`] = pt[k].n > 0 ? pt[k].t / pt[k].n : 0; });
  return s;
};

export default function ArrReport() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [allRows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  // companies counted in the report; TREEBO + TREEBO-WALKIN by default, others can be ticked
  const [selCompanies, setSelCompanies] = useState(DEFAULT_COMPANIES);
  const companyOptions = useMemo(
    () => [...new Set([...DEFAULT_COMPANIES, ...allRows.map((r) => r.company_name)])].sort(),
    [allRows]
  );
  const rows = useMemo(() => allRows.filter((r) => selCompanies.includes(r.company_name)), [allRows, selCompanies]);

  const fetchData = async (useDates = false) => {
    setLoading(true);
    try {
      const url = useDates && fromDate && toDate
        ? `api/reports/arr-report?from=${fromDate}&to=${toDate}`
        : `api/reports/arr-report?month=${month}`;
      const res = await api.get(url);
      setRows(res?.data?.rows || []);
      setRange({ from: res?.data?.from || "", to: res?.data?.to || "" });
    } catch (e) {
      console.error(e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchData(false); }, [month]);

  const online = useMemo(() => summarize(rows.filter((r) => r.group === "ONLINE")), [rows]);
  const walkin = useMemo(() => summarize(rows.filter((r) => r.group === "WALKIN")), [rows]);
  const hourly = useMemo(() => summarize(rows.filter((r) => r.group === "HOURLY")), [rows]);
  const allStay = useMemo(() => summarize(rows.filter((r) => r.group !== "HOURLY")), [rows]);

  // company-wise: TREEBO, TREEBO-WALKIN, WALKIN, BAG2BAG ... each with its own rooms / nights / ARR
  const companies = useMemo(() => {
    const map = {};
    rows.forEach((r) => {
      const k = `${r.group}|${r.company_name}`;
      (map[k] = map[k] || { group: r.group, company_name: r.company_name, list: [] }).list.push(r);
    });
    const order = { ONLINE: 0, WALKIN: 1, HOURLY: 2 };
    return Object.values(map)
      .map((c) => ({ ...c, ...summarize(c.list) }))
      .sort((a, b) => order[a.group] - order[b.group] || b.rooms - a.rooms);
  }, [rows]);
  const stayCompanies = companies.filter((c) => c.group !== "HOURLY");

  const title = range.from && range.from.slice(0, 7) === range.to.slice(0, 7) && range.from.endsWith("-01")
    ? dayjs(range.from).format("MMMM YYYY") : `${ddmmyyyy(range.from)} to ${ddmmyyyy(range.to)}`;

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const L = [];
    L.push(`ARR REPORT - ${title}`);
    const pax = (s, hourly) => ["single", "double", "triple"].flatMap((k) => [s[k], hourly || !s[k] ? "" : s[`${k}Arr`].toFixed(2)]);
    const paxHead = ["Single", "Single ARR", "Double", "Double ARR", "Triple", "Triple ARR"];
    L.push(["", "Rooms", "Nights", ...paxHead, "Total", "ARR"].map(esc).join(","));
    [["Online", online], ["Walk In", walkin], ["All (Online + Walk In)", allStay], ["Hourly / Day Use (not in ARR)", hourly]].forEach(([n, s], i) =>
      L.push([n, s.rooms, s.nights, ...pax(s, i === 3), s.total.toFixed(2), i === 3 ? "" : s.arr.toFixed(2)].map(esc).join(",")));
    L.push("");
    L.push(["Company", "Type", "Rooms", "Nights", ...paxHead, "Total", "ARR"].map(esc).join(","));
    companies.forEach((c) => L.push([c.company_name, GROUPS[c.group], c.rooms, c.nights, ...pax(c, c.group === "HOURLY"), c.total.toFixed(2), c.group === "HOURLY" ? "" : c.arr.toFixed(2)].map(esc).join(",")));
    L.push("");
    L.push(["Company", "Type", "Guest", "Phone", "Booking Id", "Room", "Check In", "Check Out", "Pax", "Tariff", "Days", "Total"].map(esc).join(","));
    rows.forEach((r) => L.push([r.company_name, r.group === "HOURLY" ? r.stay_type : GROUPS[r.group], r.guest_name, r.phone, r.booking_id, r.room_number, ddmmyyyy(r.check_in_date), ddmmyyyy(r.check_out_date), r.pax, r.tariff, r.days || "", r.total].map(esc).join(",")));
    const blob = new Blob(["\uFEFF" + L.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ARR_Report_${range.from}_${range.to}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };


  return (
    <Box sx={{ width: "100%", minHeight: "100%", boxSizing: "border-box", overflowX: "hidden", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1.5, gap: 1.5 }}>
      {/* Filters */}
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", bgcolor: "#000", py: 1.2, px: 2, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px" }}>ARR REPORT</Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
            <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>Company:</Typography>
            <Select
              multiple size="small" displayEmpty
              value={selCompanies}
              onChange={(e) => setSelCompanies(typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value)}
              renderValue={(v) => (v.length ? v.join(", ") : "Select Company")}
              MenuProps={{ PaperProps: { sx: { bgcolor: "#0e1729", color: "#fff", border: "1px solid #2c6f8e", maxHeight: 320 } } }}
              sx={{ ...darkInput, width: "240px", fontSize: "12px", "& .MuiSelect-select": { py: 0, display: "flex", alignItems: "center", height: "32px !important", boxSizing: "border-box" } }}
            >
              {companyOptions.map((c) => (
                <MenuItem key={c} value={c} sx={{ py: 0, fontSize: "12px" }}>
                  <Checkbox size="small" checked={selCompanies.includes(c)} sx={{ color: "#8faac8", "&.Mui-checked": { color: "#00d7d7" } }} />
                  <ListItemText primary={c} primaryTypographyProps={{ fontSize: "12px" }} />
                </MenuItem>
              ))}
            </Select>
          </Box>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
          <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>Month:</Typography>
          <TextField type="month" size="small" value={month} onChange={(e) => { setFromDate(""); setToDate(""); setMonth(e.target.value); }} sx={{ ...darkInput, width: "150px" }} />
          <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>From:</Typography>
          <TextField type="date" size="small" value={fromDate} onChange={(e) => setFromDate(e.target.value)} sx={{ ...darkInput, width: "140px" }} />
          <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: "bold" }}>To:</Typography>
          <TextField type="date" size="small" value={toDate} onChange={(e) => setToDate(e.target.value)} sx={{ ...darkInput, width: "140px" }} />
          <Button variant="contained" size="small" onClick={() => fetchData(true)} sx={btn("#00d7d7", "#00b8b8", "#111c31")}>SEARCH</Button>
          <Button variant="contained" size="small" onClick={exportCsv} sx={btn("#2e7d32", "#1b5e20")}>EXPORT EXCEL</Button>
          <Button variant="contained" size="small" onClick={() => navigate("/room-master")} sx={btn("#ff4d4d", "#d32f2f")}>CLOSE</Button>
        </Box>
      </Box>

      {loading ? (
        <Box sx={{ py: 8, textAlign: "center", color: "#8faac8" }}><CircularProgress size={24} color="inherit" /></Box>
      ) : (
        <>
          <Typography sx={{ color: "#fff", fontWeight: "bold", fontSize: "14px" }}>{title} - Rooms Status</Typography>

          {/* Summary: Online / Walk In / Total */}
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 1.5 }}>
            {[
              { name: "ONLINE", s: online, color: "#00d7d7" },
              { name: "WALK IN", s: walkin, color: "#ffb74d" },
              { name: "TOTAL", s: allStay, color: "#00ff7f" },
            ].map(({ name, s, color }) => (
              <Box key={name} sx={{ ...card, borderLeft: `4px solid ${color}` }}>
                <Typography sx={{ color, fontWeight: "bold", fontSize: "13px" }}>{name}</Typography>
                <Typography sx={{ color: "#fff", fontWeight: "bold", fontSize: "26px", lineHeight: 1.2, mt: 0.5 }}>₹{money(s.arr)}</Typography>
                <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>ARR · {s.rooms} Rooms · {s.nights} Nights</Typography>
                <Box sx={{ mt: 1.2, borderTop: "1px solid #1c2b4d", pt: 0.8 }}>
                  {PAX.map(([k, label]) => (
                    <Box key={k} sx={{ display: "flex", justifyContent: "space-between", fontSize: "12px", py: 0.3 }}>
                      <span style={{ color: "#8faac8" }}>{label} ({s[k]})</span>
                      <span style={{ color: "#fff", fontWeight: "bold" }}>{s[k] ? `₹${money(s[`${k}Arr`])}` : "-"}</span>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>

          {/* Company wise */}
          <TableContainer sx={{ border: "1px solid #1c2b4d", borderRadius: "6px" }}>
            <Table size="small" sx={{ tableLayout: "fixed", width: "100%" }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ ...th, textAlign: "left", width: "22%" }}>Company</TableCell>
                  <TableCell sx={th}>Type</TableCell>
                  <TableCell sx={th}>Rooms</TableCell>
                  <TableCell sx={th}>Nights</TableCell>
                  {PAX.map(([k, label]) => <TableCell key={k} sx={th}>{label} ARR</TableCell>)}
                  <TableCell sx={{ ...th, color: "#00ff7f" }}>ARR</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stayCompanies.length === 0 ? (
                  <TableRow><TableCell colSpan={8} sx={{ ...td, color: "#8faac8", py: 3 }}>No records</TableCell></TableRow>
                ) : stayCompanies.map((c) => (
                  <TableRow key={`${c.group}|${c.company_name}`}>
                    <TableCell sx={{ ...td, textAlign: "left", fontWeight: "bold" }}>{c.company_name}</TableCell>
                    <TableCell sx={{ ...td, color: c.group === "ONLINE" ? "#00d7d7" : "#ffb74d" }}>{GROUPS[c.group]}</TableCell>
                    <TableCell sx={td}>{c.rooms}</TableCell>
                    <TableCell sx={td}>{c.nights}</TableCell>
                    {PAX.map(([k]) => (
                      <TableCell key={k} sx={td}>
                        {c[k] ? <>{money(c[`${k}Arr`])} <span style={{ color: "#8faac8", fontSize: "10px" }}>({c[k]})</span></> : "-"}
                      </TableCell>
                    ))}
                    <TableCell sx={{ ...td, color: "#00ff7f", fontWeight: "bold" }}>{money(c.arr)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {hourly.rooms > 0 && (
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>
              Hourly / Day Use: {hourly.rooms} rooms · ₹{money(hourly.total)} (not counted in ARR)
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}
