import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, LinearProgress, useMediaQuery } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";

const api = new API();

// Occupancy Calendar: month view with Continue / Check-in / Reservation room counts per day;
// a day's click lists its guests. Wide screens: everything fits the window, lists on the right.
// Phones: compact days, lists below.
const PAGE = "#0b1120";
const CARD = "#111c31";
const LINE = "#22304f";
const MUTED = "#8faac8";
const TEAL = "#00d7d7";
const GOLD = "#FFD700";
const TYPES = [
  { key: "continue", label: "Continue", title: "CONTINUE CUSTOMERS", color: "#4ade80", tint: "rgba(74,222,128,0.14)", source: "stays" },
  { key: "checkin", label: "Check-In", title: "CHECK-IN CUSTOMERS", color: "#ff7b72", tint: "rgba(255,123,114,0.14)", source: "stays" },
  { key: "reservation", label: "Reservation", title: "RESERVATIONS", color: "#60a5fa", tint: "rgba(96,165,250,0.16)", source: "reservations" },
];
const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const GRID = "56px minmax(0, 1.5fr) 80px minmax(0, 1fr) 62px 62px 50px 34px";
const HEADS = ["Room", "Guest Name", "Phone No", "Company", "Check In", "Check Out", "Nights", "Pax"];
const short = (d) => (d ? dayjs(d).format("DD-MM-YY") : "");
const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const card = { bgcolor: CARD, border: `1px solid ${LINE}`, borderRadius: "6px" };
const scrollbar = {
  scrollbarWidth: "thin", scrollbarColor: "#3a4a6b transparent",
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-thumb": { backgroundColor: "#3a4a6b", borderRadius: 3 },
  "&::-webkit-scrollbar-track": { background: "transparent" },
};

