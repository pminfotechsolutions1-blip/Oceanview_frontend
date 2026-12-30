import React, { useEffect, useState } from "react";
import { Box, Typography, Dialog, Button, CircularProgress } from "@mui/material";
import dayjs from "dayjs";
import API from "../../API/API";

const api = new API();
const t12 = (t) => dayjs(`2024-01-01T${t}`).format("hh:mm A");

// Dashboard day header button: every 3 HOURS / 6 HOURS start time of that date and how many rooms are free; DAY USE tab: one line
// (same check as a reservation Save, with the 1 hour cleaning gap). Data: api/reservations/day-slots.
// onPick(slot): a time with free rooms was tapped (slot has date, room_type "3 HOURS", check_in_time, check_out_time)
export default function DaySlotsDialog({ date: openDate, onClose, onPick }) {
  const [hours, setHours] = useState(3);
  // < > in the title move to the day before / after
  const [date, setDate] = useState(openDate);
  useEffect(() => { setDate(openDate); }, [openDate]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!date) return undefined;
    let alive = true;
    setLoading(true);
    setData(null);
    api.get(`api/reservations/day-slots?date=${date}&hours=${hours}`, null, true)
      .then((res) => { if (alive) setData(res?.data || null); })
      .catch(() => { if (alive) setData(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [date, hours]);

  // today: only start times still to come (now 5:40 PM -> from 6:00 PM); no going back before today
  const today = dayjs().format("YYYY-MM-DD");
  const isToday = date === today;
  const nowT = dayjs().format("HH:mm:ss");
  const slots = (data?.slots || []).filter((s) => !isToday || data.hours === "dayuse" || s.check_in_time > nowT);

  const font ='"Roboto", "Helvetica", "Arial", sans-serif';
  const tab = (h) => (
    <Box key={h} component="button" type="button" onClick={() => setHours(h)}
      sx={{
        flex: 1, py: '6px', cursor: 'pointer', fontFamily: font, fontWeight: 'bold', fontSize: '12px',
        border: '1px solid #4B90FC', color: hours === h ? '#fff' : '#7fb4ff',
        bgcolor: hours === h ? '#4B90FC' : 'transparent',
      }}>
      {h === "dayuse" ? "DAY USE" : `${h} HOURS`}
    </Box>
  );

  return (
    <Dialog open={!!openDate} onClose={onClose}
      PaperProps={{ sx: { bgcolor: '#0e1729', color: '#e0e6f0', width: 420, maxWidth: '94vw', m: 1, border: '1.5px solid #4B90FC', borderRadius: '8px', backgroundImage: 'none' } }}>
      <Box sx={{ bgcolor: 'rgba(75,144,252,0.15)', px: 2, py: 1.25, borderBottom: '1px solid rgba(75,144,252,0.45)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ color: '#7fb4ff', fontWeight: 'bold', fontSize: '15px', flex: 1 }}>
            Free rooms · {date ? dayjs(date).format("DD-MM-YYYY ddd") : ""}
          </Typography>
          {[["<", -1], [">", 1]].map(([l, n]) => (
            <Box key={l} component="button" type="button" disabled={n < 0 && date <= today} onClick={() => setDate(dayjs(date).add(n, "day").format("YYYY-MM-DD"))}
              sx={{ width: 30, height: 26, border: '1px solid #4B90FC', bgcolor: 'transparent', color: '#7fb4ff', cursor: 'pointer', '&:disabled': { opacity: 0.3, cursor: 'default', pointerEvents: 'none' }, fontWeight: 'bold', fontFamily: font, '&:hover': { bgcolor: '#4B90FC', color: '#fff' } }}>
              {l}
            </Box>
          ))}
        </Box>
        <Typography sx={{ color: '#8faac8', fontSize: '11px', mt: 0.25 }}>
          Click a time to book it · 1 hour cleaning gap kept{data ? ` · ${data.total_rooms} rooms in all` : ""}
        </Typography>
      </Box>
      <Box sx={{ px: 2, pt: 1.5 }}>
        <Box sx={{ display: 'flex', gap: 1, mb: 1.25 }}>{[3, 6, "dayuse"].map(tab)}</Box>
        <Box sx={{ maxHeight: '55vh', overflowY: 'auto', pr: 0.5 }}>
          {loading ? (
            <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={24} sx={{ color: '#4B90FC' }} /></Box>
          ) : !data ? (
            <Typography sx={{ py: 3, textAlign: 'center', color: '#ff6b6b', fontSize: '13px' }}>Could not load. Try again.</Typography>
          ) : slots.length === 0 ? (
            <Typography sx={{ py: 3, textAlign: 'center', color: '#8faac8', fontSize: '13px' }}>No more times left today. Use &gt; for tomorrow.</Typography>
          ) : slots.map((s) => {
            const full = s.free === 0;
            return (
              <Box key={s.check_in_time} title={full ? "" : `Free: ${s.rooms.join(", ")} (click to book)`}
                onClick={full || !onPick ? undefined : () => onPick({ ...s, check_in_date: data.date, room_type: data.room_type || `${data.hours} HOURS` })}
                sx={{
                  cursor: full || !onPick ? 'default' : 'pointer',
                  ...(full || !onPick ? {} : { '&:hover': { bgcolor: 'rgba(76,175,80,0.28)', borderColor: '#4caf50' } }),
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1.25, py: '6px', mb: '4px',
                  border: `1px solid ${full ? 'rgba(255,107,107,0.35)' : 'rgba(76,175,80,0.6)'}`,
                  bgcolor: full ? 'rgba(255,107,107,0.06)' : 'rgba(76,175,80,0.1)', fontSize: '13px', fontWeight: 'bold', fontFamily: font,
                }}>
                <span style={{ color: full ? '#8a6b6b' : '#e8f5e9' }}>
                  {t12(s.check_in_time)} – {s.check_out_date !== data.date ? "next day " : ""}{t12(s.check_out_time)}
                </span>
                <span style={{ color: full ? '#ff6b6b' : '#81c784' }}>
                  {full ? "Full" : `${s.free} room${s.free === 1 ? "" : "s"}`}
                </span>
              </Box>
            );
          })}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 2, py: 1.5 }}>
        <Button onClick={onClose} sx={{ bgcolor: '#e91e63', color: '#fff', fontWeight: 'bold', fontSize: '12px', px: 3, '&:hover': { bgcolor: '#c2185b' } }}>Close</Button>
      </Box>
    </Dialog>
  );
}
