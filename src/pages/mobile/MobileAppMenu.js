import React, { useState } from "react";
import { Box } from "@mui/material";
import { useNavigate } from "react-router-dom";
import EventNoteIcon from "@mui/icons-material/EventNote";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import AssessmentIcon from "@mui/icons-material/Assessment";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import PaymentsIcon from "@mui/icons-material/Payments";
import SummarizeIcon from "@mui/icons-material/Summarize";

// Mobile App menu page (phone only): dark list, the chosen item gets a gold bar + glow that
// slides smoothly from item to item (uiverse "radio" style). Tap -> glow moves there -> page opens.
// Rows fade in one by one, the chosen row has a light sweep, icon + arrow light up gold.
// path = page the button opens (null = not built yet)
const ITEMS = [
  ["DAY SHEET", "/mobile-app/day-sheet", EventNoteIcon],
  ["INVOICE", "/mobile-app/invoice", ReceiptLongIcon],
  ["DAY AMOUNT TRANSACTION", "/mobile-app/day-transaction-list", CurrencyRupeeIcon],
  ["USER DATE WISE REPORT", "/mobile-app/user-date-wise-report", AssessmentIcon],
  ["CUSTOMER VISIT HISTORY", "/mobile-app/customer-visits", PersonSearchIcon],
  ["RESERVATION ADVANCE", "/mobile-app/reservation-advance", AccountBalanceWalletIcon],
  ["EXPENSES", "/mobile-app/expenses", PaymentsIcon],
  ["EXPENSES REPORT", "/mobile-app/expenses-report", SummarizeIcon, true], // 4th = superadmin only
];
const isSuperAdmin = () => (localStorage.getItem("role") || "").toLowerCase() === "superadmin";
const visibleItems = () => ITEMS.filter((it) => !it[3] || isSuperAdmin());
const ROW_H = 64;
const TOP = 44; // space for the "MENU" heading
// rows start below: container padding (8) + heading (TOP) + list margin (8)
const LIST_TOP = 8 + TOP + 8;
const KEY = "mobileMenuActive";
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
// glow move: goes a little past the row and springs back (small bounce)
const BOUNCE = "cubic-bezier(0.34, 1.45, 0.55, 1)";
const MOVE_MS = 550;
const GOLD = "#ffd166";

const readActive = () => {
  try { const n = parseInt(sessionStorage.getItem(KEY), 10); return n >= 0 && n < visibleItems().length ? n : 0; }
  catch (_) { return 0; }
};

const CSS = `
  @keyframes mamPulse { 0%,100% { opacity: 0.7; transform: translateY(-50%) scale(0.95); } 50% { opacity: 1; transform: translateY(-50%) scale(1.05); } }
  @keyframes mamIn { from { opacity: 0; transform: translateX(-18px); } to { opacity: 1; transform: none; } }
  @keyframes mamSweep { 0% { transform: translateX(-120%); } 60%,100% { transform: translateX(260%); } }
  @keyframes mamFloat { 0%,100% { transform: translate(0,0); } 50% { transform: translate(14px,-18px); } }
`;

