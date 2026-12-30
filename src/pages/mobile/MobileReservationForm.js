import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  Box, Typography, Grid, TextField, Button, Select, MenuItem,
  CircularProgress, Checkbox, FormControlLabel, Modal, Backdrop, Paper
} from "@mui/material";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import EventIcon from "@mui/icons-material/Event";
import { colorBtn } from "./mobileButton";
import SlotAlert from "../../components/common/SlotAlert";

export default function MobileReservationForm({
  formData = {},
  setFormData,
  handleInputChange,
  handleCompanyChange,
  handleBlur,
  companies = [],
  roomTypes = [],
  bookingTypes = [],
  options = {},
  config = null,
  loading = false,
  editId = null,
  isUpdate = false,
  isPartiallyCheckedIn = false,
  TIME_OPTIONS = [],
  hasPhoneHistory = false,
  fetchPhoneHistory,
  availableRooms = [],
  isRoomModalOpen = false,
  setIsRoomModalOpen,
  roomLoading = false,
  fetchAvailableRooms,
  handleRoomSelect,
  handleSave,
  handleCancel,
  handleDelete,
  handleNoShow,
  handleRefund,
  handleReset,
  handleOpenAdvModal,
  navigate,
  onClose,
  calculatedGross,
  capError,
  slotInfo,
  slotChecking,
  slotBlocked,
  pickSlot,
  showRefundWithCancel,
  checkBookingIdUniqueness
}) {
  // ---------- whole form on one screen (same idea as the mobile Check Out page) ----------
  // The form is measured at full size; if it is taller than the room left on the screen it is
  // shrunk (CSS zoom, not below 60%) so every field and button shows without scrolling.
  const fitRef = useRef(null);
  const wrapRef = useRef(null);
  const [screenH, setScreenH] = useState(typeof window !== "undefined" ? window.innerHeight : 0);
  useEffect(() => {
    const onResize = () => setScreenH(window.innerHeight);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [zoom, setZoom] = useState(1);
  // anything that adds / removes a row changes the height -> measure again
  const fitKey = [
    screenH, isUpdate, isPartiallyCheckedIn, !!capError,
    (parseFloat(formData.advance) || 0) > 0, (localStorage.getItem("role") || "").toLowerCase(),
  ].join("|");
  useEffect(() => { setZoom(1); }, [fitKey]);
  useLayoutEffect(() => {
    const el = fitRef.current;
    if (!el || zoom !== 1) return;
    const top = el.getBoundingClientRect().top;
    if (top < 0) return; // page is scrolled: measure next time
    const avail = window.innerHeight - top - 8;
    const natural = el.offsetHeight;
    if (natural > avail + 1) setZoom(Math.max(0.6, Math.floor((avail / natural) * 1000) / 1000));
  }, [zoom, fitKey]);
  // a CSS transform does not shrink the layout box: give the wrapper the scaled height (no empty space below)
  useLayoutEffect(() => {
    const w = wrapRef.current, el = fitRef.current;
    if (w && el) w.style.height = zoom < 1 ? `${Math.ceil(el.offsetHeight * zoom)}px` : "";
  });

  const darkFieldBase = {
    bgcolor: '#223344',
    color: '#ffffff',
    borderRadius: '0px',
    border: '1px solid #4D5E69',
    boxSizing: 'border-box',
    height: '35px',
    width: '100%',
    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '& .MuiOutlinedInput-root': {
      color: '#ffffff !important',
      height: '33px',
      fontSize: '13px',
      borderRadius: '0px',
      '&.Mui-disabled': {
        bgcolor: '#1a2633',
        color: '#8faac8 !important',
        WebkitTextFillColor: '#8faac8 !important',
      }
    },
    '& .MuiInputBase-input': {
      padding: '4px 8px',
      color: '#ffffff !important',
      WebkitTextFillColor: '#ffffff !important',
      fontSize: '13px',
      '&.Mui-disabled': {
        color: '#8faac8 !important',
        WebkitTextFillColor: '#8faac8 !important',
      }
    },
    '& .MuiSelect-select': {
      padding: '4px 8px !important',
      fontSize: '13px !important',
      display: 'flex',
      alignItems: 'center',
      color: '#ffffff !important',
      '&.Mui-disabled': {
        color: '#8faac8 !important',
        WebkitTextFillColor: '#8faac8 !important',
      }
    },
    '& .MuiSvgIcon-root': { color: '#8899bb' },
  };

  // ---------- look of the mobile Check Out page (MobileCheckoutForm) ----------
  // border bright in the middle of every side, fading dull towards the corners
  const edgeGlow = (bright, dull) => `radial-gradient(ellipse at 50% 50%, ${bright} 0%, ${bright} 62%, ${dull} 100%) border-box`;
  const card = {
    background: `linear-gradient(#081a23, #081a23) padding-box, ${edgeGlow('#1d5680', '#08263a')}`,
    border: '2px solid transparent',
    borderRadius: '3px',
    boxShadow: '0 0 4px rgba(10,84,131,0.45)',
  };
  // glossy navy field: lighter steel band in the middle, dark edges, blue glowing border
  const darkField = {
    ...darkFieldBase,
    bgcolor: 'transparent',
    background: [
      'linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.35) 100%) padding-box',
      'linear-gradient(90deg, #070b16 0%, #161d2c 28%, #262e3e 50%, #161d2c 72%, #070b16 100%) padding-box',
      edgeGlow('#4a9fd8', '#1a5a85'),
    ].join(', '),
    border: '1.5px solid transparent',
    borderRadius: '3px',
    boxShadow: '0 0 5px rgba(124,195,255,0.35), inset 0 0 6px rgba(0,0,0,0.9)',
    height: '40px',
    '& .MuiOutlinedInput-root': { ...darkFieldBase['& .MuiOutlinedInput-root'], height: '37px', borderRadius: '3px', background: 'transparent' },
    '& .MuiInputBase-input': {
      ...darkFieldBase['& .MuiInputBase-input'],
      padding: '4px 10px', fontSize: '14px', fontWeight: 'bold',
      color: '#f4f2ff !important', WebkitTextFillColor: '#f4f2ff !important', textShadow: '0 0 4px rgba(180,170,255,0.35)',
    },
    '& .MuiSelect-select': { ...darkFieldBase['& .MuiSelect-select'], fontWeight: 'bold', padding: '4px 10px !important' },
    '& .MuiSvgIcon-root': { color: '#8faac8' },
  };

  const labelStyle = {
    color: '#dfe8f4',
    fontSize: '12px',
    fontWeight: '500',
    mb: 0.3,
    display: 'block',
    textShadow: '0 1px 2px rgba(0,0,0,0.8)'
  };

  const safeDate = (val) => {
    if (!val) return null;
    const d = dayjs(val, ["YYYY-MM-DD", "DD-MM-YYYY"]);
    return d.isValid() ? d.toDate() : null;
  };

  const getOpt = (configKey, fallbackOptions = []) => {
    if (!config) return fallbackOptions;
    const key = isUpdate ? (config[`upd_${configKey}`] ? `upd_${configKey}` : `res_${configKey}`) : `res_${configKey}`;
    const rawVal = config[key] || config[configKey];
    if (!rawVal) return fallbackOptions;
    const allowed = String(rawVal).split(",").map(x => x.trim().toUpperCase()).filter(Boolean);

    const filtered = fallbackOptions.filter(opt => {
      const name = (typeof opt === 'string' ? opt : (opt.name || opt.label || "")).toUpperCase();
      return allowed.includes(name);
    });

    if (filtered.length === 0 && allowed.length > 0) {
      return allowed.map(val => ({ name: val }));
    }
    return filtered;
  };

  const getItemName = (item) => {
    if (!item) return "";
    if (typeof item === 'string') return item.toUpperCase();
    return (item.name || item.label || item.room_type || item.booking_type || item.food_plan || item.option_name || item.status_name || "").toUpperCase();
  };

  const ensureCurrentValue = (optsList, currentValue) => {
    if (!currentValue) return optsList;
    const upperVal = String(currentValue).toUpperCase().trim();
    if (!optsList.some(o => getItemName(o) === upperVal)) {
      return [...optsList, { name: upperVal, option_name: upperVal, label: upperVal }];
    }
    return optsList;
  };

  const safeCompanies = Array.isArray(companies) ? companies : [];
  const safeRoomTypes = Array.isArray(roomTypes) ? roomTypes : [];
  const safeBookingTypes = Array.isArray(bookingTypes) ? bookingTypes : [];
  const safeFoodPlans = Array.isArray(options?.foodPlans) ? options.foodPlans : [];
  const safeRefOptions = Array.isArray(options?.referenceOptions) ? options.referenceOptions : [];
  const safeRemOptions = Array.isArray(options?.remarkOptions) ? options.remarkOptions : [];
  const safePayStatuses = Array.isArray(options?.paymentStatuses) ? options.paymentStatuses : [];
  const safePayModes = Array.isArray(options?.paymentModes) ? options.paymentModes : [];

  const compOptionsRaw = [...new Set(safeCompanies.map(c => (c?.company_name || "").toUpperCase()))].filter(Boolean);
  const compOptions = ensureCurrentValue(compOptionsRaw.map(c => ({ name: c })), formData.company_name).map(o => getItemName(o));

  const roomTypeOpts = ensureCurrentValue(getOpt("room_types", safeRoomTypes.map(r => ({ name: r?.room_type || r?.name || String(r) }))), formData.room_type);
  const bookingTypeOpts = ensureCurrentValue(getOpt("booking_types", safeBookingTypes.map(b => ({ name: b?.booking_type || b?.name || String(b) }))), formData.booking_type);
  const foodPlanOpts = ensureCurrentValue(getOpt("breakfast_plans", safeFoodPlans.map(f => ({ name: f?.food_plan || f?.name || String(f) }))), formData.food_plan);
  const refOpts = ensureCurrentValue(getOpt("reference", safeRefOptions.map(r => ({ name: r?.option_name || r?.name || String(r) }))), formData.reference);
  const remOpts = ensureCurrentValue(getOpt("remark", safeRemOptions.map(r => ({ name: r?.option_name || r?.name || String(r) }))), formData.remark);
  const paymentOptions = ensureCurrentValue(getOpt("payment_statuses", safePayStatuses.map(ps => ({ name: ps?.status_name || ps?.name || String(ps) }))), formData.payment_status);
  const paymentModeOpts = ensureCurrentValue(getOpt("payment_modes", safePayModes.map(m => ({ name: m?.mode_name || m?.name || String(m) }))), formData.payment_mode);

  const isUser = (localStorage.getItem('role') || '').toLowerCase() === 'user';

  const b = (formData.booking_type || "").toUpperCase();
  const r = (formData.room_type || "").toUpperCase();
  const isHourlyBooking = b.includes("HOUR") || b.includes("HR") || r.includes("HOUR") || r.includes("HR");
  const isShortStay = isHourlyBooking || b.includes("DAYUSE") || b.includes("DAY USE") || r.includes("DAYUSE") || r.includes("DAY USE");

  const toDate = (val) => {
    if (!val) return null;
    const d = dayjs(val);
    return d.isValid() ? d.toDate() : null;
  };

  const nights = (formData.check_in_date && formData.check_out_date)
    ? dayjs(formData.check_out_date).diff(dayjs(formData.check_in_date), 'day')
    : 0;

  return (
    <Box sx={{ width: '100%', minHeight: '100%', bgcolor: '#06151d', color: '#e0e6f0', p: '6px', boxSizing: 'border-box' }}>
      {/* full screen width; when shrunk, the form is laid out wider and scaled down so it still fills the width */}
      <Box ref={wrapRef} sx={{ width: '100%', overflow: 'hidden' }}>
      <Box ref={fitRef} sx={{
        ...card, overflow: 'hidden', boxSizing: 'border-box',
        width: zoom < 1 ? `${100 / zoom}%` : '100%',
        transform: zoom < 1 ? `scale(${zoom})` : 'none', transformOrigin: 'top left',
      }}>

        {/* Top Header */}
        <Box sx={{
          background: 'linear-gradient(180deg, #33a3a3 0%, #237a7a 100%)', py: 0.9, px: 2,
          borderBottom: '1px solid #1d5680', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center'
        }}>
          <Typography sx={{ fontSize: '18px', color: '#ffffff', fontWeight: '500' }}>
            {isUpdate ? "Update Reservation" : "Reservation Page"}
          </Typography>
        </Box>

        <Box sx={{ px: 2, py: 2 }}>

          {/* Company Name */}
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={labelStyle}>Company Name</Typography>
            <Select
              fullWidth
              size="small"
              name="company_name"
              value={formData.company_name || ""}
              onChange={(e) => handleCompanyChange ? handleCompanyChange(e.target.value) : handleInputChange(e)}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            >
              <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT COMPANY</em></MenuItem>
              {compOptions.map((comp, idx) => (
                <MenuItem key={idx} value={comp} sx={{ fontSize: '13px' }}>{comp}</MenuItem>
              ))}
            </Select>
          </Box>

          {/* Guest Name */}
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={labelStyle}>Guest Name</Typography>
            <TextField
              fullWidth
              size="small"
              name="guest_name"
              value={formData.guest_name || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            />
          </Box>

          {/* Booking ID */}
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={labelStyle}>Booking ID</Typography>
            <TextField
              fullWidth
              size="small"
              name="booking_id"
              value={formData.booking_id || ""}
              onChange={handleInputChange}
              onBlur={(e) => checkBookingIdUniqueness && checkBookingIdUniqueness(e.target.value)}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            />
          </Box>

          {/* Phone Number */}
          <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={labelStyle}>Phone Number</Typography>
              {hasPhoneHistory && (
                <Typography
                  onClick={() => fetchPhoneHistory && fetchPhoneHistory(formData.mobile_no)}
                  sx={{ fontSize: '11px', color: '#ff4f8b', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  History
                </Typography>
              )}
            </Box>
            <TextField
              fullWidth
              size="small"
              name="mobile_no"
              value={formData.mobile_no || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            />
          </Box>

          {/* Booking Type | Room Type | Food Plan in one line */}
          <Box sx={{ display: 'flex', gap: 1, mb: 1.5, '& .MuiSelect-select': { fontSize: '12px !important', padding: '4px 4px 4px 8px !important' }, '& .MuiSelect-icon': { right: 2 } }}>
          <Box sx={{ flex: 1.3, minWidth: 0 }}>
            <Typography sx={labelStyle}>Booking Type</Typography>
            <Select
              fullWidth
              size="small"
              name="room_type"
              value={formData.room_type || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            >
              <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT BOOKING TYPE</em></MenuItem>
              {roomTypeOpts.map((r, idx) => {
                const val = getItemName(r);
                return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
              })}
            </Select>
          </Box>

          {/* Room Type */}
          <Box sx={{ flex: 1.3, minWidth: 0 }}>
            <Typography sx={labelStyle}>Room Type</Typography>
            <Select
              fullWidth
              size="small"
              name="booking_type"
              value={formData.booking_type || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            >
              <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT ROOM TYPE</em></MenuItem>
              {bookingTypeOpts.map((b, idx) => {
                const val = getItemName(b);
                return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
              })}
            </Select>
          </Box>

          {/* Food Plan */}
          <Box sx={{ flex: 0.8, minWidth: 0 }}>
            <Typography sx={labelStyle}>Food Plan</Typography>
            <Select
              fullWidth
              size="small"
              name="food_plan"
              value={formData.food_plan || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            >
              <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT FOOD PLAN</em></MenuItem>
              {foodPlanOpts.map((f, idx) => {
                const val = getItemName(f);
                return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
              })}
            </Select>
          </Box>
          </Box>

          {/* Reference */}
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={labelStyle}>Reference</Typography>
            <Select
              fullWidth
              size="small"
              name="reference"
              value={formData.reference || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={darkField}
            >
              <MenuItem value="" sx={{ fontSize: '13px' }}><em>NONE</em></MenuItem>
              {refOpts.map((r, idx) => {
                const val = getItemName(r);
                return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
              })}
            </Select>
          </Box>

          {/* Remark */}
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={labelStyle}>Remark</Typography>
            <TextField
              fullWidth
              multiline
              rows={2}
              name="remark"
              value={formData.remark || ""}
              onChange={handleInputChange}
              disabled={isPartiallyCheckedIn}
              sx={{ ...darkField, height: 'auto', '& .MuiOutlinedInput-root': { height: 'auto' } }}
            />
          </Box>

          {/* Check In & Check Out Dates & Nights */}
          <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.3 }}>
              <Typography sx={labelStyle}>Check In & Check Out Dates</Typography>
              <Typography sx={{ ...labelStyle, mb: 0, color: '#00e5ff', fontWeight: 'bold' }}>
                Nights: {nights > 0 ? nights : 0}
              </Typography>
            </Box>
            <Box sx={{ width: '100%', '& .react-datepicker-wrapper': { width: '100%', height: '40px' } }}>
              <DatePicker
                disabled={isPartiallyCheckedIn}
                selectsRange={!isShortStay}
                // a user may pick yesterday onwards only; admin / super admin any date
                minDate={isUser ? dayjs().subtract(1, "day").startOf("day").toDate() : null}
                selected={isShortStay ? toDate(formData.check_in_date) : undefined}
                startDate={!isShortStay ? toDate(formData.check_in_date) : undefined}
                endDate={!isShortStay ? toDate(formData.check_out_date) : undefined}
                onChange={(update) => {
                  if (isShortStay) {
                    const d = update ? dayjs(update).format("YYYY-MM-DD") : "";
                    setFormData(prev => ({ ...prev, check_in_date: d, check_out_date: d }));
                  } else {
                    const [start, end] = update || [];
                    setFormData(prev => ({
                      ...prev,
                      check_in_date: start ? dayjs(start).format("YYYY-MM-DD") : prev.check_in_date,
                      check_out_date: end ? dayjs(end).format("YYYY-MM-DD") : ""
                    }));
                  }
                }}
                dateFormat="dd-MM-yyyy"
                customInput={
                  <Box sx={{
                    ...darkField,
                    display: 'flex',
                    alignItems: 'center',
                    height: '40px',
                    px: 1.5,
                    cursor: 'pointer',
                    justifyContent: 'center',
                    color: '#f4f2ff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    position: 'relative'
                  }}>
                    {(!formData.check_in_date && !formData.check_out_date) ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#8899bb' }}>
                        <EventIcon sx={{ fontSize: 18 }} />
                        <span>Select Check-In & Check-Out Dates</span>
                      </Box>
                    ) : (
                      <>
                        {formData.check_in_date && dayjs(formData.check_in_date).isValid() ? dayjs(formData.check_in_date).format("DD-MM-YYYY") : ""}
                        {!isShortStay && (
                          <>
                            <span style={{ margin: '0 6px', color: '#8899bb' }}>-</span>
                            {formData.check_out_date && dayjs(formData.check_out_date).isValid() ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""}
                          </>
                        )}
                      </>
                    )}
                  </Box>
                }
              />
            </Box>
          </Box>

          {/* In Time & Out Time */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5, gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={labelStyle}>In Time</Typography>
              <Select
                fullWidth
                size="small"
                name="check_in_time"
                value={formData.check_in_time || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={darkField}
              >
                <MenuItem value="" sx={{ fontSize: '13px' }}><em>SELECT TIME</em></MenuItem>
                {(TIME_OPTIONS || []).map((t, idx) => (
                  <MenuItem key={idx} value={t.value} sx={{ fontSize: '13px' }}>{t.label}</MenuItem>
                ))}
              </Select>
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography sx={labelStyle}>Out Time</Typography>
              <Select
                fullWidth
                size="small"
                name="check_out_time"
                value={formData.check_out_time || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={darkField}
              >
                <MenuItem value="" sx={{ fontSize: '13px' }}><em>SELECT TIME</em></MenuItem>
                {(TIME_OPTIONS || []).map((t, idx) => (
                  <MenuItem key={idx} value={t.value} sx={{ fontSize: '13px' }}>{t.label}</MenuItem>
                ))}
              </Select>
            </Box>
          </Box>

          {/* No of Rooms & No of Persons */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5, gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={labelStyle}>No of Rooms</Typography>
              <TextField
                fullWidth
                size="small"
                name="no_of_rooms"
                value={formData.no_of_rooms || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={darkField}
              />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography sx={labelStyle}>No of Persons</Typography>
              <TextField
                fullWidth
                size="small"
                name="no_of_persons"
                value={formData.no_of_persons || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={darkField}
              />
            </Box>
          </Box>

          {/* Payment block, two columns:
                left  = Allow / Approve Low Price (+ calculated rate), Select Room, Payment Status
                right = Gross Amount, Advance, Balance
              Payment Mode (when advance > 0) full width below */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1, rowGap: 1.5, mb: 1.5, alignItems: 'end' }}>
            {/* row 1 */}
            <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 0.6, minHeight: '58px' }}>
              {/* Allow Low Price (sets low_price) */}
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={Boolean(formData.low_price)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData(prev => ({ ...prev, low_price: checked }));
                    }}
                    sx={{ color: '#FF9800', '&.Mui-checked': { color: '#FF9800' }, p: 0, mr: 0.6 }}
                  />
                }
                label={<Typography sx={{ color: '#FF9800', fontSize: '11px', fontWeight: 'bold' }}>Allow Low Price</Typography>}
                sx={{ m: 0 }}
              />
              {/* Approve Low Price (super admin only, sets low_price_approved) */}
              {(localStorage.getItem("role") || "").toLowerCase() === "superadmin" && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={Boolean(formData.low_price_approved)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData(prev => ({ ...prev, low_price_approved: checked }));
                      }}
                      sx={{ color: '#4CAF50', '&.Mui-checked': { color: '#4CAF50' }, p: 0, mr: 0.6 }}
                    />
                  }
                  label={<Typography sx={{ color: '#4CAF50', fontSize: '11px', fontWeight: 'bold' }}>Approve Low Price</Typography>}
                  sx={{ m: 0 }}
                />
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={labelStyle}>Gross Amount</Typography>
              <TextField
                fullWidth
                size="small"
                name="gross_amount"
                value={formData.gross_amount || ""}
                onChange={handleInputChange}
                onBlur={handleBlur}
                disabled={isPartiallyCheckedIn}
                sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }}
              />
            </Box>

            {/* row 2: room (admin only) */}
            <Box sx={{ minWidth: 0 }}>
              {!isUser && !isPartiallyCheckedIn && (
                <>
                  <Typography sx={{ ...labelStyle, color: '#4B90FC', fontWeight: 'bold' }}>
                    {formData.room_number ? `Room: ${formData.room_number}` : "No Room Selected"}
                  </Typography>
                  <Button
                    onClick={() => { fetchAvailableRooms && fetchAvailableRooms(); setIsRoomModalOpen && setIsRoomModalOpen(true); }}
                    sx={{ ...colorBtn('#4B90FC'), width: '100%' }}
                  >
                    Reserve Room
                  </Button>
                </>
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={labelStyle}>Advance</Typography>
              <TextField
                fullWidth
                size="small"
                name="advance"
                value={formData.advance || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } }}
              />
            </Box>

            {/* row 3 */}
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={labelStyle}>Payment Status</Typography>
              <Select
                fullWidth
                size="small"
                name="payment_status"
                value={formData.payment_status || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn || paymentOptions.length <= 1}
                sx={{ ...darkField, '& .MuiSelect-select': { ...darkField['& .MuiSelect-select'], fontSize: '12px !important' } }}
              >
                <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT PAYMENT STATUS</em></MenuItem>
                {paymentOptions.map((ps, idx) => {
                  const val = getItemName(ps);
                  return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
                })}
              </Select>
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={labelStyle}>Balance</Typography>
              <TextField
                fullWidth
                size="small"
                name="balance"
                value={formData.balance || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important', fontWeight: 'bold' } }}
              />
            </Box>
          </Box>

          {/* Payment Mode (if advance > 0) */}
          {(parseFloat(formData.advance) || 0) > 0 && (
            <Box sx={{ mb: 1.5 }}>
              <Typography sx={labelStyle}>Payment Mode</Typography>
              <Select
                fullWidth
                size="small"
                name="payment_mode"
                value={formData.payment_mode || ""}
                onChange={handleInputChange}
                disabled={isPartiallyCheckedIn}
                sx={darkField}
              >
                <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>SELECT PAYMENT MODE</em></MenuItem>
                {paymentModeOpts.map((m, idx) => {
                  const val = getItemName(m);
                  return <MenuItem key={idx} value={val} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
                })}
              </Select>
            </Box>
          )}

          {/* Capacity Alert (if any) */}
          {capError && (
            <Box sx={{ p: 1, mb: 1.5, bgcolor: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.3)' }}>
              <Typography sx={{ color: '#ff6b6b', fontWeight: 'bold', fontSize: '11px' }}>⚠️ CAPACITY ALERT</Typography>
              <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>{capError}</Typography>
            </Box>
          )}

          {/* rooms free for the chosen date / time (Save is off when not enough) + possible times */}
          {!isPartiallyCheckedIn && <SlotAlert info={slotInfo} checking={slotChecking} onPick={pickSlot} compact />}

          {/* Action Buttons Row */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                onClick={() => onClose ? onClose() : navigate("/room-master")}
                sx={colorBtn('#ff0000')}
              >
                Close
              </Button>

              {!isPartiallyCheckedIn && (
                <Button
                  onClick={handleSave}
                  disabled={loading || !!slotBlocked}
                  sx={colorBtn('#00be0d')}
                >
                  {loading ? <CircularProgress size={18} color="inherit" /> : (isUpdate ? "Update" : "Save")}
                </Button>
              )}
            </Box>

            {isUpdate && !isPartiallyCheckedIn && (() => {
              const hasAdvance = (parseFloat(String(formData.advance || "0").replace(/,/g, "")) || 0) > 0;
              return (
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    onClick={handleOpenAdvModal}
                    sx={colorBtn('#0eceff')}
                  >
                    Advance
                  </Button>
                  <Button
                    onClick={handleCancel}
                    disabled={hasAdvance || loading}
                    sx={colorBtn('#6b7f8c')}
                  >
                    Cancel
                  </Button>
                </Box>
              );
            })()}

            {isUpdate && !isUser && (() => {
              const hasAdvance = (parseFloat(String(formData.advance || "0").replace(/,/g, "")) || 0) > 0;
              return (
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    onClick={handleDelete}
                    disabled={hasAdvance || loading}
                    sx={colorBtn('#b23b3b')}
                  >
                    Delete
                  </Button>
                  <Button
                    onClick={handleNoShow}
                    disabled={loading}
                    sx={colorBtn('#df27ff')}
                  >
                    No Show
                  </Button>
                  <Button
                    onClick={handleRefund}
                    sx={colorBtn('#ff5e06')}
                  >
                    Refund
                  </Button>
                </Box>
              );
            })()}
          </Box>

        </Box>
      </Box>
      </Box>

      {/* Select Room popup (the web page draws its own; the phone form needs this one) */}
      <Modal open={!!isRoomModalOpen} onClose={() => setIsRoomModalOpen && setIsRoomModalOpen(false)}
        BackdropComponent={Backdrop} BackdropProps={{ sx: { bgcolor: 'rgba(0,0,0,0.8)' } }}>
        <Paper sx={{
          ...card, position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: '92vw', maxWidth: 380, color: '#e0e6f0', outline: 'none', overflow: 'hidden', p: 0,
        }}>
          <Box sx={{ background: 'linear-gradient(180deg, #33a3a3 0%, #237a7a 100%)', py: 1, px: 2, borderBottom: '1px solid #1d5680' }}>
            <Typography sx={{ color: '#fff', fontSize: '15px', fontWeight: 'bold' }}>Select Available Room</Typography>
          </Box>
          <Box sx={{ p: 2 }}>
            <Typography sx={{ ...labelStyle, textAlign: 'center', mb: 1.5 }}>
              Date: {formData.check_in_date ? dayjs(formData.check_in_date).format("DD MMM YYYY") : "-"}
              {"  ·  "}Rooms: {formData.no_of_rooms || 1}
            </Typography>
            <Box sx={{ maxHeight: '50vh', overflowY: 'auto' }}>
              {!formData.check_in_date ? (
                <Typography sx={{ textAlign: 'center', py: 4, color: '#8faac8', fontSize: '13px' }}>Select the check-in date first.</Typography>
              ) : roomLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
              ) : (() => {
                const currentRooms = formData.room_number ? String(formData.room_number).split(",").map(x => x.trim()).filter(Boolean) : [];
                const rooms = [...(availableRooms || [])];
                // rooms already on this booking stay in the list so they can be removed
                currentRooms.forEach(rn => {
                  if (!rooms.some(x => x.room_number === rn)) rooms.unshift({ id: `assigned_${rn}`, room_number: rn });
                });
                if (!rooms.length) {
                  return <Typography sx={{ textAlign: 'center', py: 4, color: '#8faac8', fontSize: '13px' }}>No rooms available for this date.</Typography>;
                }
                return (
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
                    {rooms.map((room) => {
                      const on = currentRooms.includes(room.room_number);
                      return (
                        <Button key={room.id || room.room_number} onClick={() => handleRoomSelect && handleRoomSelect(room)}
                          sx={on ? colorBtn('#4B90FC') : {
                            ...colorBtn('#1d5680'), color: '#7fb4ff',
                          }}>
                          {room.room_number}
                        </Button>
                      );
                    })}
                  </Box>
                );
              })()}
            </Box>
            <Box sx={{ display: 'flex', mt: 2 }}>
              <Button onClick={() => setIsRoomModalOpen && setIsRoomModalOpen(false)} sx={colorBtn('#00be0d')}>Done</Button>
            </Box>
          </Box>
        </Paper>
      </Modal>
    </Box>
  );
}