function DayBox({ day, selected, onClick }) {
  const isToday = day.date === dayjs().format("YYYY-MM-DD");
  return (
    <Box role="button" tabIndex={0} onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      title={TYPES.map((t) => `${t.label}: ${day[t.key]}`).join("\n")}
      sx={{
        display: "flex", flexDirection: "column", justifyContent: "space-between", gap: { xs: "3px", md: "6px" },
        minWidth: 0, aspectRatio: "1 / 1", boxSizing: "border-box", p: { xs: "3px", md: "6px" }, // square day box
        bgcolor: selected ? "#1b2c4f" : CARD, border: `1px solid ${selected ? GOLD : isToday ? TEAL : LINE}`,
        borderRadius: "6px", cursor: "pointer", userSelect: "none", outline: "none",
        transition: "background-color 0.15s, border-color 0.15s",
        "&:hover, &:focus-visible": { bgcolor: "#1b2c4f", borderColor: selected ? GOLD : "#4b6496" },
      }}>
      {/* date on the left, total at the top right */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Box sx={{ color: isToday ? TEAL : "#e6edf7", fontSize: { xs: 12, md: 17 }, fontWeight: 600, lineHeight: 1 }}>
          {dayjs(day.date).date()}
        </Box>
        <Box sx={{
          bgcolor: day.total ? "#007b8a" : "transparent", color: day.total ? "#fff" : "#4a5b7d", fontWeight: "bold", textAlign: "center",
          borderRadius: "4px", minWidth: { xs: 16, md: 26 }, px: { xs: "2px", md: "5px" }, boxSizing: "border-box",
          fontSize: { xs: 10, md: 13 }, lineHeight: { xs: "15px", md: "20px" },
        }}>{day.total}</Box>
      </Box>
      <Box sx={{ display: "flex", gap: { xs: "1px", md: "5px", lg: "3px" } }}>
        {TYPES.map((t) => (
          <Box key={t.key} sx={{
            flex: 1, minWidth: 0, textAlign: "center", borderRadius: { xs: "2px", md: "4px" }, fontWeight: "bold",
            bgcolor: day[t.key] ? t.tint : "rgba(255,255,255,0.03)", color: day[t.key] ? t.color : "#4a5b7d",
            fontSize: { xs: 10, md: 13 }, lineHeight: { xs: "17px", md: "24px" },
          }}>{day[t.key]}</Box>
        ))}
      </Box>
    </Box>
  );
}

// Dropdown: a click on the heading opens / closes the list
function GuestList({ type, rows, count, compact, open, onToggle }) {
  return (
    <Box sx={{
      ...card, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden",
      // wide screens: open lists take the height they need and scroll inside when there is no more room
      flex: { xs: "0 0 auto", lg: open ? "0 1 auto" : "0 0 auto" }, minHeight: { lg: open ? 84 : 0 },
    }}>
      <Box role="button" tabIndex={0} aria-expanded={open} onClick={onToggle}
        onKeyDown={(e) => { if (e.key === "Enter") onToggle(); }}
        sx={{
          display: "flex", alignItems: "center", gap: 1, px: 1.2, height: 34, flexShrink: 0, borderLeft: `3px solid ${type.color}`,
          cursor: "pointer", userSelect: "none", outline: "none", "&:hover, &:focus-visible": { bgcolor: "#1b2c4f" },
        }}>
        <Box sx={{ color: "#e6edf7", fontSize: 11, fontWeight: "bold", letterSpacing: "0.5px" }}>{type.title}</Box>
        <Box sx={{ ml: "auto", bgcolor: type.tint, color: type.color, fontSize: 11, fontWeight: "bold", px: 1, borderRadius: "10px", lineHeight: "18px" }}>{count}</Box>
        <ExpandMoreIcon sx={{ fontSize: 20, color: MUTED, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </Box>

      {open && <Box sx={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", borderTop: `1px solid ${LINE}`, ...scrollbar }}>
        {rows.length === 0 && (
          <Box sx={{ color: "#5d7196", fontSize: 11, textAlign: "center", py: 1.5 }}>No data for this date</Box>
        )}

        {/* phones: two short lines per guest */}
        {compact && rows.map((r) => (
          <Box key={r.id} sx={{ p: "6px 10px", borderBottom: `1px solid ${LINE}`, "&:last-child": { borderBottom: 0 }, fontSize: 12, color: "#fff" }}>
            <Box sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
              <Box sx={{ color: GOLD, fontWeight: "bold", maxWidth: "35%", overflowWrap: "anywhere" }}>{r.room_no || `${r.rooms} ROOM`}</Box>
              <Box sx={{ flex: 1, fontWeight: 600, ...ellipsis }}>{r.guest_name}</Box>
              <Box sx={{ color: MUTED, fontSize: 11, whiteSpace: "nowrap" }}>
                {dayjs(r.check_in_date).format("DD/MM")} - {dayjs(r.check_out_date).format("DD/MM")}
              </Box>
            </Box>
            <Box sx={{ color: MUTED, fontSize: 10.5, mt: "1px", ...ellipsis }}>
              {[r.phone_no, r.company_name, `${r.nights} N`, `${r.persons} PAX`].filter(Boolean).join("  |  ")}
            </Box>
          </Box>
        ))}

        {!compact && rows.length > 0 && (
          <>
            <Box sx={{
              display: "grid", gridTemplateColumns: GRID, position: "sticky", top: 0, bgcolor: "#16233f", color: TEAL,
              fontSize: 10, fontWeight: "bold", "& > div": { p: "4px 6px", ...ellipsis },
            }}>
              {HEADS.map((h, i) => <Box key={h} sx={{ textAlign: i > 5 ? "center" : "left" }}>{h}</Box>)}
            </Box>
            {rows.map((r) => (
              <Box key={r.id} title={r.booking_id ? `Booking Id: ${r.booking_id}` : ""} sx={{
                display: "grid", gridTemplateColumns: GRID, color: "#dbe5f3", fontSize: 11, borderTop: `1px solid ${LINE}`,
                "&:nth-of-type(odd)": { bgcolor: "rgba(255,255,255,0.02)" },
                "&:hover": { bgcolor: "rgba(0,215,215,0.08)" },
                "& > div": { p: "4px 6px", ...ellipsis },
              }}>
                <Box title={r.room_no} sx={{ color: GOLD, fontWeight: "bold" }}>{r.room_no || `${r.rooms} ROOM`}</Box>
                <Box title={r.guest_name} sx={{ fontWeight: 600 }}>{r.guest_name}</Box>
                <Box>{r.phone_no}</Box>
                <Box title={r.company_name}>{r.company_name}</Box>
                <Box>{short(r.check_in_date)}</Box>
                <Box>{short(r.check_out_date)}</Box>
                <Box sx={{ textAlign: "center" }}>{r.nights}</Box>
                <Box sx={{ textAlign: "center" }}>{r.persons}</Box>
              </Box>
            ))}
          </>
        )}
      </Box>}
    </Box>
  );
}

export default function OccupancyCalendarReport() {
  const navigate = useNavigate();
  const compact = useMediaQuery("(max-width:899.95px)");
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [selected, setSelected] = useState(dayjs().format("YYYY-MM-DD"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [openLists, setOpenLists] = useState({ continue: true });
  const lastRequest = useRef(0);

  const show = useCallback(async (day) => {
    if (!day || !dayjs(day).isValid()) {
      toast.warning("Select Date");
      return;
    }
    const requestNo = ++lastRequest.current;
    setLoading(true);
    try {
      const res = await api.get(`api/reports/occupancy-calendar?date=${day}`);
      if (requestNo !== lastRequest.current) return;
      setData(res?.data || null);
      setSelected(day);
      setDate(day);
    } catch (e) {
      if (requestNo === lastRequest.current) toast.error("Failed to load the occupancy calendar");
    } finally {
      if (requestNo === lastRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => { show(dayjs().format("YYYY-MM-DD")); }, [show]);

  const days = data?.days || [];
  const day = days.find((d) => d.date === selected);
  const blanks = days.length ? dayjs(days[0].date).day() : 0; // the 1st sits under its own week day
  const moveMonth = (n) => show(dayjs(selected).add(n, "month").startOf("month").format("YYYY-MM-DD"));

  const btn = { color: "#fff", fontSize: 11, fontWeight: "bold", minWidth: 0, height: 28, px: { xs: 1.4, md: 2 }, boxShadow: "none" };
  const arrow = { ...btn, width: 28, px: 0, fontSize: 15, color: TEAL, border: "1px solid #3a4a6b" };

  return (
    <Box sx={{
      bgcolor: PAGE, p: { xs: 0.75, md: 1.25 }, boxSizing: "border-box", minHeight: "100%",
      display: "flex", flexDirection: "column", gap: { xs: 0.75, md: 1.25 },
      height: { lg: "100%" }, overflow: { lg: "hidden" },
    }}>
      {/* Title, month and date */}
      <Box sx={{
        ...card, position: "relative", flexShrink: 0, display: "flex", alignItems: "center", flexWrap: "wrap",
        justifyContent: { xs: "center", md: "space-between" }, columnGap: 2, rowGap: 0.75, px: { xs: 0.75, md: 1.5 }, py: 0.75,
      }}>
        <Box sx={{ color: GOLD, fontSize: 14, fontWeight: "bold", letterSpacing: "1px", display: { xs: "none", md: "block" } }}>OCCUPANCY CALENDAR</Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Button onClick={() => moveMonth(-1)} aria-label="Previous month" sx={arrow}><ChevronLeftIcon sx={{ fontSize: 20 }} /></Button>
          <Box sx={{ color: "#fff", fontSize: 15, fontWeight: "bold", minWidth: 135, textAlign: "center" }}>
            {dayjs(days[0]?.date || selected).format("MMMM YYYY")}
          </Box>
          <Button onClick={() => moveMonth(1)} aria-label="Next month" sx={arrow}><ChevronRightIcon sx={{ fontSize: 20 }} /></Button>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.75, md: 1 } }}>
          <Box component="input" type="date" aria-label="Select Date" value={date} onChange={(e) => setDate(e.target.value)}
            sx={{
              bgcolor: "#1a2035", color: "#fff", border: "1px solid #3a4a6b", borderRadius: "4px", height: 28, boxSizing: "border-box",
              px: 1, fontSize: 12, outline: "none",
              "&::-webkit-calendar-picker-indicator": { filter: "brightness(0) invert(1)", opacity: 1, cursor: "pointer" },
            }} />
          <Button variant="contained" onClick={() => show(date)} sx={{ ...btn, bgcolor: "#2e7d32", "&:hover": { bgcolor: "#1b5e20" } }}>SHOW</Button>
          <Button variant="contained" onClick={() => navigate(-1)} sx={{ ...btn, bgcolor: "#007b7b", "&:hover": { bgcolor: "#005a5a" } }}>CLOSE</Button>
        </Box>
        {loading && <LinearProgress sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2 }} />}
      </Box>

      <Box sx={{
        display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(500px, 0.78fr) minmax(0, 1fr)" },
        gridTemplateRows: { lg: "minmax(0, 1fr)" }, gap: 1.25, flex: { lg: 1 }, minHeight: 0,
      }}>
        {/* Calendar */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: "4px", md: "6px" }, minWidth: 0, minHeight: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: { xs: "center", md: "flex-start" }, gap: { xs: 1.5, md: 2.5 }, color: "#cbd5e1", fontSize: 11, height: 20, flexShrink: 0 }}>
            {[...TYPES, { label: "Total", color: "#00a0b2" }].map((t) => (
              <Box key={t.label} sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                <Box sx={{ width: 8, height: 8, bgcolor: t.color, borderRadius: "2px" }} />{t.label}
              </Box>
            ))}
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: { xs: "3px", md: "6px" }, flexShrink: 0 }}>
            {WEEK.map((w, i) => (
              <Box key={w} sx={{
                textAlign: "center", bgcolor: "#16233f", color: i === 0 ? "#ff9d96" : MUTED, borderRadius: "4px",
                fontSize: { xs: 9, md: 11 }, fontWeight: "bold", lineHeight: { xs: "18px", md: "22px" },
              }}>{w}</Box>
            ))}
          </Box>
          <Box sx={{
            display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", alignContent: "start",
            gap: { xs: "3px", md: "6px" }, flex: { lg: 1 }, minHeight: 0, overflowY: { lg: "auto" }, opacity: loading ? 0.6 : 1, ...scrollbar,
          }}>
            {Array.from({ length: blanks }, (_, i) => <Box key={`b${i}`} />)}
            {days.map((d) => (
              <DayBox key={d.date} day={d} selected={d.date === selected} onClick={() => { setSelected(d.date); setDate(d.date); }} />
            ))}
          </Box>
        </Box>

        {/* The chosen day's guests */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, minHeight: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 20, flexShrink: 0, fontSize: 12, fontWeight: "bold" }}>
            <Box sx={{ color: "#e6edf7" }}>{dayjs(selected).format("DD-MM-YYYY, dddd")}</Box>
            <Box sx={{ color: GOLD }}>TOTAL ROOMS: {day?.total ?? 0}</Box>
          </Box>
          {TYPES.map((t) => (
            <GuestList key={t.key} type={t} count={day?.[t.key] ?? 0} compact={compact}
              open={!!openLists[t.key]} onToggle={() => setOpenLists((o) => ({ ...o, [t.key]: !o[t.key] }))}
              rows={(day?.[`${t.key}_ids`] || []).map((id) => data?.[t.source]?.[id]).filter(Boolean)} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}