import React, { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import EventIcon from "@mui/icons-material/Event";
import API from "../../API/API";

const api = new API();

// Mobile "Day Amount Transactions" page (Mobile App menu, phones only).
// Same numbers as the web Day Transaction summary: api/day-amount-transactions/summary
//   - top table: Today | This Month (1st of month to today)
//   - bottom table: chosen date range (from .. to)
// Account rows (e.g. Ocean View, Ramesh) = UPI received into that account.
const MODES = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["credit", "Credit"], ["bank", "Bank"], ["cheque", "Cheque"], ["refund", "Refund"]];

const fmt = (v) => (parseFloat(v || 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function MobileDayAmountTransactions() {
  const today = dayjs().format("YYYY-MM-DD");
  const [summary, setSummary] = useState(null);
  const [accountNames, setAccountNames] = useState([]);
  // bottom table opens on yesterday's records
  const yesterday = dayjs().subtract(1, "day").format("YYYY-MM-DD");
  const [from, setFrom] = useState(yesterday);
  const [to, setTo] = useState(yesterday);
  const [range, setRange] = useState(null);
  // showCal = month calendar shown under the date box, pickFrom/pickTo = dates being picked
  const [showCal, setShowCal] = useState(false);
  const [pickFrom, setPickFrom] = useState(null);
  const [pickTo, setPickTo] = useState(null);
  const toDate = (s) => (s ? dayjs(s).toDate() : null);

  useEffect(() => {
    api.get(`api/day-amount-transactions/summary?date=${today}`)
      .then((res) => setSummary(res?.data || null)).catch(() => {});
    api.get("api/account-names")
      .then((res) => { const d = res?.data?.data || res?.data || []; setAccountNames(Array.isArray(d) ? d : []); }).catch(() => {});
  }, [today]);

  useEffect(() => {
    if (!from || !to || from > to) return;
    let alive = true;
    api.get(`api/day-amount-transactions/summary?date=${to}&month_from=${from}`)
      .then((res) => { if (alive) setRange(res?.data?.this_month || null); }).catch(() => {});
    return () => { alive = false; };
  }, [from, to]);

  // account rows: names from the Account Names master, plus any account found in the totals
  const accountKeys = (() => {
    const keys = accountNames.map((a) => (a.account_name || "").trim().toUpperCase()).filter(Boolean);
    [summary?.today?.accounts, summary?.this_month?.accounts, range?.accounts].forEach((obj) => {
      Object.keys(obj || {}).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
    });
    return keys;
  })();
  const accLabel = (k) => {
    const a = accountNames.find((x) => (x.account_name || "").trim().toUpperCase() === k);
    return a ? a.account_name : k;
  };

  // ---------- styles ----------
  const line = '1px solid rgba(124,195,255,0.14)';
  const card = {
    border: '1px solid #2a6f9e', borderRadius: '10px', overflow: 'hidden',
    background: 'linear-gradient(180deg, #0d2a3d 0%, #081a26 100%)',
    boxShadow: '0 0 10px rgba(42,111,158,0.45)',
  };
  const head = { display: 'flex', background: '#0f3550', borderBottom: '1px solid #2a6f9e' };
  // Today column: numbers end right under the Today heading, with a gap before This Month
  const todayPr = 2.5;
  const hCell = { flex: 1, py: '5px', px: 1, fontSize: '16px', fontWeight: 'bold', color: '#ffffff' };
  const row = { display: 'flex', borderTop: line };
  const lCell = { flex: 1, py: '5px', px: 1, fontSize: '16px', color: '#dfe8f4' };
  const nCell = { flex: 1, py: '5px', px: 1, fontSize: '16px', color: '#ffffff', textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
  const totalRow = { ...row, bgcolor: 'rgba(255,186,0,0.08)' };
  const totalL = { ...lCell, fontWeight: 'bold', color: '#ffba00', textAlign: 'right' };
  const totalN = { ...nCell, fontWeight: 'bold', color: '#ffba00' };
  const accL = { ...lCell, fontWeight: 'bold', color: '#7cc3ff', textAlign: 'right' };
  const accN = { ...nCell, fontWeight: 'bold', color: '#7cc3ff' };

  return (
    <Box sx={{ minHeight: '100%', bgcolor: '#06151d', p: 1.5, boxSizing: 'border-box' }}>
      <Box sx={{ maxWidth: 420, mx: 'auto' }}>

        {/* Today | This Month */}
        <Box sx={{ ...card, mb: 1.5 }}>
          <Box sx={head}>
            <Typography sx={hCell}>Pay Mode</Typography>
            <Typography sx={{ ...hCell, textAlign: 'right', pr: todayPr }}>Today</Typography>
            <Typography sx={{ ...hCell, textAlign: 'right' }}>This Month</Typography>
          </Box>
          {MODES.map(([k, l]) => (
            <Box key={k} sx={row}>
              <Typography sx={lCell}>{l}</Typography>
              <Typography sx={{ ...nCell, pr: todayPr }}>{fmt(summary?.today?.[k])}</Typography>
              <Typography sx={nCell}>{fmt(summary?.this_month?.[k])}</Typography>
            </Box>
          ))}
          <Box sx={totalRow}>
            <Typography sx={totalL}>Total</Typography>
            <Typography sx={{ ...totalN, pr: todayPr }}>{fmt(summary?.today?.total)}</Typography>
            <Typography sx={totalN}>{fmt(summary?.this_month?.total)}</Typography>
          </Box>
          {accountKeys.map((k) => (
            <Box key={k} sx={row}>
              <Typography sx={accL}>{accLabel(k)}</Typography>
              <Typography sx={{ ...accN, pr: todayPr }}>{fmt(summary?.today?.accounts?.[k])}</Typography>
              <Typography sx={accN}>{fmt(summary?.this_month?.accounts?.[k])}</Typography>
            </Box>
          ))}
        </Box>

        {/* chosen date range (opens on yesterday) */}
        <Box sx={card}>
          {/* one box: from - to; tap it to pick both dates in one calendar */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: '8px', background: 'linear-gradient(180deg, #123f5e 0%, #0d2a3d 100%)', borderBottom: '1px solid #2a6f9e' }}>
            <Box onClick={() => { if (!showCal) { setPickFrom(toDate(from)); setPickTo(toDate(to)); } setShowCal((s) => !s); }}
              sx={{ flex: 1, height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.25, border: '1px solid #2a6f9e', borderRadius: '8px', bgcolor: '#0b2233', cursor: 'pointer' }}>
              <Typography sx={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff' }}>
                {dayjs(from).format("DD-MM-YYYY")} &nbsp;to&nbsp; {dayjs(to).format("DD-MM-YYYY")}
              </Typography>
              <EventIcon sx={{ color: '#7cc3ff' }} />
            </Box>
          </Box>
          {showCal && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 1, bgcolor: '#0d2a3d', borderBottom: '1px solid #2a6f9e', '& .react-datepicker': { fontSize: '14px' }, '& .react-datepicker__day': { width: '2.1rem', lineHeight: '2.1rem' }, '& .react-datepicker__day-name': { width: '2.1rem' } }}>
              <DatePicker inline selectsRange startDate={pickFrom} endDate={pickTo} maxDate={new Date()}
                onChange={([s, e]) => {
                  setPickFrom(s); setPickTo(e);
                  if (s && e) {
                    setFrom(dayjs(s).format("YYYY-MM-DD")); setTo(dayjs(e).format("YYYY-MM-DD")); setShowCal(false);
                  }
                }} />
            </Box>
          )}
          <Box sx={head}>
            <Typography sx={hCell}>Pay Mode</Typography>
            <Typography sx={{ ...hCell, textAlign: 'right' }}>Amount</Typography>
          </Box>
          {MODES.map(([k, l]) => (
            <Box key={k} sx={row}>
              <Typography sx={lCell}>{l}</Typography>
              <Typography sx={nCell}>{fmt(range?.[k])}</Typography>
            </Box>
          ))}
          <Box sx={totalRow}>
            <Typography sx={totalL}>Total</Typography>
            <Typography sx={totalN}>{fmt(range?.total)}</Typography>
          </Box>
          {accountKeys.map((k) => (
            <Box key={k} sx={row}>
              <Typography sx={accL}>{accLabel(k)}</Typography>
              <Typography sx={accN}>{fmt(range?.accounts?.[k])}</Typography>
            </Box>
          ))}
        </Box>

      </Box>
    </Box>
  );
}
