import React, { useState, useEffect, useMemo } from "react";
import { Box, Typography, TextField, Button, Select, MenuItem } from "@mui/material";
import dayjs from "dayjs";
import API from "../../API/API";
import ReservationTable from "../../components/common/ReservationTable";
import ReservationSlipDialog from "../../components/common/ReservationSlipDialog";

const api = new API();

const darkInputStyle = {
  bgcolor: "transparent",
  color: "#fff",
  border: "1px solid #3a4a6b",
  borderRadius: "4px",
  height: "28px",
  "& .MuiInputBase-root": {
    height: "28px",
    color: "#fff",
    fontSize: "12px",
  },
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
};

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - 3 + i);

const listOf = (res) => {
  const list = res?.data?.data || res?.data || [];
  return Array.isArray(list) ? list : [];
};

export default function ReservationHistory() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [fromDate, setFromDate] = useState(dayjs().startOf("year").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().endOf("year").format("YYYY-MM-DD"));
  const [year, setYear] = useState(dayjs().year());
  const [month, setMonth] = useState("ALL"); // "ALL" (whole year) or 0-11
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchData(fromDate, toDate);
    // first load with the default dates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only Confirmed reservations, newest first
  const fetchData = async (from, to) => {
    setLoading(true);
    try {
      const res = await api.get(`api/reservations?history=1&status=Confirmed&from=${from}&to=${to}`);
      setData(listOf(res)
        .sort((a, b) =>
          (b.check_in_date || "").localeCompare(a.check_in_date || "") ||
          (b.id || 0) - (a.id || 0)
        ));
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  // Year + Month: the whole month, or the whole year for ALL (fills the start / end dates too)
  const showMonth = (y, m) => {
    const start = dayjs(new Date(y, m === "ALL" ? 0 : m, 1));
    const from = start.format("YYYY-MM-DD");
    const to = start.endOf(m === "ALL" ? "year" : "month").format("YYYY-MM-DD");
    setFromDate(from);
    setToDate(to);
    fetchData(from, to);
  };

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((r) =>
      [r.guest_name, r.phone_no, r.mobile_no, r.booking_id, r.company_name, String(r.id || "")]
        .some((v) => (v || "").toString().toLowerCase().includes(q))
    );
  }, [data, search]);

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#0b1120", display: "flex", flexDirection: "column", p: 1 }}>
      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden", mb: 1.5 }}>
        <Box sx={{ py: 1.5, textAlign: "center", bgcolor: "#000" }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
            Reservations History
          </Typography>
        </Box>
      </Box>

      <Box sx={{ bgcolor: "#111C31", p: 1.5, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
        {[["Select Start Date:", fromDate, setFromDate], ["Select End Date:", toDate, setToDate]].map(([label, value, setValue]) => (
          <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography sx={{ color: "#8faac8", fontSize: "12px" }}>{label}</Typography>
            <TextField
              type="date"
              size="small"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              sx={{ ...darkInputStyle, width: "140px", "& ::-webkit-calendar-picker-indicator": { filter: "invert(1)" } }}
            />
          </Box>
        ))}
        <Button
          variant="contained"
          disabled={loading || !fromDate || !toDate}
          onClick={() => fetchData(fromDate, toDate)}
          sx={{ bgcolor: "#28a745", fontSize: "10px", fontWeight: "bold", height: "26px", minWidth: "60px" }}
        >
          SHOW
        </Button>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, bgcolor: "#0b1120", border: "1px solid #3a4a6b", borderRadius: "4px", px: 1, py: 0.3 }}>
          <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>Year:</Typography>
          <Select size="small" value={year} onChange={(e) => { setYear(e.target.value); showMonth(e.target.value, month); }} sx={{ ...darkInputStyle, width: "90px" }}>
            {YEARS.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
          </Select>
          <Typography sx={{ color: "#8faac8", fontSize: "12px", fontWeight: "bold" }}>Month:</Typography>
          <Select size="small" value={month} onChange={(e) => { setMonth(e.target.value); showMonth(year, e.target.value); }} sx={{ ...darkInputStyle, width: "160px" }}>
            <MenuItem value="ALL">ALL</MenuItem>
            {MONTHS.map((m, i) => <MenuItem key={m} value={i}>{m}</MenuItem>)}
          </Select>
        </Box>
        <TextField
          size="small"
          placeholder="Search name / mobile / booking ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ ...darkInputStyle, width: "230px" }}
        />
      </Box>

      <Typography sx={{ color: "#8faac8", fontSize: "11px", px: 1.5, py: 0.5 }}>
        {`Confirmed reservations from ${dayjs(fromDate).format("DD-MM-YYYY")} to ${dayjs(toDate).format("DD-MM-YYYY")}`}
        {` · ${visibleRows.length} record(s) · Click a reservation to view / share its slip on WhatsApp.`}
      </Typography>

      <ReservationTable
        rows={visibleRows}
        loading={loading}
        selectedId={selected ? (selected.id || selected.reservation_id) : null}
        onRowClick={setSelected}
        maxHeight="calc(100vh - 280px)"
        emptyText="No confirmed reservations found."
      />

      <ReservationSlipDialog open={!!selected} row={selected} onClose={() => setSelected(null)} />
    </Box>
  );
}
