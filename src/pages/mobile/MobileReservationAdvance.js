import React, { useEffect, useRef, useState } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import ReservationSlipDialog from "../../components/common/ReservationSlipDialog";
import { filterByStatusLabel } from "../../components/common/ReservationTable";
import { getStatusMeta } from "../../utils/reservationStatus";

const api = new API();

// Mobile App -> RESERVATION ADVANCE: phone version of the web Reservation Advance Data Report
// (same API). One card per advance; tap a card for its reservation slip (WhatsApp / Download).

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - 3 + i);
const money = (v) => (parseFloat(v || 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const when = (r) => (r.date ? dayjs(`${r.date} ${r.time || "00:00:00"}`).format("DD-MM-YYYY hh:mm A") : "");

const field = {
  height: '40px', border: '1.5px solid #4a9fd8', borderRadius: '6px', padding: '0 8px',
  background: '#0b2230', color: '#ffffff', fontSize: '14px', fontWeight: 'bold', colorScheme: 'dark',
  boxSizing: 'border-box', minWidth: 0, width: '100%', fontFamily: 'inherit', outline: 'none',
};
const card = { border: '1.5px solid #1d5680', borderRadius: '6px', bgcolor: '#081a23', overflow: 'hidden', boxShadow: '0 0 8px rgba(29,86,128,0.45)' };
const lbl = { fontSize: '11px', color: '#8faac8', mb: '3px' };
const small = { fontSize: '12px', color: '#c5d6e8', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export default function MobileReservationAdvance() {
  const [year, setYear] = useState(dayjs().year());
  const [month, setMonth] = useState(dayjs().month()); // opens on the current month; "ALL" (whole year) or 0-11
  const [range, setRange] = useState({
    from: dayjs().startOf("month").format("YYYY-MM-DD"),
    to: dayjs().endOf("month").format("YYYY-MM-DD"),
  });
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState("CONFIRMED"); // opens on confirmed; the others only when selected
  const [loading, setLoading] = useState(false);
  const [slip, setSlip] = useState(null); // { id: report row, row: reservation } of the open slip
  const slipLoading = useRef(false);

  // year / month fill both dates
  const showMonth = (y, m) => {
    setYear(y);
    setMonth(m);
    const start = dayjs(new Date(y, m === "ALL" ? 0 : m, 1));
    setRange({ from: start.format("YYYY-MM-DD"), to: start.endOf(m === "ALL" ? "year" : "month").format("YYYY-MM-DD") });
  };

  // loads on open and on every filter change
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.get(`api/reports/reservation-advances?from=${range.from}&to=${range.to}`)
      .then((res) => { if (alive) { setRows(res?.data?.data || []); } })
      .catch(() => { if (alive) { setRows([]); toast.error("Failed to load reservation advances"); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [range]);

  const openSlip = async (r) => {
    if (slipLoading.current) return;
    slipLoading.current = true;
    try {
      const res = await api.get(`api/reservations/${r.reservation_id}`);
      const reservation = res?.data?.data || res?.data;
      if (!reservation?.id) throw new Error("Reservation not found");
      setSlip({ id: r.id, row: { ...reservation, no_of_rooms: r.no_of_rooms } });
    } catch (e) {
      toast.error("Could not open the reservation slip");
    } finally {
      slipLoading.current = false;
    }
  };

  const counts = rows.reduce((acc, r) => {
    const label = getStatusMeta(r.status).label;
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
  // totals follow the selected status
  const shown = filterByStatusLabel(rows, statusFilter);
  const totals = shown.reduce((acc, r) => {
    const amt = parseFloat(r.paid_amount) || 0;
    const key = ["CASH", "UPI", "CARD"].includes(r.pay_mode) ? r.pay_mode : "BANK";
    acc[key] += amt;
    acc.TOTAL += amt;
    return acc;
  }, { CASH: 0, UPI: 0, CARD: 0, BANK: 0, TOTAL: 0 });

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1.5, boxSizing: 'border-box' }}>
      <Typography sx={{ color: '#ffd166', fontSize: '15px', fontWeight: 'bold', letterSpacing: '1px', textAlign: 'center', mb: 1.25 }}>
        RESERVATION ADVANCE
      </Typography>

      {/* filters */}
      <Box sx={{ ...card, p: 1.25, mb: 1.25, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, '& option': { background: '#0b2230', color: '#ffffff' } }}>
        <Box>
          <Typography sx={lbl}>Year</Typography>
          <select value={year} onChange={(e) => showMonth(Number(e.target.value), month)} style={field}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Box>
        <Box>
          <Typography sx={lbl}>Month</Typography>
          <select value={month} onChange={(e) => showMonth(year, e.target.value === "ALL" ? "ALL" : Number(e.target.value))} style={field}>
            <option value="ALL">ALL</option>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </Box>
        {[["From", "from"], ["To", "to"]].map(([label, key]) => (
          <Box key={key}>
            <Typography sx={lbl}>{label}</Typography>
            <input type="date" value={range[key]} style={field}
              onChange={(e) => { const v = e.target.value; if (v) setRange((p) => ({ ...p, [key]: v })); }} />
          </Box>
        ))}
        <Box sx={{ gridColumn: '1 / -1' }}>
          <Typography sx={lbl}>Status</Typography>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={field}>
            <option value="ALL">{`ALL (${rows.length})`}</option>
            {[...new Set(["CONFIRMED", statusFilter, ...Object.keys(counts)])].filter((l) => l !== "ALL").map((l) => <option key={l} value={l}>{`${l} (${counts[l] || 0})`}</option>)}
          </select>
        </Box>
      </Box>

      {/* totals */}
      <Box sx={{ ...card, mb: 1.25 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1.5, py: '9px', background: 'linear-gradient(180deg, #123f5e 0%, #0d2a3d 100%)' }}>
          <Typography sx={{ fontSize: '14px', fontWeight: 'bold', color: '#e8f4ff', letterSpacing: '1px' }}>TOTAL</Typography>
          <Typography sx={{ fontSize: '17px', fontWeight: 'bold', color: '#ffa726', fontVariantNumeric: 'tabular-nums' }}>₹{money(totals.TOTAL)}</Typography>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {["CASH", "UPI", "CARD", "BANK"].map((k, i) => (
            <Box key={k} sx={{ textAlign: 'center', py: '7px', minWidth: 0, borderLeft: i ? '1px solid rgba(124,195,255,0.15)' : 'none' }}>
              <Typography sx={{ fontSize: '10.5px', fontWeight: 'bold', color: '#8faac8' }}>{k}</Typography>
              <Typography sx={{ fontSize: '12.5px', fontWeight: 'bold', color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>{money(totals[k])}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* one card per advance */}
      {loading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={24} sx={{ color: '#7cc3ff' }} /></Box>
      ) : shown.length === 0 ? (
        <Typography sx={{ textAlign: 'center', py: 4, color: '#8faac8', fontSize: '13px' }}>No records in the selected dates.</Typography>
      ) : shown.map((r) => {
        const meta = getStatusMeta(r.status);
        return (
          <Box key={r.id} onClick={() => openSlip(r)} sx={{
            ...card, mb: 1, px: 1.25, py: 1, cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
            borderLeft: `4px solid ${r.no_advance ? '#ff6b6b' : '#3ddc5a'}`,
            ...(slip?.id === r.id ? { bgcolor: '#123f5e' } : {}), '&:active': { filter: 'brightness(1.25)' },
          }}>
            {/* left: guest details | right: this advance, rooms, booking gross / advance / balance */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Box sx={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <Typography sx={{ ...small, fontSize: '14px', fontWeight: 'bold', color: '#ffffff' }}>{r.guest_name || "-"}</Typography>
                <Typography sx={{ ...small, fontSize: '11px' }}>
                  {r.phone_no || "-"}
                  <Box component="span" sx={{ color: '#7cc3ff', ml: '8px' }}>{r.booking_id || "-"}</Box>
                </Typography>
                {(r.check_in_date || r.check_out_date) && (
                  <Typography sx={{ ...small, fontSize: '10.5px', color: '#ff8ad8', fontWeight: 'bold' }}>
                    {/* one line: In = check in, Out = check out */}
                    {`In ${r.check_in_date ? dayjs(r.check_in_date).format("DD-MM-YYYY") : "-"} · Out ${r.check_out_date ? dayjs(r.check_out_date).format("DD-MM-YYYY") : "-"}`}
                    {/* nights next to check out (3N = 3 nights) */}
                    {r.check_in_date && r.check_out_date && (
                      <Box component="span" sx={{ color: '#ffd166', ml: '6px' }}>{`${Math.max(0, dayjs(r.check_out_date).diff(dayjs(r.check_in_date), "day"))}N`}</Box>
                    )}
                    {/* rooms next to nights */}
                    {r.no_of_rooms != null && (
                      <Box component="span" sx={{ color: '#7cc3ff', ml: '6px' }}>{`${r.no_of_rooms} ${Number(r.no_of_rooms) === 1 ? "Room" : "Rooms"}`}</Box>
                    )}
                  </Typography>
                )}
                <Typography sx={{ ...small, fontSize: '11px', color: '#8faac8' }}>{[when(r), r.user_name].filter(Boolean).join(" · ")}</Typography>
              </Box>
              <Box sx={{ flexShrink: 0, textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-end' }}>
                {/* this receipt's amount (yellow) only when the booking amounts are missing; NO ADVANCE stays */}
                {(r.no_advance || r.gross_amount == null) && (
                  <Typography sx={{ fontSize: r.no_advance ? '12px' : '15px', fontWeight: 'bold', color: r.no_advance ? '#ff6b6b' : '#ffd166', whiteSpace: 'nowrap' }}>
                    {r.no_advance ? "NO ADVANCE" : `₹${money(r.paid_amount)}`}
                  </Typography>
                )}
                {/* gross (white) / advance (green) / balance (orange) under the amount, same font; colours only, no names */}
                {r.gross_amount != null && [["g", r.gross_amount, '#ffffff'], ["a", r.advance_amount, '#3ddc5a'], ["b", r.balance_amount, '#ff8a65']].map(([k, v, c]) => (
                  <Typography key={k} sx={{ fontSize: '12.5px', fontWeight: 'bold', color: c, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', lineHeight: 1.25 }}><Box component="span" sx={{ mr: '4px' }}>₹</Box>{money(v)}</Typography>
                ))}
                <Box component="span" sx={{ bgcolor: meta.color, color: '#fff', px: 1, py: '2px', borderRadius: '10px', fontSize: '10px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                  {meta.label}
                </Box>
              </Box>
            </Box>
          </Box>
        );
      })}

      <ReservationSlipDialog open={!!slip} row={slip?.row || null} onClose={() => setSlip(null)} />
    </Box>
  );
}
