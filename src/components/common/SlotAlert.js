import React, { useEffect, useState } from "react";
import { Box, Typography, Dialog, Button } from "@mui/material";
import dayjs from "dayjs";

// Reservation form (web + mobile): room availability for the chosen date / time, from api/reservations/slot-check.
//  - not enough rooms: a popup (Save is off) with the nearest possible times and their free rooms; tap one to use it.
//    After closing it, one red line under the buttons opens it again.
//  - enough rooms: one green line with the free rooms count
const t12 = (t) => dayjs(`2024-01-01T${t}`).format("hh:mm A");
const d = (x) => dayjs(x).format("DD-MM-YYYY");

export default function SlotAlert({ info, checking, onPick, compact = false }) {
  const [open, setOpen] = useState(false);
  const bad = !!(info && info.ok === false);
  const key = info ? `${info.check_in_date} ${info.check_in_time} ${info.check_out_time} ${info.needed} ${info.free}` : "";
  // every new "not available" answer opens the popup
  useEffect(() => { setOpen(bad); }, [bad, key]);

  if (!info) {
    return checking ? <Typography sx={{ color: '#8faac8', fontSize: compact ? '12px' : '11px', mt: 1 }}>Checking rooms...</Typography> : null;
  }
  const when = `${d(info.check_in_date)} ${t12(info.check_in_time)} – ${info.check_out_date !== info.check_in_date ? `${d(info.check_out_date)} ` : ""}${t12(info.check_out_time)}`;
  const fs = compact ? '12px' : '11px';
  const plural = (n) => `${n} room${n === 1 ? "" : "s"}`;

  const pick = (s) => { setOpen(false); if (onPick) onPick(s); };

  if (!bad) {
    // rooms free: green line, and (3 / 6 HOURS) the other possible times always shown below it
    return (
      <Box sx={{ mt: 1 }}>
        <Typography sx={{ color: '#4caf50', fontSize: fs, fontWeight: 'bold' }}>✓ {plural(info.free)} free for {when}</Typography>
        {info.suggestions?.length > 0 && (
          <>
            <Typography sx={{ color: '#ffd166', fontWeight: 'bold', fontSize: fs, mt: 0.75, mb: 0.5 }}>Possible booking times (tap to use):</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr', gap: 0.5 }}>
              {info.suggestions.map((s) => (
                <Box key={s.check_in_time} component="button" type="button" onClick={() => pick(s)}
                  sx={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, width: '100%',
                    border: '1px solid #4caf50', bgcolor: 'rgba(76,175,80,0.12)', color: '#e8f5e9', cursor: 'pointer',
                    borderRadius: compact ? 0 : '4px', px: 1, py: '4px', fontSize: fs, fontWeight: 'bold', fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
                    '&:hover': { bgcolor: 'rgba(76,175,80,0.28)' },
                  }}>
                  <span style={{ whiteSpace: 'nowrap' }}>{t12(s.check_in_time)} – {t12(s.check_out_time)}</span>
                  <Box component="span" sx={{ color: '#81c784', whiteSpace: 'nowrap' }}>{plural(s.free)}</Box>
                </Box>
              ))}
            </Box>
          </>
        )}
      </Box>
    );
  }

  return (
    <>
      <Box component="button" type="button" onClick={() => setOpen(true)}
        sx={{ mt: 1, p: 0, border: 0, bgcolor: 'transparent', color: '#ff6b6b', fontSize: fs, fontWeight: 'bold', cursor: 'pointer', fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif', textAlign: 'left' }}>
        ⚠️ Rooms not available for {when} — <u>see possible times</u>
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)}
        PaperProps={{ sx: { bgcolor: '#0e1729', color: '#e0e6f0', width: compact ? '94vw' : 460, maxWidth: compact ? '94vw' : 460, m: 1, border: '1.5px solid #ff6b6b', borderRadius: compact ? 0 : '8px', backgroundImage: 'none' } }}>
        <Box sx={{ bgcolor: 'rgba(255,107,107,0.15)', px: 2, py: 1.25, borderBottom: '1px solid rgba(255,107,107,0.45)' }}>
          <Typography sx={{ color: '#ff6b6b', fontWeight: 'bold', fontSize: '15px' }}>⚠️ ROOMS NOT AVAILABLE</Typography>
        </Box>
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography sx={{ fontSize: '13px' }}>
            <b>{when}</b>: {info.free} of {plural(info.needed)} free
            {info.busy_rooms?.length ? ` (not free: ${info.busy_rooms.join(", ")})` : ""}.
          </Typography>
          <Typography sx={{ fontSize: '12px', color: '#8faac8', mt: 0.5 }}>
            {info.cleaning_gap_minutes / 60} hour cleaning gap is kept before and after other bookings of the same room.
          </Typography>

          {info.suggestions?.length > 0 ? (
            <>
              <Typography sx={{ color: '#ffd166', fontWeight: 'bold', fontSize: '13px', mt: 1.5, mb: 0.75 }}>Possible booking times (tap to use):</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {info.suggestions.map((s) => (
                  <Box key={s.check_in_time} component="button" type="button" onClick={() => pick(s)}
                    sx={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%',
                      border: '1px solid #4caf50', bgcolor: 'rgba(76,175,80,0.12)', color: '#e8f5e9', cursor: 'pointer',
                      borderRadius: compact ? 0 : '4px', px: 1.5, py: '7px', fontSize: '13px', fontWeight: 'bold', fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
                      '&:hover': { bgcolor: 'rgba(76,175,80,0.28)' },
                    }}>
                    <span>{t12(s.check_in_time)} – {t12(s.check_out_time)}</span>
                    <Box component="span" sx={{ color: '#81c784' }}>{plural(s.free)} available</Box>
                  </Box>
                ))}
              </Box>
            </>
          ) : (
            <Typography sx={{ color: '#ffd166', fontSize: '13px', mt: 1.5 }}>No free time found near this time. Change the date or time.</Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 2, pb: 1.5 }}>
          <Button onClick={() => setOpen(false)}
            sx={{ bgcolor: '#e91e63', color: '#fff', fontWeight: 'bold', fontSize: '12px', px: 3, borderRadius: compact ? 0 : '4px', '&:hover': { bgcolor: '#c2185b' } }}>
            Close
          </Button>
        </Box>
      </Dialog>
    </>
  );
}