export default function MobileAppMenu() {
  const navigate = useNavigate();
  const items = visibleItems();
  const [active, setActive] = useState(readActive);
  const choose = (i, path) => {
    setActive(i);
    try { sessionStorage.setItem(KEY, String(i)); } catch (_) { /* ignore */ }
    // let the glow finish sliding before the page changes
    // already chosen row: open at once; otherwise after the move + bounce
    if (path) setTimeout(() => navigate(path), i === active ? 150 : MOVE_MS + 80);
  };

  return (
    <Box sx={{
      minHeight: '100%', p: 2.5, boxSizing: 'border-box', position: 'relative', overflow: 'hidden',
      background: 'radial-gradient(120% 60% at 0% 0%, #1a1408 0%, #080808 55%), #080808',
    }}>
      {/* faint floating gold light in the background */}
      <Box sx={{
        position: 'absolute', right: -60, bottom: 60, width: 220, height: 220, borderRadius: '50%', pointerEvents: 'none',
        background: 'radial-gradient(circle, rgba(255,190,60,0.10) 0%, rgba(255,190,60,0) 70%)',
        animation: 'mamFloat 9s ease-in-out infinite',
      }} />

      <Box sx={{ maxWidth: 400, mx: 'auto', pt: 1, position: 'relative' }}>
        <Box sx={{ height: TOP, display: 'flex', alignItems: 'center', gap: 1.2, pl: 0.5, animation: 'mamIn 0.5s ease both' }}>
          <Box sx={{ width: 18, height: 2, bgcolor: GOLD, boxShadow: `0 0 8px ${GOLD}` }} />
          <Box sx={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, letterSpacing: '4px', fontWeight: 600 }}>MENU</Box>
        </Box>

        {/* thin track on the left */}
        <Box sx={{ position: 'absolute', left: 0, top: LIST_TOP, height: ROW_H * items.length, width: '1px',
          background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.12) 15%, rgba(255,255,255,0.12) 85%, rgba(255,255,255,0) 100%)' }} />

        {/* sliding gold glow */}
        <Box sx={{
          position: 'absolute', left: 0, right: 0, top: LIST_TOP, height: ROW_H, pointerEvents: 'none', overflow: 'visible',
          transform: `translateY(${active * ROW_H}px)`, transition: `transform ${MOVE_MS}ms ${BOUNCE}`, willChange: 'transform',
        }}>
          <Box sx={{
            position: 'absolute', left: -34, top: '50%', width: 100, height: 100,
            background: 'radial-gradient(circle, rgba(255,200,60,0.38) 0%, rgba(255,200,60,0) 70%)',
            filter: 'blur(6px)', animation: 'mamPulse 2.6s ease-in-out infinite',
          }} />
          <Box sx={{
            position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '0 10px 10px 0',
            background: 'linear-gradient(90deg, rgba(255,204,77,0.18) 0%, rgba(255,204,77,0.06) 50%, rgba(255,204,77,0) 90%)',
          }}>
            {/* light sweep across the chosen row */}
            <Box sx={{
              position: 'absolute', top: 0, bottom: 0, width: '35%',
              background: 'linear-gradient(100deg, rgba(255,230,160,0) 0%, rgba(255,230,160,0.12) 50%, rgba(255,230,160,0) 100%)',
              animation: 'mamSweep 3.2s ease-in-out infinite',
            }} />
          </Box>
          <Box sx={{
            position: 'absolute', left: 0, top: 8, bottom: 8, width: '3px', borderRadius: '2px',
            background: 'linear-gradient(180deg, #fff1b8, #f5b82e)',
            boxShadow: '0 0 10px #f5c542, 0 0 24px rgba(245,197,66,0.65)',
          }} />
        </Box>

        <Box sx={{ mt: 1 }}>
          {items.map(([text, path, Icon], i) => {
            const on = i === active;
            return (
              <Box key={text} role="button" tabIndex={0}
                onClick={() => choose(i, path)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') choose(i, path); }}
                sx={{
                  position: 'relative', height: ROW_H, display: 'flex', alignItems: 'center', gap: 1.8, pl: 2.5, pr: 1.5,
                  cursor: 'pointer', userSelect: 'none', WebkitTapHighlightColor: 'transparent', outline: 'none',
                  animation: `mamIn 0.5s ${EASE} both`, animationDelay: `${0.08 + i * 0.07}s`,
                  // hair line between rows
                  '&:not(:last-of-type)::after': {
                    content: '""', position: 'absolute', left: 20, right: 12, bottom: 0, height: '1px',
                    background: 'linear-gradient(90deg, rgba(255,255,255,0.06), rgba(255,255,255,0))',
                  },
                  '&:active .mam-row': { transform: 'scale(0.98)' },
                }}>
                <Box className="mam-row" sx={{
                  display: 'flex', alignItems: 'center', gap: 1.8, flex: 1, minWidth: 0,
                  transform: on ? 'translateX(6px)' : 'none', transition: `transform 0.5s ${EASE}`,
                }}>
                  {/* icon chip */}
                  <Box sx={{
                    width: 34, height: 34, borderRadius: '10px', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: `1px solid ${on ? 'rgba(255,209,102,0.55)' : 'rgba(255,255,255,0.08)'}`,
                    background: on ? 'linear-gradient(145deg, rgba(255,209,102,0.22), rgba(255,209,102,0.04))' : 'rgba(255,255,255,0.03)',
                    boxShadow: on ? '0 0 14px rgba(255,209,102,0.35)' : 'none',
                    color: on ? GOLD : 'rgba(255,255,255,0.45)',
                    transition: `all 0.45s ${EASE}`,
                  }}>
                    <Icon sx={{ fontSize: 19 }} />
                  </Box>
                  <Box sx={{
                    flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    fontSize: on ? '16px' : '14.5px', fontWeight: on ? 700 : 500, letterSpacing: '1px',
                    color: on ? GOLD : 'rgba(255,255,255,0.58)',
                    textShadow: on ? '0 0 12px rgba(255,209,102,0.45)' : 'none',
                    transition: `color 0.45s ${EASE}, font-size 0.45s ${EASE}, text-shadow 0.45s ${EASE}`,
                  }}>
                    {text}
                  </Box>
                </Box>
                <ChevronRightIcon sx={{
                  fontSize: 22, flexShrink: 0,
                  color: on ? GOLD : 'rgba(255,255,255,0.18)',
                  opacity: path ? 1 : 0.4,
                  transform: on ? 'translateX(2px)' : 'translateX(-4px)',
                  transition: `all 0.45s ${EASE}`,
                }} />
              </Box>
            );
          })}
        </Box>
      </Box>
      <style>{CSS}</style>    </Box>
  );
}
