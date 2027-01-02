import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem, Checkbox, CircularProgress
} from "@mui/material";
import dayjs from "dayjs";
import API from "../../API/API";
import { colorBtn } from "./mobileButton";

const api = new API();

// Mobile Check Out page (design: two-column amount cards, room card, date/time card)
export default function MobileCheckoutForm({
  formData,
  setFormData,
  fetchedCheckinTime,
  isScheduledCheckoutPassed,
  formatTime12h,
  handleOpenVisitingHistory,
  handleOpenTimeModal,
  setTariffModalOpen,
  setNewTariff,
  handleAutoCalc,
  setHistoryOpen,
  handleOpenServiceHistory,
  bevPendingTotal = 0,
  openBevHistory,
  openSettlementModal,
  handleCreditToggle,
  handleCheckout,
  handleDummyCheckout,
  saveAdminUpdate,
  isCredited,
  paymentModes,
  onClose,
  navigate,
  saving = false
}) {
  // "checkout" = Check Out page, "tariff" = Tariff Chang Booking List page (GST / credit / admin charges)
  const [tab, setTab] = useState("checkout");

  // Visible screen height in px (older phone browsers don't know 100dvh, and 100vh includes the address bar)
  const [screenH, setScreenH] = useState(typeof window !== "undefined" ? window.innerHeight : 0);
  useEffect(() => {
    const onResize = () => setScreenH(window.innerHeight);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  // Tall phones: the spare height is shared out as a few px more on every input box and every gap
  // (instead of one big empty gap between the cards). Measured on screen, up to +10px each.
  const contentRef = useRef(null);
  const ckZoomRef = useRef(1);
  const [bonus, setBonus] = useState(0);
  // screen size changed: start again from the base sizes and re-measure
  useEffect(() => { setBonus(0); }, [screenH]);
  useLayoutEffect(() => {
    const el = contentRef.current;
    // page already shrunk to fit a short phone: no extra growth
    if (!el || tab !== "checkout" || ckZoomRef.current !== 1) return;
    const used = Array.from(el.children).reduce((s, c) => {
      const cs = window.getComputedStyle(c);
      return s + c.offsetHeight + parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0);
    }, 0);
    const free = el.clientHeight - used;
    // 14 growing parts: 4 amount inputs + 4 gaps, 2 date inputs + 2 gaps, room card top + bottom padding
    const next = Math.max(0, Math.min(10, bonus + free / 14));
    if (Math.abs(next - bonus) >= 0.5) setBonus(Math.round(next * 2) / 2);
  }, [screenH, bonus, tab]);
  const b = tab === "checkout" ? bonus : 0;

  // Check Out tab on a short phone: shrink the page (down to 75%) so it fits without scrolling
  const [ckZoom, setCkZoom] = useState(1);
  ckZoomRef.current = ckZoom;
  useEffect(() => { setCkZoom(1); }, [screenH, tab]);
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || tab !== "checkout" || bonus !== 0 || ckZoom !== 1) return;
    const natural = Array.from(el.children).reduce((s, c) => {
      const cs = window.getComputedStyle(c);
      return s + c.offsetHeight + parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0);
    }, 0);
    const avail = window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - 12;
    if (natural > avail + 1) setCkZoom(Math.max(0.75, Math.floor((avail / natural) * 100) / 100));
  }, [tab, bonus, ckZoom, screenH]);
  // Booking List tab fits any phone: spare height is spread between the blocks,
  // and on a short phone the whole page is shrunk (down to 75%) so it fits without scrolling
  const bookRef = useRef(null);
  const [bookZoom, setBookZoom] = useState(1);
  useEffect(() => { setBookZoom(1); }, [screenH, tab]);
  useLayoutEffect(() => {
    const inner = bookRef.current, outer = contentRef.current;
    if (tab !== "booking" || !inner || !outer || bookZoom !== 1) return;
    // room left on the screen below the tab bar (page bottom padding 12px)
    const natural = inner.offsetHeight, avail = window.innerHeight - (outer.getBoundingClientRect().top + window.scrollY) - 12;
    if (natural > avail + 1) setBookZoom(Math.max(0.75, Math.floor((avail / natural) * 100) / 100));
  }, [tab, bookZoom, screenH]);

  // Booking List tab: the reservation this check-in came from (booking user, persons, rooms, booked times)
  const [resv, setResv] = useState(null);
  useEffect(() => {
    if (!formData.reservation_id) return;
    let alive = true;
    api.get(`api/reservations/${formData.reservation_id}`)
      .then((res) => { if (alive) setResv(res?.data?.data || res?.data || null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [formData.reservation_id]);

  // Re-fit after the page data arrives (first open measures before the data / fonts are ready)
  // and once more a moment later, so the first view matches what you get after switching tabs.
  const [fitTick, setFitTick] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setFitTick(n => n + 1), 400);
    const t2 = setTimeout(() => setFitTick(n => n + 1), 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  useEffect(() => {
    setBonus(0); setCkZoom(1); setBookZoom(1);
  }, [fitTick, resv, formData.id, formData.status, formData.balance_amt, formData.company_name]);
  // three tabs; the new page slides in from the side of the tab that was tapped
  const TABS = [["checkout", "Check Out"], ["tariff", "Tariff Change"], ["booking", "Booking List"]];
  const tabIdx = (k) => TABS.findIndex(([key]) => key === k);
  const [slideDir, setSlideDir] = useState('left');
  const goTab = (key) => {
    if (key === tab) return;
    setSlideDir(tabIdx(key) > tabIdx(tab) ? 'right' : 'left');
    setTab(key);
  };

  // ---------- styles ----------
  const pageBg = '#06151d';
  // Border that is bright in the middle of every side and fades dull towards the corners:
  // fill on padding-box + a centred radial gradient on border-box (edge middles ~70%, corners 100%)
  const edgeGlow = (bright, dull) => `radial-gradient(ellipse at 50% 50%, ${bright} 0%, ${bright} 62%, ${dull} 100%) border-box`;
  const card = {
    background: `linear-gradient(#081a23, #081a23) padding-box, ${edgeGlow('#1d5680', '#08263a')}`,
    border: '2px solid transparent',
    borderRadius: '3px',
    boxShadow: '0 0 4px rgba(10,84,131,0.45)',
  };
  const label = { fontSize: '12px', color: '#dfe8f4', mb: '3px', lineHeight: 1.2, textShadow: '0 1px 2px rgba(0,0,0,0.8)' };
  const labelRow = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '16px', mb: '3px' };
  const historyLink = { fontSize: '11px', color: '#ff4f8b', cursor: 'pointer', mb: '3px' };
  const inputSx = {
    // dark navy field: lighter steel band in the middle, dark edges, glossy top + shaded bottom
    background: [
      'linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.35) 100%) padding-box',
      'linear-gradient(90deg, #070b16 0%, #161d2c 28%, #262e3e 50%, #161d2c 72%, #070b16 100%) padding-box',
      edgeGlow('#4a9fd8', '#1a5a85'),
    ].join(', '),
    border: '1.5px solid transparent',
    borderRadius: '3px',
    boxShadow: '0 0 5px rgba(124,195,255,0.35), inset 0 0 6px rgba(0,0,0,0.9)',
    boxSizing: 'border-box',
    height: `${40 + b}px`,
    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '& .MuiOutlinedInput-root': { height: `${37 + b}px`, borderRadius: '3px', background: 'transparent' },
    '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': {
      padding: '4px 10px', color: '#f4f2ff !important', WebkitTextFillColor: '#f4f2ff !important',
      fontSize: '16px', fontWeight: 'bold', textAlign: 'right', textShadow: '0 0 4px rgba(180,170,255,0.35)',
    },
    '& .MuiSelect-select': { padding: '4px 6px !important', fontSize: '13px !important', fontWeight: 'bold', color: '#ffffff !important', textAlign: 'center' },
    '& .MuiSvgIcon-root': { color: '#8faac8' },
  };
  const smallBox = { ...inputSx, '& .MuiSelect-select': { padding: '4px 0px !important', fontSize: '15px !important', fontWeight: 'bold', color: '#ffffff !important', textAlign: 'center' } };
  // the mobile pages' glass button, filling its own cell
  const cellBtn = (c, h = '40px') => ({
    ...colorBtn(c, h), flex: '0 1 auto', width: '100%', px: 1, lineHeight: 1,
    '& .MuiButton-startIcon': { m: 0, mr: '7px', display: 'flex', alignItems: 'center' },
    '& .MuiButton-startIcon svg': { fontSize: '17px', color: '#ffffff', display: 'block' },
  });
  const checkoutBtn = cellBtn('#00be0d');
  const closeBtn = cellBtn('#ff0000');
  const creditBtn = cellBtn('#ff5e06');
  const settleBtn = cellBtn('#0eceff');
  const timeBtn = cellBtn('#b18721', '36px');
  const btnSpinner = <CircularProgress size={14} thickness={5} sx={{ color: '#cccccc' }} />;

  // ---------- role / company ----------
  const userRole = (localStorage.getItem("role") || "").toLowerCase();
  const isUser = userRole === 'user';
  const isAdminOrSuperAdmin = !isUser;
  // Deadline = booking's scheduled check-out (shared with the desktop form)
  const isCheckoutTimePassed = isScheduledCheckoutPassed ? isScheduledCheckoutPassed() : false;

  const compNorm = (formData.company_name || '').toUpperCase().replace(/[\s-]/g, "");
  const isCorporate = compNorm && !["WALKIN", "OTAWALKIN", "HOUSEGUEST"].includes(compNorm);
  const hasCreditCompany = !!(formData.credit_company || "").trim();
  const showCredit = !isUser && (isCorporate || hasCreditCompany);

  const money = (v) => (parseFloat(v || 0) || 0).toFixed(2);
  const balanceValue = parseFloat(formData.credit) > 0 ? money(formData.credit) : money(formData.balance_amt);

  // "HH:mm:ss" or "hh:mm AM" -> { h: "hh", m: "mm", a: "AM" }
  const splitTime = (t) => {
    if (!t) return { h: "", m: "", a: "" };
    const s = String(t).trim().toUpperCase();
    const ap = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/);
    if (ap) return { h: ap[1].padStart(2, '0'), m: ap[2], a: ap[3] };
    const d = dayjs(`2024-01-01T${s.length === 5 ? s + ':00' : s}`);
    return d.isValid() ? { h: d.format("hh"), m: d.format("mm"), a: d.format("A") } : { h: "", m: "", a: "" };
  };
  const inT = splitTime(formData.check_in_time);
  const outT = splitTime(formData.check_out_time || "12:00:00");

  const setOutTime = (part, val) => {
    const cur = { ...outT, [part]: val };
    const h = cur.h || "12", m = cur.m || "00", a = cur.a || "AM";
    const h24 = a === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
    setFormData(p => ({ ...p, check_out_time: `${String(h24).padStart(2, '0')}:${m}:00` }));
  };

  const payModeValue = (() => {
    if (isCredited) return "CREDIT";
    if (formData.payment_status === "PAID") return isCorporate ? "CREDIT" : "CLEAR";
    if (parseFloat(formData.balance_amt) === 0) return "CLEAR";
    if (parseFloat(formData.balance_amt) < 0) return "REFUND";
    return formData.pay_mode || "";
  })();

  // field / timeBoxes are called as functions, not used as <Field> / <TimeBoxes>: a component made inside this page is
  // new on every render, so React threw the boxes away and built them again after every dropdown choice
  const field = ({ title, value, onHistory, color }) => (
    <Box sx={{ mb: `${16 + b}px` }}>
      <Box sx={labelRow}>
        <Typography sx={{ ...label, mb: 0 }}>{title}</Typography>
        {onHistory && <Typography onClick={onHistory} sx={{ ...historyLink, mb: 0 }}>History</Typography>}
      </Box>
      <TextField fullWidth size="small" value={value} disabled
        sx={color ? { ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], color: `${color} !important`, WebkitTextFillColor: `${color} !important` } } : inputSx} />
    </Box>
  );

  const timeColon = { color: '#ffffff', fontSize: '14px', fontWeight: 'bold', lineHeight: 1, mx: '-1px' };

  const timeBoxes = ({ t, editable }) => (
    <Box sx={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
      {editable ? (
        <>
          <Select size="small" value={t.h || "12"} onChange={(e) => setOutTime('h', e.target.value)} IconComponent={() => null} sx={{ ...smallBox, flex: 1.3, minWidth: 0 }}>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(h => <MenuItem key={h} value={h} sx={{ fontSize: '12px' }}>{h}</MenuItem>)}
          </Select>
          <Typography sx={timeColon}>:</Typography>
          <Select size="small" value={t.m || "00"} onChange={(e) => setOutTime('m', e.target.value)} IconComponent={() => null} sx={{ ...smallBox, flex: 1.3, minWidth: 0 }}>
            {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(m => <MenuItem key={m} value={m} sx={{ fontSize: '12px' }}>{m}</MenuItem>)}
          </Select>
          <Select size="small" value={t.a || "AM"} onChange={(e) => setOutTime('a', e.target.value)} IconComponent={() => null} sx={{ ...smallBox, flex: 1, minWidth: 0 }}>
            <MenuItem value="AM" sx={{ fontSize: '12px' }}>AM</MenuItem>
            <MenuItem value="PM" sx={{ fontSize: '12px' }}>PM</MenuItem>
          </Select>
        </>
      ) : (
        <>
          <TextField size="small" value={t.h} disabled sx={{ ...smallBox, flex: 1.3, minWidth: 0, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], padding: '4px 0', fontSize: '15px', textAlign: 'center' } }} />
          <Typography sx={timeColon}>:</Typography>
          <TextField size="small" value={t.m} disabled sx={{ ...smallBox, flex: 1.3, minWidth: 0, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], padding: '4px 0', fontSize: '15px', textAlign: 'center' } }} />
          <TextField size="small" value={t.a} disabled sx={{ ...smallBox, flex: 1, minWidth: 0, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], padding: '4px 0', fontSize: '15px', textAlign: 'center' } }} />
        </>
      )}
    </Box>
  );

  const fmtDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");

  return (
    <Box sx={{ width: '100%', minHeight: screenH ? `${screenH}px` : '100vh', bgcolor: pageBg, color: '#e0e6f0', p: 1, pb: 1.5, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ width: '100%', maxWidth: '400px', mx: 'auto', flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Top tab bar */}
        <Box sx={{ ...card, position: 'relative', display: 'flex', alignItems: 'center', p: '4px', mb: 1, borderRadius: 0, overflow: 'hidden' }}>
          {/* green pill that slides under the active tab */}
          <Box sx={{
            position: 'absolute', top: '4px', bottom: '4px', width: 'calc((100% - 8px) / 3)',
            left: `calc(4px + (100% - 8px) / 3 * ${tabIdx(tab)})`,
            background: 'linear-gradient(180deg, #9ae8b6 0%, #6fcf92 100%)', borderRadius: 0,
            boxShadow: '0 0 10px rgba(127,217,160,0.55), inset 0 1px 0 rgba(255,255,255,0.45)',
            transition: 'left 0.35s cubic-bezier(0.65, 0, 0.35, 1)',
          }} />
          {TABS.map(([key, text]) => (
            <Box key={key} onClick={() => goTab(key)} sx={{
              flex: 1, position: 'relative', zIndex: 1, textAlign: 'center', cursor: 'pointer', py: '10px',
              fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap', userSelect: 'none',
              color: tab === key ? '#0a2a17' : '#c9d6e6',
              transition: 'color 0.3s ease, transform 0.15s ease',
              '&:active': { transform: 'scale(0.96)' },
            }}>
              {text}
            </Box>
          ))}
        </Box>

        {/* page content slides in from the side of the tab that was chosen */}
        <Box key={tab} ref={contentRef} sx={{
          // shrunk page: no stretching / spreading, so no big gaps (some browsers grow a zoomed box)
          flex: (tab === "checkout" && ckZoom < 1) ? '0 0 auto' : 1, display: 'flex', flexDirection: 'column', zoom: tab === "checkout" ? ckZoom : 1,
          // checkout page: any spare screen height goes evenly between the three blocks (fields keep fixed spacing)
          justifyContent: (tab === "checkout" && ckZoom === 1) ? 'space-between' : 'flex-start',
          animation: `${slideDir === 'left' ? 'mcoInLeft' : 'mcoInRight'} 0.38s cubic-bezier(0.22, 1, 0.36, 1)`,
          '@keyframes mcoInLeft': { from: { opacity: 0, transform: 'translateX(-24px)' }, to: { opacity: 1, transform: 'none' } },
          '@keyframes mcoInRight': { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'none' } },
        }}>
        {tab === "checkout" && (<>
        {/* Amount cards */}
        <Box sx={{ display: 'flex', gap: 1.5, mb: 1 }}>
          <Box sx={{ ...card, flex: 1, px: 1.5, pt: 1.5, pb: 1.5 }}>
            {field({ title: "Total Gross", value: money(formData.total_gross) })}
            {field({ title: "Advance", value: money(formData.advance_amt), onHistory: () => setHistoryOpen(true) })}
            {field({ title: "Balance", value: balanceValue, color: "#ffba00" })}
            <Box sx={{ mb: `${16 + b}px` }}>
              <Box sx={labelRow}><Typography sx={{ ...label, mb: 0 }}>Payment Mode</Typography></Box>
              <Select
                fullWidth size="small" value={payModeValue}
                sx={{ ...inputSx, '& .MuiSelect-select, & .MuiSelect-select.Mui-disabled, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiSelect-select'], textAlign: 'center !important', paddingRight: '6px !important', WebkitTextFillColor: '#ffffff !important' } }}
                onChange={(e) => setFormData(p => ({ ...p, pay_mode: e.target.value }))}
                disabled={formData.payment_status === "PAID" || parseFloat(formData.balance_amt) <= 0 || isCredited}
                displayEmpty
              >
                <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT</em></MenuItem>
                {(() => {
                  if (isCredited) return <MenuItem value="CREDIT" sx={{ fontSize: '13px' }}>CREDIT</MenuItem>;
                  if (formData.payment_status === "PAID") {
                    return isCorporate ? <MenuItem value="CREDIT" sx={{ fontSize: '13px' }}>CREDIT</MenuItem> : <MenuItem value="CLEAR" sx={{ fontSize: '13px' }}>CLEAR</MenuItem>;
                  }
                  if (parseFloat(formData.balance_amt) === 0) return <MenuItem value="CLEAR" sx={{ fontSize: '13px' }}>CLEAR</MenuItem>;
                  if (parseFloat(formData.balance_amt) < 0) return <MenuItem value="REFUND" sx={{ fontSize: '13px' }}>REFUND</MenuItem>;
                  return (paymentModes || []).map((m, idx) => {
                    const val = (m.mode_name || m.name || (typeof m === 'string' ? m : ""))?.toUpperCase();
                    return val ? <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem> : null;
                  });
                })()}
              </Select>
            </Box>
            {showCredit && (
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Button onClick={handleCreditToggle} sx={{ ...creditBtn, width: '72%' }}>
                  {isCredited ? "Cancel Credit" : "Credit"}
                </Button>
              </Box>
            )}
          </Box>

          <Box sx={{ ...card, flex: 1, px: 1.5, pt: 1.5, pb: 1.5 }}>
            {field({ title: "Beverages", value: money(bevPendingTotal), onHistory: openBevHistory })}
            {field({ title: "Additional", value: money(formData.total_service_charges) })}
            {field({ title: "Total Payment", value: money(formData.total_service_paid), onHistory: handleOpenServiceHistory })}
            {field({ title: "Balance Amount", value: money(formData.total_service_balance), color: "#ffba00" })}
            {!isUser && (
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Button onClick={openSettlementModal} sx={{ ...settleBtn, width: '72%' }}>Settlement</Button>
              </Box>
            )}
          </Box>
        </Box>

        {/* Room card: Close | Room No | Check Out */}
        <Box sx={{ ...card, display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: `${6 + b}px`, mb: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Button onClick={() => onClose ? onClose() : navigate("/room-master")} sx={closeBtn}>Close</Button>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '64px' }}>
            <Typography sx={{ fontSize: '12px', fontWeight: 'bold', color: '#a8c4ec', mb: '2px' }}>Room No</Typography>
            <Box sx={{ background: 'radial-gradient(ellipse at 50% 40%, #ff3b3b 0%, #d11414 55%, #8e0606 100%)', border: '1px solid #ff6a6a', borderRadius: '4px', px: 1, py: '1px', minWidth: '52px', textAlign: 'center', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3), 0 0 8px rgba(224,27,27,0.6)' }}>
              <Typography sx={{ fontSize: '24px', fontWeight: 900, color: '#ffffff', lineHeight: 1.15, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>{formData.room_number || "---"}</Typography>
            </Box>
            <Typography sx={{ fontSize: '14px', fontWeight: 'bold', color: '#a8c4ec', mt: '3px', textTransform: 'capitalize' }}>
              {String(formData.company_name || "").toLowerCase()}
            </Typography>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Button
              onClick={isUser && isCheckoutTimePassed ? handleDummyCheckout : handleCheckout}
              disabled={saving}
              startIcon={saving ? btnSpinner : null}
              sx={checkoutBtn}
            >
              {saving ? "Wait..." : "Check Out"}
            </Button>
          </Box>
        </Box>

        {/* Date / Time card */}
        <Box sx={{ ...card, px: 1.5, pt: 1.2, pb: 1.2, mb: 1 }}>
          <Box sx={{ display: 'flex', gap: 1.5, mb: `${10 + b}px` }}>
            <Box sx={{ flex: 0.78, minWidth: 0 }}>
              <Typography sx={label}>Check In Date</Typography>
              <TextField fullWidth size="small" value={fmtDate(formData.check_in_date)} disabled
                sx={{ ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], fontSize: '15px', textAlign: 'center', padding: '4px 4px' } }} />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={label}>Check In Date Time</Typography>
                {resv?.check_in_time && (
                  <Typography sx={{ fontSize: '9px', color: '#ffeb3b', mb: '4px', whiteSpace: 'nowrap' }}>
                    {dayjs(`2000-01-01 ${resv.check_in_time}`).format("hh:mm A")}
                  </Typography>
                )}
              </Box>
              {timeBoxes({ t: inT, editable: false })}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5, mb: `${10 + b}px` }}>
            <Box sx={{ flex: 0.78, minWidth: 0 }}>
              <Typography sx={label}>Check Out Date</Typography>
              <TextField fullWidth size="small" value={fmtDate(formData.check_out_date)} disabled
                sx={{ ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], fontSize: '15px', textAlign: 'center', padding: '4px 4px' } }} />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={label}>Check Out Date Time</Typography>
                {resv?.check_out_time ? (
                  <Typography sx={{ fontSize: '9px', color: '#ffeb3b', mb: '4px', whiteSpace: 'nowrap' }}>{dayjs(`2000-01-01 ${resv.check_out_time}`).format("hh:mm A")}</Typography>
                ) : fetchedCheckinTime && formatTime12h && (
                  <Typography sx={{ fontSize: '9px', color: '#ffeb3b', mb: '4px' }}>{formatTime12h(fetchedCheckinTime)}</Typography>
                )}
              </Box>
              {timeBoxes({ t: outT, editable: !isUser })}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'center' }}>
            <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5 }}>
              <Typography sx={{ fontSize: '12px', color: '#e6edf7' }}>Today Date</Typography>
              <Checkbox
                size="small"
                checked={formData.check_out_date === dayjs().format("YYYY-MM-DD")}
                onChange={(e) => {
                  if (e.target.checked) setFormData(p => ({ ...p, check_out_date: dayjs().format("YYYY-MM-DD") }));
                  else if (formData.original_check_out_date) setFormData(p => ({ ...p, check_out_date: formData.original_check_out_date }));
                }}
                sx={{ color: '#4f8fe8', p: 0.3, '&.Mui-checked': { color: '#4f8fe8' } }}
              />
            </Box>
            <Box sx={{ flex: 1 }}>
              {isAdminOrSuperAdmin && (
                <Button onClick={handleOpenTimeModal} sx={timeBtn}>
                  Ch-Out Time Update
                </Button>
              )}
            </Box>
          </Box>
        </Box>

        </>)}

        {tab === "tariff" && (<>
        {/* Tariff Change Booking List page: charges, GST / credit, booking info */}
        <Box sx={{ ...card, p: 1.5, mb: 1.5 }}>
          {isAdminOrSuperAdmin && (<>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 50px 1fr', columnGap: 1, mb: 1.2 }}>
              <Box>
                <Typography sx={label}>Room Charges</Typography>
                <TextField fullWidth size="small" value={formData.room_charges} onChange={(e) => {
                  let val = e.target.value.replace(/[^0-9.]/g, '');
                  const parts = val.split('.');
                  if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
                  setFormData(p => ({ ...p, room_charges: val }));
                  handleAutoCalc(formData.include_tax, val, formData.no_of_nights);
                }} sx={inputSx} />
              </Box>
              <Box>
                <Typography sx={label}>Nights</Typography>
                <TextField fullWidth size="small" value={formData.no_of_nights} onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  setFormData(p => ({ ...p, no_of_nights: val }));
                  handleAutoCalc(formData.include_tax, formData.room_charges, val);
                }} sx={{ ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], textAlign: 'center' } }} />
              </Box>
              <Box>
                <Typography sx={label}>Total Charges</Typography>
                <TextField fullWidth size="small" value={formData.total_charges} disabled sx={inputSx} />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 50px 1fr', columnGap: 1, mb: 1.2 }}>
              <Box sx={{ gridColumn: 3 }}>
                <Typography sx={label}>Tax</Typography>
                <TextField fullWidth size="small" value={formData.total_tax} disabled sx={inputSx} />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 50px 1fr', columnGap: 1, alignItems: 'end', mb: 1.5 }}>
              <Box sx={{ gridColumn: '1 / 3', display: 'flex', alignItems: 'center', gap: '6px', height: `${40 + b}px` }}>
                <Button onClick={saveAdminUpdate} disabled={saving} startIcon={saving ? btnSpinner : null}
                  sx={{ ...cellBtn('#0eceff', '34px'), width: '96px', px: 2 }}>Update</Button>
                <Typography sx={{ fontSize: '11px', color: '#e6edf7', whiteSpace: 'nowrap', ml: 'auto' }}>Include Tax</Typography>
                <Checkbox
                  size="small"
                  checked={!!formData.include_tax}
                  onChange={(e) => {
                    setFormData(p => ({ ...p, include_tax: e.target.checked }));
                    handleAutoCalc(e.target.checked, formData.room_charges, formData.no_of_nights);
                  }}
                  sx={{ color: '#4f8fe8', p: 0, '&.Mui-checked': { color: '#4f8fe8' } }}
                />
              </Box>
              <Box sx={{ gridColumn: 3 }}>
                <Typography sx={label}>Total Gross</Typography>
                <TextField fullWidth size="small" value={money(formData.total_gross)} disabled
                  sx={{ ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], color: '#ffba00 !important', WebkitTextFillColor: '#ffba00 !important' } }} />
              </Box>
            </Box>
          </>)}

          <Box sx={{ mb: 1.2 }}>
            <Typography sx={label}>Guest GST Company Name</Typography>
            <TextField fullWidth size="small" value={formData.cust_gst_company || ""} onChange={(e) => setFormData(p => ({ ...p, cust_gst_company: e.target.value.toUpperCase() }))}
              sx={{ ...inputSx, '& .MuiInputBase-input': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], fontSize: '13px', textAlign: 'left' } }} />
          </Box>
          <Box sx={{ mb: 1.2 }}>
            <Typography sx={label}>Guest GST No</Typography>
            <TextField fullWidth size="small" value={formData.customer_gst_no || ""} onChange={(e) => setFormData(p => ({ ...p, customer_gst_no: e.target.value.toUpperCase() }))}
              sx={{ ...inputSx, '& .MuiInputBase-input': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], fontSize: '13px', textAlign: 'left' } }} />
          </Box>
          <Box>
            <Typography sx={label}>Credit Company / Credit Name</Typography>
            <TextField fullWidth size="small" disabled={isUser} value={formData.credit_company || ""} onChange={(e) => setFormData(p => ({ ...p, credit_company: e.target.value.toUpperCase() }))}
              sx={{ ...inputSx, '& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled': { ...inputSx['& .MuiInputBase-input, & .MuiInputBase-input.Mui-disabled'], fontSize: '13px', textAlign: 'left' } }} />
          </Box>
        </Box>

        {/* booking info card (same data as the desktop info panel) */}
        <Box sx={{ ...card, p: 1.5 }}>
          <Box sx={{ mb: 1.2 }}>
            <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Company Name</Typography>
            <Typography sx={{ fontSize: '13px', color: '#ffffff', fontWeight: 'bold', textTransform: 'uppercase' }}>{formData.company_name || "N/A"}</Typography>
            <Typography sx={{ fontSize: '12px', color: '#00e5ff', wordBreak: 'break-all' }}>{formData.booking_id || "N/A"}</Typography>
          </Box>
          <Box sx={{ mb: 1.2 }}>
            <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Guest Name</Typography>
            <Typography sx={{ fontSize: '13px', color: '#ffffff', fontWeight: 'bold', textTransform: 'uppercase' }}>{formData.booking_guest_name || "N/A"}</Typography>
            <Typography sx={{ fontSize: '12px', color: '#00e5ff', textTransform: 'uppercase' }}>{formData.check_in_guest_name || "N/A"}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Phone Number</Typography>
              <Typography sx={{ fontSize: '13px', color: '#ffffff', fontWeight: 'bold' }}>{formData.booking_phone_no || "N/A"}</Typography>
              <Typography sx={{ fontSize: '12px', color: '#00e5ff' }}>{formData.guest_phone_no || "N/A"}</Typography>
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>Booking Type</Typography>
              <Typography sx={{ fontSize: '13px', color: '#ffffff', fontWeight: 'bold', textTransform: 'uppercase' }}>{formData.room_type || "N/A"}</Typography>
              <Typography sx={{ fontSize: '12px', color: '#00e5ff', textTransform: 'uppercase' }}>{formData.booking_type || "N/A"}</Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, mt: 1.2, pt: 1, borderTop: '1px solid rgba(124,195,255,0.15)' }}>
            <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Next Invoice No:</Typography>
            <Typography sx={{ fontSize: '12px', color: '#ffb300', fontWeight: 'bold' }}>
              {formData.invoice_no || formData.next_invoice_no || "---"}
            </Typography>
          </Box>
        </Box>
        </>)}

        {tab === "booking" && (() => {
          const t12 = (v) => { if (!v) return ""; const d = dayjs(`2000-01-01 ${v}`); return d.isValid() ? d.format("hh:mm A") : v; };
          const dt = (d, tm) => `${d ? dayjs(d).format("DD-MM-YYYY") : "--"} ${t12(tm)}`.trim();
          const st = String(formData.status || "").toUpperCase();
          const statusText = st.includes("OUT") ? "Check-Out" : st.includes("IN") ? "Check-In" : (formData.status || "--");
          const head = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1.5, py: '3px',
            background: 'linear-gradient(180deg, #1170b0 0%, #0a5483 100%)', borderRadius: '3px 3px 0 0' };
          const headTitle = { fontSize: '12px', fontWeight: 'bold', color: '#ffffff', lineHeight: 1.4 };
          const headUser = { fontSize: '10px', fontWeight: 'bold', color: '#ffffff', lineHeight: 1.4 };
          const k = { fontSize: '10px', color: '#8faac8', lineHeight: 1.3 };
          const v = { fontSize: '12px', fontWeight: 'bold', color: '#ffffff', textTransform: 'uppercase', wordBreak: 'break-word' };
          const Info = ({ l, val, color }) => (
            <Box sx={{ minWidth: 0 }}><Typography sx={k}>{l}</Typography><Typography sx={{ ...v, ...(color ? { color } : {}) }}>{val || "--"}</Typography></Box>
          );
          const statBox = { display: 'flex', mt: 0.5, border: '1px solid rgba(124,195,255,0.25)', borderRadius: '4px', background: 'rgba(10,84,131,0.18)' };
          const Stat = ({ l, val, last }) => (
            <Box sx={{ flex: 1, textAlign: 'center', py: '2px', borderRight: last ? 'none' : '1px solid rgba(124,195,255,0.2)' }}>
              <Typography sx={{ ...k, fontSize: '9px', lineHeight: 1.2 }}>{l}</Typography>
              <Typography sx={{ fontSize: '13px', fontWeight: 'bold', color: '#ffffff', lineHeight: 1.2 }}>{val ?? "--"}</Typography>
            </Box>
          );
          const AmtRow = ({ l, val, color }) => (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: '2px' }}>
              <Typography sx={{ fontSize: '11px', color: '#c9d6e6' }}>{l}</Typography>
              <Typography sx={{ fontSize: '12px', fontWeight: 'bold', color: color || '#ffffff' }}>{money(val)}</Typography>
            </Box>
          );
          const sec = { ...card, p: 0, mb: 1, overflow: 'hidden' };
          return (<Box ref={bookRef} sx={{ flex: bookZoom < 1 ? '0 0 auto' : 1, display: 'flex', flexDirection: 'column', justifyContent: bookZoom < 1 ? 'flex-start' : 'space-between', zoom: bookZoom }}>
            {/* guest + status */}
            <Box sx={{ ...card, p: 1.5, mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
                <Typography sx={{ ...k, fontSize: '11px', whiteSpace: 'nowrap' }}>Booking Guest Name :</Typography>
                <Typography sx={{ fontSize: '17px', fontWeight: 'bold', color: '#ffffff', textTransform: 'uppercase', lineHeight: 1.2, minWidth: 0, wordBreak: 'break-word' }}>{formData.booking_guest_name || "--"}</Typography>
              </Box>
              <Box sx={{ display: 'flex', textAlign: 'center' }}>
                {[["Room Status", statusText, '#ff4f4f'], ["Room No", formData.room_number, '#ff4f4f'], ["No of Persons", resv?.no_of_persons ?? formData.no_of_guests, '#ff4f4f']].map(([l, val, c], i) => (
                  <Box key={l} sx={{ flex: 1, borderLeft: i ? '1px solid rgba(124,195,255,0.2)' : 'none' }}>
                    <Typography sx={k}>{l}</Typography>
                    <Typography sx={{ fontSize: '15px', fontWeight: 'bold', color: c }}>{val ?? "--"}</Typography>
                  </Box>
                ))}
              </Box>
              <Typography sx={{ fontSize: '11px', color: '#8faac8', mt: 0.5 }}>
                <Box component="span" sx={{ fontSize: '14px', fontWeight: 'normal', color: '#ff4f4f' }}>{formData.rooms_list || formData.room_number || "--"}</Box>
              </Typography>
            </Box>

            {/* booking details (from the reservation) */}
            <Box sx={sec}>
              <Box sx={head}>
                <Typography sx={headTitle}>Booking Details</Typography>
                <Typography sx={headUser}>Booking User : {resv?.reserved_username || resv?.user_name || resv?.tariff_by || "--"}</Typography>
              </Box>
              <Box sx={{ p: 1.5, display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1.5, rowGap: 1 }}>
                <Info l="Check-In Date / Time" val={dt(resv?.check_in_date, resv?.check_in_time)} />
                <Info l="Check-Out Date / Time" val={dt(resv?.check_out_date, resv?.check_out_time)} />
                <Info l="Company Name" val={formData.company_name} />
                <Info l="Phone Number" val={formData.booking_phone_no} />
                <Info l="Booking ID" val={formData.booking_id} />
                <Info l="Food Plan" val={resv?.food_plan || formData.ep_cp_plan} />
                <Info l="Room Type" val={formData.booking_type} />
                <Info l="Booking Type" val={formData.room_type} />
              </Box>
              <Box sx={{ px: 1.5, pb: 1.5, mt: -1 }}>
                <Box sx={statBox}>
                  <Stat l="No of Nights" val={resv?.no_of_nights} />
                  <Stat l="No of Rooms" val={resv ? Math.max(1, parseInt(resv.no_of_rooms || 0)) : "--"} />
                  <Stat l="Persons" val={resv?.no_of_persons} last />
                </Box>
              </Box>
            </Box>

            {/* check-in details (this stay) */}
            <Box sx={sec}>
              <Box sx={head}>
                <Typography sx={headTitle}>Check-In Details</Typography>
                <Typography sx={headUser}>Check-In User : {formData.tariff_by || "--"}</Typography>
              </Box>
              <Box sx={{ p: 1.5, display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1.5, rowGap: 1 }}>
                <Info l="Ch-In Guest Name" val={formData.check_in_guest_name} />
                <Info l="Ch-In Guest Phone No" val={formData.guest_phone_no} />
                <Info l="Ch-In Date / Time" val={dt(formData.original_check_in_date || formData.check_in_date, formData.original_check_in_time || formData.check_in_time)} color="#ff4f4f" />
                <Info l="Ch-Out Date / Time" val={dt(formData.original_check_out_date, formData.scheduled_check_out_time)} />
              </Box>
              <Box sx={{ px: 1.5, pb: 1.5, mt: -1 }}>
                <Box sx={statBox}>
                  <Stat l="Nights" val={formData.no_of_nights} />
                  <Stat l="Rooms No" val={formData.room_number} />
                  <Stat l="Persons" val={formData.no_of_guests} />
                  <Stat l="Child" val={formData.child ?? 0} last />
                </Box>
              </Box>
            </Box>

            {/* amounts */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Box sx={{ ...sec, flex: 1, mb: 0 }}>
                <Box sx={{ ...head, justifyContent: 'center' }}><Typography sx={headTitle}>Additional Amount</Typography></Box>
                <Box sx={{ px: 1.2, py: 1 }}>
                  <AmtRow l="Total Amount" val={formData.total_service_charges} />
                  <AmtRow l="Payment" val={formData.total_service_paid} />
                  <AmtRow l="Total Balance" val={formData.total_service_balance} color="#ff4f4f" />
                </Box>
              </Box>
              <Box sx={{ ...sec, flex: 1, mb: 0 }}>
                <Box sx={{ ...head, justifyContent: 'center' }}><Typography sx={headTitle}>Gross Amount</Typography></Box>
                <Box sx={{ px: 1.2, py: 1 }}>
                  <AmtRow l="Total Amount" val={formData.total_gross} />
                  <AmtRow l="Payment / Credit" val={parseFloat(formData.advance_amt || 0) + parseFloat(formData.credit || 0)} />
                  <AmtRow l="Total Balance" val={formData.balance_amt} color="#ff4f4f" />
                </Box>
              </Box>
            </Box>
          </Box>);
        })()}        </Box>

      </Box>
    </Box>
  );
}
