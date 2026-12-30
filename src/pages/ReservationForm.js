import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Box, Typography, Grid, TextField, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Select, MenuItem, CircularProgress, Paper, Modal, Backdrop, Fade,
  Checkbox, FormControlLabel
} from "@mui/material";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import EventIcon from "@mui/icons-material/Event";
import CustomButton from "../components/common/CustomButton";
import SuperButton from "../components/common/SuperButton";
import MobileReservationForm from "./mobile/MobileReservationForm";
import { phonePopBtn, colorBtn } from "./mobile/mobileButton";
import SlotAlert from "../components/common/SlotAlert";
import { useConfirm } from "../components/common/ConfirmDialog";

const api = new API();

const CustomDateInput = React.forwardRef(({ value, onClick }, ref) => (
  <Box
    onClick={onClick}
    ref={ref}
    sx={{
      bgcolor: '#0e1729', color: '#4B90FC', px: 1.5, py: 0.5, borderRadius: '4px',
      border: '1px solid #3a4a6b', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer',
      '&:hover': { borderColor: '#4B90FC', bgcolor: '#1a2a4a' }
    }}
  >
    {value}
  </Box>
));

const formatCurrency = (val) => {
  if (val === undefined || val === null || val === "") return "";
  const cleanVal = String(val).replace(/,/g, "");
  const num = parseFloat(cleanVal);
  if (isNaN(num)) return val;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const stripCurrency = (val) => {
  if (val === undefined || val === null) return "";
  return String(val).replace(/,/g, "");
};


const INITIAL_FORM = {
  booking_id: "",
  guest_name: "",
  mobile_no: "",
  company_name: "",
  reference: "",
  remark: "",
  gross_amount: "",
  advance: "0",
  balance: "",
  room_type: "",
  booking_type: "",
  food_plan: "",
  payment_mode: "",
  check_in_date: "",
  check_out_date: "",
  check_in_time: "",
  check_out_time: "",
  no_of_rooms: "",
  no_of_persons: "",
  payment_status: "",
  status: "",
  is_room_reserved: false,
  room_number: "",
  reserved_username: "",
  summary: null,
  checked_in_rooms_count: 0,
  checked_in_rooms_list: "",
  low_price: "",
  low_price_approved: false,
};

const darkField = {
  height: '32px',
  boxSizing: 'border-box',
  background: "linear-gradient(180deg, #081627 0%, #0e2640 100%)",
  borderRadius: '0px',
  border: '1px solid #2c6f8e',
  boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.6)',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '& .MuiOutlinedInput-root': {
    color: '#ffffff !important',
    height: '30px',
    fontSize: '12px',
    borderRadius: '0px',
    '&.Mui-disabled': {
      bgcolor: 'transparent', // locked boxes keep the same background; only the text colour changes
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiInputBase-input': {
    padding: '2px 8px',
    color: '#ffffff !important',
    WebkitTextFillColor: '#ffffff !important',
    fontSize: '12px',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    },
    // Fix for autocomplete/suggestions visibility
    '&:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 100px #0c2139 inset !important',
      WebkitTextFillColor: '#ffffff !important',
      caretColor: '#ffffff',
    },
    '&:-webkit-autofill:hover': {
      WebkitBoxShadow: '0 0 0 100px #0c2139 inset !important',
    },
    '&:-webkit-autofill:focus': {
      WebkitBoxShadow: '0 0 0 100px #0c2139 inset !important',
    },
  },
  '& .MuiSelect-select': {
    padding: '2px 8px !important',
    fontSize: '12px !important',
    display: 'flex',
    alignItems: 'center',
    color: '#ffffff !important',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiSvgIcon-root': { color: '#3fa9d6' },
};

// panel title bar (teal glass) and glossy Close / Save style buttons of the reservation page
const panelHeadSx = {
  background: 'linear-gradient(180deg, #1fa3a3 0%, #11666d 50%, #0b3c47 100%)',
  borderTop: '2px solid #3ff0f0', borderBottom: '1px solid #1d4f5e', py: 0.6, px: 2,
};
// same glass button as the mobile pages (mobileButton.js colorBtn), 32px high to sit on the field rows
const glossBtn = (c, h = '32px') => ({ ...colorBtn(c, h), width: '100%' });

const getDarkLabel = () => ({
  color: '#a3bccb',
  fontSize: '11px',
  fontWeight: '400',
  lineHeight: '20px',
  height: '20px',
  whiteSpace: 'nowrap',
  mb: 0,
  display: 'block'
});

const generateTimeOptions = () => {
  const options = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 15) {
      const h = hour === 0 ? 12 : (hour > 12 ? hour - 12 : hour);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const label = `${h.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')} ${ampm}`;
      const value = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}:00`;
      options.push({ label, value });
    }
  }
  return options;
};

const TIME_OPTIONS = generateTimeOptions();

const normalizeTime = (time) => {
  if (!time) return "";
  if (time.split(":").length === 2) return `${time}:00`;
  return time;
};

const pulseStyle = {
  '@keyframes pulse': {
    '0%': { transform: 'scale(1)', opacity: 1 },
    '50%': { transform: 'scale(1.1)', opacity: 0.8 },
    '100%': { transform: 'scale(1)', opacity: 1 },
  }
};

// WALKIN + MULTIPLE DAY out time (next day):
//  - in time 12:00 AM .. master out time (e.g. 11:00 AM) -> 24 hours, i.e. the same time next day
//  - in time after the master out time (11:01 AM onwards) -> the master check-out time (e.g. 11:00 AM)
const walkinOutTime = (inTime, masterOut) => {
  const ci = normalizeTime(inTime);
  if (!ci) return "";
  const co = normalizeTime(masterOut) || "11:00:00";
  return ci <= co ? ci : co;
};

export default function ReservationForm({ onClose, initialData }) {
  // WALKIN + MULTIPLE DAY: master check-out time, used to work out the out time from the chosen in time ("" = not walkin multi day)
  const walkinDurationRef = useRef("");
  const navigate = useNavigate();
  const location = useLocation();
  const initialDataFromState = location.state?.initialData || location.state?.reservationData;
  // dashboard "free rooms by time" slot: a new booking with that date, time and 3 / 6 HOURS already filled
  // (kept when the company is picked, which otherwise clears dates and times)
  const slotPrefill = location.state?.slotPrefill || null;
  const slotFill = (p) => (p ? {
    check_in_date: p.check_in_date, check_out_date: p.check_in_date,
    check_in_time: p.check_in_time, check_out_time: p.check_out_time,
  } : {});

  const checkIsMobile = () => {
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobileWidth = window.innerWidth <= 900;
    return isMobileUA || isMobileWidth;
  };

  const [isMobile, setIsMobile] = useState(checkIsMobile());
  // popup buttons: on the phone the mobile pages' glass button, on the web their own style
  const popBtn = (color, webSx) => (isMobile ? phonePopBtn(color) : webSx);

  useEffect(() => {
    const handleResize = () => setIsMobile(checkIsMobile());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [formData, setFormData] = useState(() => {
    const rawData = initialData || initialDataFromState || {};
    return {
      ...INITIAL_FORM,
      ...(!initialData && !initialDataFromState && slotPrefill ? { ...slotFill(slotPrefill), room_type: slotPrefill.room_type } : {}),
      ...rawData,
      id: rawData.id || rawData.reservation_id || rawData.check_in_id || rawData.booking_id || null,
      guest_name: rawData.guest_name || rawData.check_in_guest_name || rawData.booking_guest_name || "",
      mobile_no: rawData.phone_no || rawData.mobile_no || rawData.guest_phone_no || rawData.phone || "",
      gross_amount: String(rawData.total_gross_amt || rawData.gross_amount || rawData.grand_total || rawData.total_gross || ""),
      advance: String(rawData.advance_amt !== undefined ? rawData.advance_amt : (rawData.advance !== undefined ? rawData.advance : "0")),
      balance: String(rawData.balance_amt !== undefined ? rawData.balance_amt : (rawData.balance !== undefined ? rawData.balance : "0")),
      payment_status: String(rawData.payment_status || rawData.pay_status || rawData.payment_type || "").trim().toUpperCase(),
      status: String(rawData.status || "CONFIRMED").trim().toUpperCase(),
      payment_mode: rawData.pay_mode || rawData.payment_mode || "",
      room_type: rawData.room_type ? String(rawData.room_type).toUpperCase() : "",
      booking_type: rawData.booking_type ? String(rawData.booking_type).toUpperCase() : "",
      company_name: rawData.company_name ? String(rawData.company_name).toUpperCase() : "",
      is_room_reserved: rawData.is_room_reserved || false,
      room_number: rawData.room_number || "",
      reserved_username: rawData.reserved_username || rawData.reserved_by || rawData.user_name || rawData.created_by || rawData.username || localStorage.getItem("user_name") || "SESHU",
      summary: rawData.summary || null,
      checked_in_rooms_count: rawData.summary?.checked_in_rooms_count !== undefined ? rawData.summary.checked_in_rooms_count : (rawData.checked_in_rooms_count || 0),
      checked_in_rooms_list: rawData.summary?.checked_in_rooms_list || rawData.checked_in_rooms_list || "",
      low_price: Boolean(rawData.low_price === true || rawData.low_price === 1 || rawData.low_price === "1" || rawData.low_price === "true"),
      low_price_approved: Boolean(rawData.low_price_approved === true || rawData.low_price_approved === 1 || rawData.low_price_approved === "1" || rawData.low_price_approved === "true" || rawData.is_low_price_approved === 1),
    };
  });
  const [reservations, setReservations] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [bookingTypes, setBookingTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editId, setEditId] = useState(initialData?.id || initialDataFromState?.id || null);
  const [options, setOptions] = useState({
    foodPlans: [], paymentModes: [], referenceOptions: [], remarkOptions: [], paymentStatuses: []
  });
  const [config, setConfig] = useState(null);

  const [listDate, setListDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [dateFilteredReservations, setDateFilteredReservations] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Advance History State
  const [isAdvModalOpen, setIsAdvModalOpen] = useState(false);
  const [advHistory, setAdvHistory] = useState([]);
  const [advAddData, setAdvAddData] = useState({ amount: "", mode: "", type: "RESERVATION UPDATE ADVANCE" });
  const [advLoading, setAdvLoading] = useState(false);

  const [availableRooms, setAvailableRooms] = useState([]);
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [roomLoading, setRoomLoading] = useState(false);
  const [showRefundWithCancel, setShowRefundWithCancel] = useState(false);
  const [isDupModalOpen, setIsDupModalOpen] = useState(false);


  const isUpdate = editId !== null;

  const checkedInCount = Number(
    formData.summary?.checked_in_rooms_count !== undefined
      ? formData.summary.checked_in_rooms_count
      : (formData.checked_in_rooms_count !== undefined ? formData.checked_in_rooms_count : 0)
  );

  const checkedInList = String(
    formData.summary?.checked_in_rooms_list || formData.checked_in_rooms_list || ""
  ).trim();

  // Some rooms of this booking are already checked in (they are no longer part of the reservation)
  const hasCheckedInRooms = isUpdate && (checkedInCount > 0 || checkedInList.length > 0);
  // Rooms still waiting for check-in can be updated; lock only when nothing is left on the reservation
  const pendingRoomsCount = Number(formData.no_of_rooms || 0);
  const isPartiallyCheckedIn = hasCheckedInRooms && pendingRoomsCount <= 0;

  const fetchAdvHistory = async (resId) => {
    if (!resId) return;
    setAdvLoading(true);
    try {
      const res = await api.get(`api/advances?reservation_id=${resId}`);
      setAdvHistory(res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch advance history");
    } finally {
      setAdvLoading(false);
    }
  };



  const handleOpenAdvModal = () => {
    if (!editId) {
      toast.info("Please save the reservation first or select an existing one.");
      return;
    }
    setAdvAddData({ amount: "", mode: "", type: "RESERVATION UPDATE ADVANCE" });
    fetchAdvHistory(editId);
    setIsAdvModalOpen(true);
  };

  const fetchAvailableRooms = async () => {
    if (!formData.check_in_date) return;
    setRoomLoading(true);
    try {
      const res = await api.get(`api/room-masters/available-rooms?date=${formData.check_in_date}`);
      setAvailableRooms(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch available rooms");
    } finally {
      setRoomLoading(false);
    }
  };

  const handleRoomSelect = (room) => {
    const maxRooms = parseInt(formData.no_of_rooms || 1);
    const currentRooms = formData.room_number ? formData.room_number.split(",").map(r => r.trim()).filter(Boolean) : [];

    let newRooms;
    if (currentRooms.includes(room.room_number)) {
      newRooms = currentRooms.filter(r => r !== room.room_number);
    } else {
      if (currentRooms.length >= maxRooms) {
        toast.warning(`You can only select up to ${maxRooms} room(s).`);
        return;
      }
      newRooms = [...currentRooms, room.room_number];
    }

    setFormData(prev => ({
      ...prev,
      room_number: newRooms.join(", ")
    }));

    // If we've reached the limit, we can close or let the user see their selections.
    // I'll keep it open so they can deselect if needed.
  };

  const handleAddAdvance = async () => {
    if (!advAddData.amount || parseFloat(advAddData.amount) <= 0) {
      toast.error("Enter a valid advance amount");
      return;
    }
    if (!advAddData.mode) {
      toast.error("Please select a Payment Mode");
      return;
    }
    setAdvLoading(true);
    try {
      await api.post("api/advances", {
        reservation_id: editId,
        advance_amount: advAddData.amount,
        pay_mode: advAddData.mode,
        advance_type: advAddData.type,
        reserved_username: formData.reserved_username || formData.reserved_by || localStorage.getItem("user_name") || ""
      });
      toast.success("Advance added successfully");
      setAdvAddData({ amount: "", mode: "UPI", type: "RESERVATION UPDATE ADVANCE" });
      fetchAdvHistory(editId);
      // Refresh current reservation data if needed to update balance
      fetchInitialData();
      fetchFilteredReservations(listDate);
    } catch (e) {
      toast.error("Error saving advance");
    } finally {
      setAdvLoading(false);
    }
  };

  // Phone History State
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [phoneHistory, setPhoneHistory] = useState([]);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [hasPhoneHistory, setHasPhoneHistory] = useState(false);

  useEffect(() => {
    if (formData.mobile_no && formData.mobile_no.length === 10) {
      api.get(`api/reservations?phone_no=${formData.mobile_no}`).then(res => {
        const data = res?.data?.data || res?.data || [];
        setHasPhoneHistory(data.length > 0);
      }).catch(e => {
        setHasPhoneHistory(false);
      });
    } else {
      setHasPhoneHistory(false);
    }
  }, [formData.mobile_no]);

  // Alert: rooms left for the chosen dates. With "rooms" (typed No of Rooms) it tells what is left after this booking.
  const showRoomsLeft = async (checkIn, checkOut, { rooms = 0, reservationId = "", isCurrent = () => true } = {}) => {
    try {
      const fmt = (d) => dayjs(d).format("YYYY-MM-DD");
      const res = await api.get(`api/room-masters/rooms-left?check_in_date=${fmt(checkIn)}&check_out_date=${fmt(checkOut)}&reservation_id=${reservationId || ""}`, null, true);
      const left = res?.data?.rooms_left;
      if (left === undefined || left === null || !isCurrent()) return;
      const tooMany = rooms > left;
      const notReady = res.data.not_ready || 0;
      const text = (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, width: '100%', pr: 2 }}>
          <Box>
            <Typography sx={{ color: '#fff', fontSize: '14px', fontWeight: 600, lineHeight: 1.3 }}>
              {tooMany ? "ONLY AVAILABLE ROOMS" : "REMAINING AVAILABLE ROOMS"}
            </Typography>
            {notReady > 0 && <Typography sx={{ color: '#fff', fontSize: '12px' }}>NOT READY: <b>{notReady}</b></Typography>}
          </Box>
          <Box sx={{ bgcolor: '#fff', color: '#d32f2f', fontSize: '26px', fontWeight: 900, lineHeight: 1, px: 1.5, py: 0.8, borderRadius: '6px', flexShrink: 0 }}>
            {tooMany ? left : left - rooms}
          </Box>
        </Box>
      );
      const opts = { type: "error", theme: "colored", icon: false, autoClose: 8000, containerId: "center" };
      if (toast.isActive("rooms-left", "center")) toast.update("rooms-left", { ...opts, render: text });
      else toast(text, { ...opts, toastId: "rooms-left" });
    } catch (e) { /* the alert is only information */ }
  };

  // Shown when No of Rooms is typed (short wait, so "12" does not alert for "1" first)
  useEffect(() => {
    const rooms = parseInt(formData.no_of_rooms) || 0;
    if (isPartiallyCheckedIn || rooms < 1 || !formData.check_in_date || !formData.check_out_date) return;
    let active = true;
    const timer = setTimeout(() => {
      showRoomsLeft(formData.check_in_date, formData.check_out_date, { rooms, reservationId: editId, isCurrent: () => active });
    }, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [formData.no_of_rooms, formData.check_in_date, formData.check_out_date, isPartiallyCheckedIn, editId]);

  // New reservation: a typed phone number of an old guest asks "fill the name?" (only the name is filled)
  const typedPhoneRef = useRef("");
  const [oldGuestName, setOldGuestName] = useState("");
  // Yes / No popup in the app design (instead of the browser confirm box)
  const [confirmPopup, askConfirm] = useConfirm();
  // Refund Voucher popup (Refund -> Yes)
  const [refundForm, setRefundForm] = useState(null);
  const [refundAccounts, setRefundAccounts] = useState([]);
  const [refundSaving, setRefundSaving] = useState(false);
  useEffect(() => {
    setOldGuestName("");
    const phone = formData.mobile_no;
    if (isUpdate || !phone || phone.length !== 10 || typedPhoneRef.current !== phone) return;
    let active = true;
    api.get(`api/guests/last-details?phone=${phone}`)
      .then(res => {
        const d = res?.data?.data || res?.data || res;
        if (active && d?.guest_name) setOldGuestName(d.guest_name);
      })
      .catch(() => { });
    return () => { active = false; };
  }, [formData.mobile_no, isUpdate]);

  const oldGuestPopup = (
    <Modal open={!!oldGuestName && oldGuestName !== (formData.guest_name || "").trim().toUpperCase()} onClose={() => setOldGuestName("")}>
      <Box sx={{
        position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 320, maxWidth: '90vw',
        bgcolor: '#0b1120', color: '#e0e6f0', border: '1px solid #4D5E69', borderRadius: '6px', overflow: 'hidden',
        boxShadow: 24, outline: 'none'
      }}>
        <Box sx={{ bgcolor: '#2C8D8D', px: 2, py: 1 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '14px' }}>Old Guest Found</Typography>
        </Box>
        <Box sx={{ p: 2 }}>
          <Box sx={{ bgcolor: '#223344', border: '1px solid #3a4a6b', borderRadius: '4px', px: 1.5, py: 1 }}>
            <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: 'bold', overflowWrap: 'anywhere' }}>{oldGuestName}</Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px', mt: 0.3 }}>{formData.mobile_no}</Typography>
          </Box>
          <Typography sx={{ fontSize: '13px', mt: 1.5, mb: 1.5 }}>Fill this name in Guest Name?</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" onClick={() => setOldGuestName("")}
              sx={popBtn('#ff0000', { flex: 1, height: 34, fontSize: '13px', textTransform: 'none', color: '#e0e6f0', borderColor: '#4D5E69', '&:hover': { borderColor: '#8faac8', bgcolor: '#1a2633' } })}>No</Button>
            <Button variant="contained" disableElevation autoFocus
              onClick={() => { setFormData(prev => ({ ...prev, guest_name: oldGuestName })); setOldGuestName(""); }}
              sx={popBtn('#00be0d', { flex: 1, height: 34, fontSize: '13px', textTransform: 'none', bgcolor: '#2C8D8D', '&:hover': { bgcolor: '#227070' } })}>Yes</Button>
          </Box>
        </Box>
      </Box>
    </Modal>
  );

  const checkBookingIdUniqueness = async (val) => {
    if (!val || isUpdate) return;
    try {
      const res = await api.post("api/reservations/check-booking-id", { booking_id: val });
      if (res.data?.is_unique === false || res.is_unique === false) {
        setIsDupModalOpen(true);
      }
    } catch (e) {
      console.error("Booking ID uniqueness check failed", e);
    }
  };

  const fetchPhoneHistory = async (phone) => {
    if (!phone) {
      toast.info("Please enter a phone number first.");
      return;
    }
    setPhoneLoading(true);
    setIsPhoneModalOpen(true);
    try {
      const res = await api.get(`api/reservations?phone_no=${phone}`);
      setPhoneHistory(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch phone history");
    } finally {
      setPhoneLoading(false);
    }
  };

  const toDate = (val) => {
    if (!val) return null;
    const d = dayjs(val);
    return d.isValid() ? d.toDate() : null;
  };

  const parseConfig = (comp) => {
    if (!comp) return null;
    const splitVal = (v, idx) => {
      if (!v) return "";
      const sVal = String(v);
      if (sVal.includes("|")) {
        const sections = sVal.split("|");
        return (sections[idx] || "").trim().toUpperCase();
      }
      return sVal.trim().toUpperCase();
    };
    return {
      ...comp,
      res_guest_name_method: splitVal(comp.guest_name, 0),
      upd_guest_name_method: splitVal(comp.guest_name, 1),
      res_phone_no_method: splitVal(comp.phone_no, 0),
      upd_phone_no_method: splitVal(comp.phone_no, 1),
      res_booking_id_method: splitVal(comp.booking_id_method, 0),
      upd_booking_id_method: splitVal(comp.booking_id_method, 1),
      res_remark_method: splitVal(comp.remark, 0),
      upd_remark_method: splitVal(comp.remark, 1),
      res_reference_method: splitVal(comp.reference, 0),
      upd_reference_method: splitVal(comp.reference, 1),
      res_gross_amount_method: splitVal(comp.gross_amount, 0),
      upd_gross_amount_method: splitVal(comp.gross_amount, 1),
      res_advance_method: splitVal(comp.advance || "TEXT ENTER", 0),
      upd_advance_method: splitVal(comp.advance || "TEXT ENTER", 1),
      id_start_no: comp.id_start_no || 1,
      id_padding: comp.id_padding || 4,
      id_suffix: comp.id_suffix || ""
    };
  };

  const calculateGrossAmount = () => {
    if (!config) return { amount: 0, error: "" };
    const rooms = parseInt(formData.no_of_rooms) || 0;
    const persons = parseInt(formData.no_of_persons) || 0;
    if (rooms === 0 || persons === 0) return { amount: 0, error: "" };

    const b = (formData.booking_type || "").toUpperCase();
    const r = (formData.room_type || "").toUpperCase();
    const isShortStay = b.includes("DAYUSE") || b.includes("DAY USE") || b.includes("HOUR") || b.includes("HR") || r.includes("DAYUSE") || r.includes("DAY USE") || r.includes("HOUR") || r.includes("HR");

    const nights = (formData.check_in_date && formData.check_out_date) ? dayjs(formData.check_out_date).diff(dayjs(formData.check_in_date), 'day') : 0;
    const actualNights = nights > 0 ? nights : (isShortStay ? 1 : 1); // Minimum 1 night/stay even for same-day checkouts

    const rates = {
      1: parseFloat(config.single_person_rate) || 0,
      2: parseFloat(config.double_person_rate) || 0,
      3: parseFloat(config.triple_person_rate) || 0,
      4: parseFloat(config.quad_person_rate) || 0
    };

    // offered person counts: a rate is set (0 included, e.g. HOUSE GUEST); empty = not applicable
    const offered = (v) => v !== null && v !== undefined && v !== "";
    const maxCapPerRoom = offered(config.quad_person_rate) ? 4 : (offered(config.triple_person_rate) ? 3 : (offered(config.double_person_rate) ? 2 : 1));
    let error = "";

    if (persons > (rooms * maxCapPerRoom)) {
      error = `Exceeds max capacity (${maxCapPerRoom} persons per room)`;
    } else if (persons < rooms) {
      error = `Requires at least ${rooms} persons for ${rooms} rooms`;
    }

    let totalRate = 0;
    if (persons >= rooms) {
      const basePersonsPerRoom = Math.floor(persons / rooms);
      let remainder = persons % rooms;

      for (let i = 0; i < rooms; i++) {
        let personsInThisRoom = basePersonsPerRoom + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;

        // Cap at max capacity if for some reason it exceeds
        personsInThisRoom = Math.min(personsInThisRoom, maxCapPerRoom);
        totalRate += rates[personsInThisRoom] || 0;
      }
    } else {
      totalRate = rates[1] * rooms;
    }

    return { amount: totalRate * actualNights, error };
  };

  const { amount: calculatedGross, error: capError } = calculateGrossAmount();

  // Room availability while the date / time is picked (same check as Save, with the 1 hour cleaning gap):
  // not enough rooms -> popup with the nearest possible times (and their free rooms), Save off.
  // An opened reservation is checked only after its date / time / type / rooms are changed.
  const [slotInfo, setSlotInfo] = useState(null);
  const [slotChecking, setSlotChecking] = useState(false);
  const slotBaseRef = useRef({ id: null, bid: null, key: null });
  useEffect(() => {
    const b = String(formData.booking_type || "").toUpperCase();
    const r = String(formData.room_type || "").toUpperCase();
    const hourly = /HOUR|HR/.test(b) || /HOUR|HR/.test(r);
    if (!formData.check_in_date || !formData.booking_type || isPartiallyCheckedIn || (hourly && !formData.check_in_time)) {
      setSlotInfo(null); setSlotChecking(false);
      return undefined;
    }
    const q = new URLSearchParams({
      check_in_date: formData.check_in_date,
      check_out_date: formData.check_out_date || formData.check_in_date,
      check_in_time: formData.check_in_time || "12:00:00",
      check_out_time: formData.check_out_time || "11:00:00",
      booking_type: b,
      room_type: r, // 3 HOURS / 6 HOURS is kept in room_type
      // update: the server moves the booking to other free rooms, so only the count matters
      no_of_rooms: String((editId && hasCheckedInRooms ? pendingRoomsCount : parseInt(formData.no_of_rooms, 10)) || 1),
    });
    if (!editId && formData.room_number) q.set("room_number", formData.room_number); // new booking with chosen rooms: those rooms
    const key = q.toString();
    if (editId) {
      const base = slotBaseRef.current;
      if (base.id !== editId || base.bid !== formData.booking_id) slotBaseRef.current = { id: editId, bid: formData.booking_id, key };
      if (slotBaseRef.current.key === key) { setSlotInfo(null); setSlotChecking(false); return undefined; }
      q.set("exclude_id", editId);
    }
    let alive = true;
    setSlotChecking(true);
    const t = setTimeout(() => {
      api.get(`api/reservations/slot-check?${q.toString()}`, null, true)
        .then((res) => {
          if (!alive) return;
          const d = res?.data;
          setSlotInfo(d && typeof d.ok === "boolean" ? d : null);
          // not enough rooms: SlotAlert opens its popup
        })
        .catch(() => { if (alive) setSlotInfo(null); })
        .finally(() => { if (alive) setSlotChecking(false); });
    }, 450);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.check_in_date, formData.check_out_date, formData.check_in_time, formData.check_out_time, formData.booking_type,
    formData.room_type, formData.no_of_rooms, formData.room_number, formData.booking_id, editId, isPartiallyCheckedIn]);
  const slotBlocked = !!(slotInfo && slotInfo.ok === false);
  // a possible time was tapped: use it (check-out date: the server moves a past-midnight one to the next day)
  const pickSlot = (s) => setFormData((prev) => ({ ...prev, check_in_time: s.check_in_time, check_out_time: s.check_out_time }));

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchFilteredReservations(listDate);
  }, [listDate]);

  const fetchFilteredReservations = async (date) => {
    setListLoading(true);
    try {
      const res = await api.get(`api/reservations?date=${date}`);
      const data = res?.data?.data || res?.data || [];
      setDateFilteredReservations(data.filter(r => (r.status || "").toUpperCase() !== "NO SHOW"));
    } catch (e) {
      console.error(e);
    } finally {
      setListLoading(false);
    }
  };

  // Apply initialData when it changes (from room master cell click or navigation state)
  useEffect(() => {
    const d = initialData || initialDataFromState;
    if (d) {
      const activeId = d.id || d.reservation_id || d.check_in_id || d.booking_id;

      // 1. SET EDIT MODE IMMEDIATELY (to hide the list table)
      if (activeId) setEditId(activeId);

      // 2. IMMEDIATE FILL: Populate boxes with what we already have in sidebar
      setFormData(prev => ({
        ...prev,
        ...d,
        id: activeId || prev.id,
        guest_name: d.guest_name || d.check_in_guest_name || d.booking_guest_name || prev.guest_name || "",
        mobile_no: d.phone_no || d.mobile_no || d.guest_phone_no || d.phone || prev.mobile_no || "",
        gross_amount: String(d.total_gross_amt || d.gross_amount || d.grand_total || prev.gross_amount || ""),
        advance: String(d.advance_amt !== undefined ? d.advance_amt : (d.advance || d.advance_paid || prev.advance || "0")),
        balance: String(d.balance_amt !== undefined ? d.balance_amt : (d.balance || d.balance_amount || prev.balance || "")),
        summary: d.summary || prev.summary || null,
        checked_in_rooms_count: d.summary?.checked_in_rooms_count !== undefined ? d.summary.checked_in_rooms_count : (d.checked_in_rooms_count || prev.checked_in_rooms_count || 0),
        checked_in_rooms_list: d.summary?.checked_in_rooms_list || d.checked_in_rooms_list || prev.checked_in_rooms_list || "",
        low_price: d.low_price !== undefined ? Boolean(d.low_price === true || d.low_price === 1 || d.low_price === "1" || d.low_price === "true") : prev.low_price,
        low_price_approved: d.low_price_approved !== undefined ? Boolean(d.low_price_approved === true || d.low_price_approved === 1 || d.low_price_approved === "1" || d.low_price_approved === "true" || d.is_low_price_approved === 1) : prev.low_price_approved,
      }));

      // 3. DEEP FETCH: Get full database details
      if (activeId && activeId !== "MAINTENANCE" && activeId !== "ROOM_SHIFT") {
        if (editId !== activeId) {
          handleEdit({ ...d, id: activeId });
        }
      }
    } else {
      // Reset if closed
      setEditId(null);
    }
  }, [initialData, initialDataFromState, editId]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [resComps, resRooms, resBookTypes, resReservations, resFood, resPay, resRef, resRem, resPayStatus] = await Promise.all([
        api.get("api/company-masters"),
        api.get("api/room-types"),
        api.get("api/booking-types"),
        api.get("api/reservations"),
        api.get("api/food-plans"),
        api.get("api/payment-modes"),
        api.get("api/reference-options"),
        api.get("api/remark-options"),
        api.get("api/payment-statuses")
      ]);

      setCompanies(resComps?.data?.data || resComps?.data || []);
      setRoomTypes(resRooms?.data?.data || resRooms?.data || []);
      setBookingTypes(resBookTypes?.data?.data || resBookTypes?.data || []);
      setReservations(resReservations?.data?.data || resReservations?.data || []);

      setOptions({
        foodPlans: resFood?.data?.data || resFood?.data || [],
        paymentModes: resPay?.data?.data || resPay?.data || [],
        referenceOptions: resRef?.data?.data || resRef?.data || [],
        remarkOptions: resRem?.data?.data || resRem?.data || [],
        paymentStatuses: resPayStatus?.data?.data || resPayStatus?.data || []
      });

      setFormData(prev => ({
        ...prev,
        payment_status: prev.payment_status || "",
        payment_mode: prev.payment_mode || ""
      }));

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!formData.company_name || companies.length === 0) return;

    const b = (formData.booking_type || "").trim().toUpperCase();
    const r = (formData.room_type || "").trim().toUpperCase();
    const c = (formData.company_name || "").trim().toUpperCase();
    const f = (formData.food_plan || "").trim().toUpperCase();

    const companyMatches = companies.filter(comp => (comp.company_name || "").toUpperCase() === c);
    if (companyMatches.length === 0) return;

    const splitArr = (str) => (str || "").split(",").map(x => x.trim()).filter(x => x);
    const aggregate = (key, filterField, filterVal) => {
      const matches = filterVal
        ? companyMatches.filter(m => String(m[filterField] || "").trim().toUpperCase() === String(filterVal).trim().toUpperCase())
        : companyMatches;

      const all = (matches.length > 0 ? matches : companyMatches).flatMap(m => {
        let val = m[key] || "";
        if (!val) {
          if (key.includes("booking")) val = m.booking_types || m.booking_type || "";
          else if (key.includes("room")) val = m.room_types || m.room_type || "";
          else if (key.includes("payment_mode")) val = m.payment_modes || m.payment_mode || "";
          else if (key.includes("payment_status")) val = m.payment_statuses || m.payment_status || m.payment_type || "";
          else if (key.includes("payment")) val = m.payment_modes || m.payment_mode || m.payment_statuses || m.payment_status || m.payment_type || "";
          else if (key.includes("plan") || key.includes("food") || key.includes("breakfast")) val = m.breakfast_plans || m.food_plan || "";
        }
        return splitArr(val);
      });
      return [...new Set(all)].join(", ");
    };

    // Helper: check if a company row matches a booking type
    const matchesBookingType = (comp, bType) => {
      if (!bType) return true;
      const bt = (comp.booking_type || comp.booking_types || "").toUpperCase();
      return bt === bType || bt.split(",").map(x => x.trim()).includes(bType);
    };
    const matchesRoomType = (comp, rType) => {
      if (!rType) return true;
      const rt = (comp.room_type || comp.room_types || "").toUpperCase();
      return rt === rType || rt.split(",").map(x => x.trim()).includes(rType);
    };
    const matchesFoodPlan = (comp, fPlan) => {
      if (!fPlan) return false;
      const fp = (comp.breakfast_plans || comp.food_plan || "").toUpperCase();
      return fp === fPlan || fp.split(",").map(x => x.trim()).includes(fPlan);
    };

    // exactMatch: prefer row matching booking+room+food_plan, then booking+room, then first
    const foodPlanMatch = f ? (
      companyMatches.find(comp => matchesBookingType(comp, b) && matchesRoomType(comp, r) && matchesFoodPlan(comp, f)) ||
      // Secondary: match food plan + booking type only (ignore room type mismatch)
      companyMatches.find(comp => matchesBookingType(comp, b) && matchesFoodPlan(comp, f)) ||
      // Tertiary: match food plan only (any row for this company that has the food plan)
      companyMatches.find(comp => matchesFoodPlan(comp, f))
    ) : null;

    const bookingRoomMatch = companyMatches.find(comp =>
      matchesBookingType(comp, b) && matchesRoomType(comp, r)
    );

    // For config/timings: use food plan match first, then booking+room, then first
    const exactMatch = foodPlanMatch || bookingRoomMatch || companyMatches[0];

    // For RATES specifically: always prefer the food-plan-matching row when food plan is selected
    // This ensures EP rates are used for EP bookings, not CP rates
    const rateSourceRow = foodPlanMatch || bookingRoomMatch || companyMatches[0];

    // Aggregate food plans that match the selected booking type and room type
    const foodPlanMatches = companyMatches.filter(m => {
      const matchBooking = !b || String(m.booking_types || m.booking_type || "").trim().toUpperCase().split(",").map(x => x.trim()).includes(b);
      const matchRoom = !r || String(m.room_types || m.room_type || "").trim().toUpperCase().split(",").map(x => x.trim()).includes(r);
      return matchBooking && matchRoom;
    });
    const allFoodPlans = [...new Set(
      (foodPlanMatches.length > 0 ? foodPlanMatches : companyMatches).flatMap(m => splitArr(m.breakfast_plans || m.food_plan || ""))
    )].join(", ");

    const configWithFullOptions = {
      ...exactMatch,
      // Always use rates from the food-plan-specific row
      single_person_rate: rateSourceRow.single_person_rate,
      double_person_rate: rateSourceRow.double_person_rate,
      triple_person_rate: rateSourceRow.triple_person_rate,
      quad_person_rate: rateSourceRow.quad_person_rate,
      booking_types: aggregate("booking_types", "room_type", r),
      booking_type: aggregate("booking_types", "room_type", r),
      room_types: aggregate("room_types", "booking_type", b),
      room_type: aggregate("room_types", "booking_type", b),
      payment_modes: exactMatch.payment_modes || exactMatch.payment_mode || "",
      payment_statuses: exactMatch.payment_statuses || exactMatch.payment_status || exactMatch.payment_type || "",
      // Show ALL plans in dropdown; exactMatch drives the selected row's timings
      breakfast_plans: allFoodPlans || exactMatch.breakfast_plans || exactMatch.food_plan || "",
    };

    setConfig(parseConfig(configWithFullOptions));
    console.log("[RATE DEBUG] f=", f, "| foodPlanMatch=", foodPlanMatch ? { breakfast_plans: foodPlanMatch.breakfast_plans, double: foodPlanMatch.double_person_rate } : null, "| rateSourceRow rates=", { single: rateSourceRow.single_person_rate, double: rateSourceRow.double_person_rate, triple: rateSourceRow.triple_person_rate });
    console.log("[RATE DEBUG] All matching rows:", companyMatches.map(m => ({ breakfast_plans: m.breakfast_plans, food_plan: m.food_plan, booking_type: m.booking_type, room_type: m.room_type, double: m.double_person_rate })));

    const isHourlyBooking_val = b.includes("HOUR") || b.includes("HR") || r.includes("HOUR") || r.includes("HR");
    const isShortStay_val = isHourlyBooking_val || b.includes("DAYUSE") || b.includes("DAY USE") || r.includes("DAYUSE") || r.includes("DAY USE");

    const slotTime = (!editId && slotPrefill && isShortStay_val) ? slotPrefill : {};
    setFormData(prev => {
      const updates = {
        check_out_date: isShortStay_val ? prev.check_in_date : (prev.check_out_date === prev.check_in_date ? dayjs(prev.check_in_date).add(1, 'day').format("YYYY-MM-DD") : prev.check_out_date),
      };

      // Populate timings only when booking_type, room_type, and food_plan are all selected
      const hasAllSelections = prev.booking_type && prev.room_type && prev.food_plan;

      // WALKIN + MULTIPLE DAY: no default in time (staff picks it); out time = in time + master duration (time_set)
      const isWalkinMultiDay_val = c === "WALKIN" && (r.includes("MULTIPLE DAY") || b.includes("MULTIPLE DAY"));
      walkinDurationRef.current = isWalkinMultiDay_val ? (normalizeTime(exactMatch.check_out_time) || "11:00:00") : "";

      if (hasAllSelections && isWalkinMultiDay_val) {
        // no default in time: staff must pick it (save is blocked until then); out time follows (see walkinOutTime)
        const ci = prev.check_in_time || "";
        updates.check_in_time = ci;
        updates.check_out_time = walkinOutTime(ci, walkinDurationRef.current);
      } else if (hasAllSelections) {
        if (isShortStay_val && !isHourlyBooking_val) {
          // DAY USE = 12 hours: in time = master in hour (04:00), out = in + 12 h; staff can change the in time
          const ciMaster = normalizeTime(exactMatch.check_in_time) || "00:00:00";
          const ci = prev.check_in_time || slotTime.check_in_time || `${ciMaster.slice(0, 2)}:00:00`;
          updates.check_in_time = ci;
          updates.check_out_time = dayjs(`2024-01-01T${ci}`).add(12, 'hour').format("HH:mm:ss");
        } else if (!isHourlyBooking_val) {
          // Use in/out time from the exactMatch row (which already accounts for food_plan)
          const ciMaster = normalizeTime(exactMatch.check_in_time);
          const coMaster = normalizeTime(exactMatch.check_out_time);
          updates.check_in_time = ciMaster || "12:00:00";
          updates.check_out_time = coMaster || "11:00:00";
        } else {
          updates.check_in_time = prev.check_in_time || slotTime.check_in_time || "";
          updates.check_out_time = prev.check_out_time || slotTime.check_out_time || "";
        }
      } else {
        // opened from a dashboard slot: its hourly time stays while company / food plan are being picked
        updates.check_in_time = slotTime.check_in_time || "";
        updates.check_out_time = slotTime.check_out_time || "";
      }

      if (!prev.booking_id) {
        if (configWithFullOptions.booking_id_method?.toUpperCase().includes("ID AUTO")) {
          const code = configWithFullOptions.booking_id_code || "";
          const formattedNum = String(configWithFullOptions.id_start_no || 1).padStart(Number(configWithFullOptions.id_padding || 4), '0');
          updates.booking_id = `${code}${formattedNum}${configWithFullOptions.id_suffix || ""}`;
        }
      }

      const sModes = (configWithFullOptions.payment_statuses || "").split(",").map(m => m.trim().toUpperCase()).filter(Boolean);
      if (!prev.payment_status || !sModes.includes(prev.payment_status.toUpperCase())) {
        updates.payment_status = (sModes.length === 1) ? sModes[0] : "";
      }

      const pModes = (configWithFullOptions.payment_modes || "").split(",").map(m => m.trim().toUpperCase()).filter(Boolean);
      if (!prev.payment_mode || !pModes.includes(prev.payment_mode.toUpperCase())) {
        updates.payment_mode = (pModes.length === 1) ? pModes[0] : "";
      }

      const fPlans = (configWithFullOptions.breakfast_plans || "").split(",").map(m => m.trim().toUpperCase()).filter(Boolean);
      if (!prev.food_plan || !fPlans.includes(prev.food_plan.toUpperCase())) {
        updates.food_plan = (fPlans.length === 1) ? fPlans[0] : "";
      }

      const bModes = (configWithFullOptions.booking_types || "").split(",").map(m => m.trim().toUpperCase()).filter(Boolean);
      if (!prev.booking_type || !bModes.includes(prev.booking_type.toUpperCase())) {
        if (bModes.length === 1) updates.booking_type = bModes[0];
      }

      const rModes = (configWithFullOptions.room_types || "").split(",").map(m => m.trim().toUpperCase()).filter(Boolean);
      if (!prev.room_type || !rModes.includes(prev.room_type.toUpperCase())) {
        if (rModes.length === 1) updates.room_type = rModes[0];
      }

      return { ...prev, ...updates };
    });
  }, [formData.company_name, formData.booking_type, formData.room_type, formData.food_plan, companies]);

  const handleCompanyChange = async (val) => {
    const matches = companies.filter(c => (c.company_name || "").toUpperCase() === val.toUpperCase());
    if (matches.length === 0) return;

    const splitArr = (str) => (str || "").split(",").map(x => x.trim()).filter(x => x);
    const aggregate = (key) => {
      const all = matches.flatMap(m => {
        let v = m[key] || "";
        if (!v) {
          if (key.includes("booking")) v = m.booking_types || m.booking_type || "";
          else if (key.includes("room")) v = m.room_types || m.room_type || "";
        }
        return splitArr(v);
      });
      return [...new Set(all)].join(", ");
    };

    const aggregatedBTypes = splitArr(aggregate("booking_types"));
    const aggregatedRTypes = splitArr(aggregate("room_types"));
    const aggregatedPStatuses = splitArr(aggregate("payment_statuses"));
    const aggregatedFoodPlans = splitArr(aggregate("breakfast_plans"));

    let autoGeneratedId = "";
    const primaryComp = matches[0];
    const isAutoId = primaryComp.booking_id_method?.toUpperCase().includes("ID AUTO");

    if (!editId && isAutoId) {
      try {
        const idRes = await api.post("api/reservations/generate-booking-id", {
          company_name: val,
          booking_id_code: primaryComp.booking_id_code || ""
        });
        autoGeneratedId = idRes?.data?.booking_id || idRes?.booking_id || "";
      } catch (err) {
        console.error("ID Generation failed", err);
        toast.error("Cloud Booking ID Generation Failed");
      }
    }

    setFormData(prev => {
      const companyChanged = val.toUpperCase() !== (prev.company_name || "").toUpperCase();

      return {
        ...prev,
        company_name: val,
        booking_id: autoGeneratedId || (companyChanged ? "" : prev.booking_id),
        booking_type: companyChanged ? (aggregatedBTypes.length === 1 ? aggregatedBTypes[0] : "") : ((prev.booking_type && aggregatedBTypes.some(s => s.toUpperCase() === prev.booking_type.toUpperCase())) ? prev.booking_type : (aggregatedBTypes.length === 1 ? aggregatedBTypes[0] : "")),
        room_type: companyChanged ? (aggregatedRTypes.length === 1 ? aggregatedRTypes[0] : "") : ((prev.room_type && aggregatedRTypes.some(s => s.toUpperCase() === prev.room_type.toUpperCase())) ? prev.room_type : (aggregatedRTypes.length === 1 ? aggregatedRTypes[0] : "")),
        payment_status: companyChanged ? (aggregatedPStatuses.length === 1 ? aggregatedPStatuses[0] : "") : ((prev.payment_status && aggregatedPStatuses.some(s => s.toUpperCase() === prev.payment_status.toUpperCase())) ? prev.payment_status : (aggregatedPStatuses.length === 1 ? aggregatedPStatuses[0] : "")),
        food_plan: companyChanged ? (aggregatedFoodPlans.length === 1 ? aggregatedFoodPlans[0] : "") : ((prev.food_plan && aggregatedFoodPlans.some(s => s.toUpperCase() === prev.food_plan.toUpperCase())) ? prev.food_plan : (aggregatedFoodPlans.length === 1 ? aggregatedFoodPlans[0] : "")),
        // Reset dates, counts and timings as requested when company changes
        check_in_date: "",
        check_out_date: "",
        no_of_rooms: "",
        no_of_persons: "",
        check_in_time: "",
        check_out_time: "",
        // opened from a dashboard slot: keep its date / time, and its 3 / 6 HOURS when this company has it
        ...(!editId && slotPrefill ? {
          ...slotFill(slotPrefill),
          ...(aggregatedRTypes.find((x) => x.toUpperCase() === String(slotPrefill.room_type).toUpperCase())
            ? { room_type: aggregatedRTypes.find((x) => x.toUpperCase() === String(slotPrefill.room_type).toUpperCase()) } : {}),
        } : {}),
      };
    });
  };

  const validateInput = (field, value, methodString) => {
    if (!methodString || !value) return true;
    const m = methodString.toUpperCase();
    const rules = m.split(",").map(part => part.trim());
    const label = field.replace('_', ' ').replace('no', 'number').toUpperCase();

    if (rules.includes("NUMERIC") && !/^[0-9,.]*$/.test(value)) {
      toast.error(`${label} must be a number`);
      return false;
    }
    if ((rules.includes("ALPHABIT") || rules.includes("ALPHABET")) && !/^[a-zA-Z\s]*$/.test(value)) {
      toast.error(`${label} must be alphabetic characters only`);
      return false;
    }
    // ALPHANUMERIC: accept any character (letters, numbers, symbols, pipes, etc.)
    return true;
  };

  const handleInputChange = (e) => {
    let { name, value } = e.target;

    if (['guest_name', 'check_in_guest_name', 'booking_guest_name'].includes(name)) {
      value = value.replace(/[0-9]/g, '');
    }

    // Special logic for Booking ID: If multiple pipes are present, keep only the last two segments.
    // Example: "OTA | Agoda | 2020641763" -> "Agoda | 2020641763"
    if (name === "booking_id" && value && value.includes("|")) {
      const parts = value.split("|").map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        value = `${parts[parts.length - 2]} | ${parts[parts.length - 1]}`;
      }
    }

    let method = "";
    if (name === "booking_id") method = isUpdate ? (config?.upd_booking_id_method || config?.res_booking_id_method) : config?.res_booking_id_method;
    else if (name === "mobile_no") method = isUpdate ? config?.upd_phone_no_method : config?.res_phone_no_method;
    else if (name === "guest_name") method = isUpdate ? config?.upd_guest_name_method : config?.res_guest_name_method;
    else if (name === "gross_amount") method = isUpdate ? (config?.upd_gross_amount_method || config?.res_gross_amount_method) : config?.res_gross_amount_method;
    else if (name === "remark") method = isUpdate ? config?.upd_remark_method : config?.res_remark_method;
    else if (name === "reference") method = isUpdate ? config?.upd_reference_method : config?.res_reference_method;
    else if (name === "advance") method = isUpdate ? (config?.upd_advance_method || config?.res_advance_method) : config?.res_advance_method;

    if (validateInput(name, value, method)) {
      if (name === "mobile_no") {
        if (value && !/^\d*$/.test(value)) return;
        if (value.length > 10) return;
        typedPhoneRef.current = value;
      }

      if (name === "no_of_rooms" || name === "no_of_persons") {
        if (value !== "" && (parseInt(value) < 1 || isNaN(parseInt(value)))) {
          toast.error(`${name.replace(/_/g, ' ')} must be at least 1`);
          return;
        }
      }

      // Removed direct gross_amount check here to allow typing. 
      // Minimum value validation will happen on Save.

      const skipUpper = ['booking_id', 'gross_amount', 'advance', 'balance', 'mobile_no', 'check_in_time', 'check_out_time'];
      const finalValue = skipUpper.includes(name) ? value : value.toUpperCase();

      if (name === "booking_id" && config && config.booking_id_code && finalValue) {
        const requiredPrefix = String(config.booking_id_code).trim().toUpperCase();
        const enteredVal = finalValue.toUpperCase();
        if (enteredVal.length < requiredPrefix.length) {
          if (!requiredPrefix.startsWith(enteredVal)) {
            toast.error(`Booking ID must start with company code: ${requiredPrefix}`);
            return;
          }
        } else {
          if (!enteredVal.startsWith(requiredPrefix)) {
            toast.error(`Booking ID must start with company code: ${requiredPrefix}`);
            return;
          }
        }
      }

      if (name === "booking_id" && finalValue) {
        const isDuplicate = reservations.some(r =>
          String(r.id) !== String(editId) &&
          String(r.booking_id || "").trim().toUpperCase() === finalValue.trim().toUpperCase()
        );
        if (isDuplicate) {
          setIsDupModalOpen(true);
          return;
        }
        // Also check with API for cloud-side uniqueness
        checkBookingIdUniqueness(finalValue);
      }

      if (name === "no_of_rooms" && parseInt(finalValue) > 0 && formData.room_number) {
        const selected = String(formData.room_number).split(",").map(r => r.trim()).filter(Boolean);
        if (selected.length > parseInt(finalValue)) {
          toast.info(`Room ${selected.slice(parseInt(finalValue)).join(", ")} removed (No of Rooms = ${parseInt(finalValue)})`);
        }
      }

      setFormData(prev => {
        const next = { ...prev, [name]: finalValue };
        // No of rooms reduced below the rooms already selected: drop the extra rooms (keep the first ones)
        if (name === "no_of_rooms" && parseInt(finalValue) > 0 && prev.room_number) {
          const selected = String(prev.room_number).split(",").map(r => r.trim()).filter(Boolean);
          const max = parseInt(finalValue);
          if (selected.length > max) {
            next.room_number = selected.slice(0, max).join(", ");
          }
        }
        if (name === "booking_type" || name === "room_type") {
          // Reset dates, counts and timings as requested when booking or room type changes
          next.check_in_date = "";
          next.check_out_date = "";
          next.no_of_rooms = "";
          next.no_of_persons = "";
          next.check_in_time = "";
          next.check_out_time = "";
          // Note: Financial columns (advance, gross_amount) are preserved as requested.
        }
        if (name === "gross_amount" || name === "advance") {
          const g = parseFloat(stripCurrency(next.gross_amount)) || 0;
          const a = parseFloat(stripCurrency(next.advance)) || 0;
          next.balance = (g - a).toString();
        }

        // Auto-calculate check-out time for hourly bookings (3 HOURS or 6 HOURS)
        const calculateOutTime = (inTime, roomType) => {
          if (!inTime || !roomType) return null;
          const rt = roomType.toUpperCase();
          const dayUse = rt.includes("DAY USE") || rt.includes("DAYUSE");
          if (dayUse || rt.includes("3 HOUR") || rt.includes("3HR") || rt.includes("6 HOUR") || rt.includes("6HR")) {
            // DAY USE = 12 hours from the in time
            const hoursToAdd = dayUse ? 12 : (rt.includes("3 HOUR") || rt.includes("3HR")) ? 3 : 6;
            const [h, m, s] = inTime.split(":").map(Number);
            const dateObj = new Date();
            dateObj.setHours(h, m, s || 0);
            dateObj.setHours(dateObj.getHours() + hoursToAdd);

            const outH = String(dateObj.getHours()).padStart(2, '0');
            const outM = String(dateObj.getMinutes()).padStart(2, '0');
            const outS = String(dateObj.getSeconds() || 0).padStart(2, '0');
            return `${outH}:${outM}:${outS}`;
          }
          return null;
        };

        if (name === "check_in_time" || name === "room_type" || name === "booking_type") {
          const outTime = calculateOutTime(next.check_in_time, next.room_type || next.booking_type);
          if (outTime) {
            next.check_out_time = outTime;
          }
          // WALKIN + MULTIPLE DAY: up to master out time -> same time next day (24 hrs); after it -> master out time
          if (name === "check_in_time" && walkinDurationRef.current && next.check_in_time) {
            next.check_out_time = walkinOutTime(next.check_in_time, walkinDurationRef.current);
          }
        }
        return next;
      });
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (name === "gross_amount") {
      const val = parseFloat(stripCurrency(value)) || 0;
      if (!formData.low_price && !formData.low_price_approved && val < calculatedGross && val > 0) {
        toast.error(`Gross amount cannot be less than calculated amount (₹${calculatedGross})`);
      }
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setEditId(null);
    setConfig(null);
  };

  const handleDelete = async () => {
    if ((parseFloat(stripCurrency(formData.advance)) || 0) > 0) {
      toast.error("Cannot delete reservation when advance payment exists.");
      return;
    }
    if (!(await askConfirm("Are you sure you want to delete this reservation?"))) return;
    setLoading(true);
    try {
      await api.delete(`api/reservations/${editId}`);
      toast.success("Reservation deleted successfully");
      if (onClose) onClose();
      else navigate("/room-master");
    } catch (e) {
      toast.error("Failed to delete reservation");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if ((parseFloat(stripCurrency(formData.advance)) || 0) > 0) {
      toast.error("Cannot cancel reservation when advance payment exists.");
      return;
    }
    if (!(await askConfirm("Are you sure you want to cancel this reservation?"))) return;
    setLoading(true);
    try {
      await api.post(`api/reservations/${editId}/cancel`);
      toast.success("Reservation cancelled successfully");
      if (onClose) onClose();
      else navigate("/room-master");
    } catch (e) {
      toast.error("Failed to cancel reservation");
    } finally {
      setLoading(false);
    }
  };

  const handleNoShow = async () => {
    if (!(await askConfirm("Are you sure you want to mark this reservation as No-Show?"))) return;
    setLoading(true);
    try {
      await api.post(`api/reservations/${editId}/no-show`);
      toast.success("Reservation marked as No-Show successfully");
      if (onClose) onClose();
      else navigate("/room-master");
    } catch (e) {
      toast.error("Failed to mark reservation as No-Show");
    } finally {
      setLoading(false);
    }
  };

  // Refund: after Yes a voucher form opens (amount + pay mode); saved to Refund Report, Expenses and Day Amount Transactions
  const handleRefund = async () => {
    if (!(await askConfirm("Are you sure you want to process a refund for this reservation?"))) return;
    try {
      const [info, acc] = await Promise.all([
        api.get(`api/reservations/${editId}/refund-info`),
        api.get('api/expense-accounts', null, true).catch(() => null),
      ]);
      const left = parseFloat(info?.data?.left) || 0;
      if (left > 0) {
        setRefundAccounts(Array.isArray(acc?.data) ? acc.data : []);
        setRefundForm({
          paid: parseFloat(info?.data?.paid) || 0, refunded: parseFloat(info?.data?.refunded) || 0, left,
          refund_amount: left.toFixed(2), pay_mode: '', expense_account_id: '',
          phone_pay_number: formData.mobile_no || '', phone_pay_name: formData.guest_name || '', remarks: '',
        });
        return;
      }
    } catch (e) {
      toast.error("Refund details could not be loaded");
      return;
    }
    // no advance paid: nothing to give back, only the reservation is marked REFUND (as before)
    setLoading(true);
    try {
      await api.post(`api/reservations/${editId}/refund`);
      toast.success("Refund processed successfully");
      if (onClose) onClose();
      else navigate("/room-master");
    } catch (e) {
      toast.error("Failed to process refund");
    } finally {
      setLoading(false);
    }
  };

  const refundAccountsFor = (mode) => refundAccounts.filter((a) => (a.pay_mode || '').split(',').some((m) => m.trim() === mode));
  const setRefundField = (k, v) => setRefundForm((p) => {
    const n = { ...p, [k]: v };
    // a pay mode change picks that mode's account (the only one, else empty)
    if (k === 'pay_mode') {
      const opts = refundAccountsFor(v);
      n.expense_account_id = opts.length === 1 ? opts[0].id : '';
    }
    return n;
  });

  const saveRefundVoucher = async () => {
    if (!refundForm || refundSaving) return;
    const amount = parseFloat(refundForm.refund_amount) || 0;
    if (amount <= 0) return toast.error("Enter the refund amount");
    if (amount > refundForm.left) return toast.error(`Refund cannot be more than ${refundForm.left.toFixed(2)}`);
    if (!refundForm.pay_mode) return toast.error("Select the pay mode");
    if (refundAccountsFor(refundForm.pay_mode).length > 0 && !refundForm.expense_account_id) return toast.error("Select the Account Name");
    setRefundSaving(true);
    try {
      const res = await api.post(`api/reservations/${editId}/refund-voucher`, {
        refund_amount: amount,
        pay_mode: refundForm.pay_mode,
        expense_account_id: refundForm.expense_account_id || null,
        phone_pay_number: refundForm.phone_pay_number,
        phone_pay_name: refundForm.phone_pay_name,
        remarks: refundForm.remarks,
      });
      if (!res) return;
      toast.success(`Refund ${res?.data?.voucher_id || ""} saved`);
      setRefundForm(null);
      if (onClose) onClose();
      else navigate("/room-master");
    } catch (e) {
      if (!e?.response?.data?.message) toast.error("Refund could not be saved");
    } finally {
      setRefundSaving(false);
    }
  };

  const refundLabel = { color: '#8faac8', fontSize: '11px', fontWeight: 600, mb: 0.4 };
  const refundVoucherPopup = (
    <Modal open={!!refundForm} onClose={() => !refundSaving && setRefundForm(null)}>
      <Box sx={{
        position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        width: 480, maxWidth: '94vw', bgcolor: '#0c1726', color: '#e0e6f0', border: '1px solid #2a5566',
        boxShadow: 24, outline: 'none', overflow: 'hidden',
      }}>
        <Box sx={{ ...panelHeadSx, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ color: '#fff', fontSize: '15px', fontWeight: 500, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Refund Voucher</Typography>
          <Typography onClick={() => !refundSaving && setRefundForm(null)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
        </Box>
        {refundForm && (
          <Box sx={{ p: 2.5 }}>
            {/* guest + advance */}
            <Box sx={{ px: 1.5, py: 1, mb: 2, border: '1px solid #2c6f8e', background: 'linear-gradient(180deg, #0e2238 0%, #0a1a2c 100%)' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#fff' }}>{formData.guest_name}</Typography>
                <Typography sx={{ fontSize: '12px', color: '#3fa9d6' }}>{formData.booking_id}</Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 3, mt: 0.8 }}>
                <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Advance Paid: <b style={{ color: '#16e06a' }}>₹{refundForm.paid.toFixed(2)}</b></Typography>
                {refundForm.refunded > 0 && <Typography sx={{ fontSize: '12px', color: '#8faac8' }}>Refunded: <b style={{ color: '#ff6b6b' }}>₹{refundForm.refunded.toFixed(2)}</b></Typography>}
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <Box>
                <Typography sx={refundLabel}>REFUND AMOUNT</Typography>
                <TextField fullWidth size="small" type="number" value={refundForm.refund_amount}
                  onChange={(e) => setRefundField('refund_amount', e.target.value)} sx={darkField} />
              </Box>
              <Box>
                <Typography sx={refundLabel}>PAY MODE</Typography>
                <Select fullWidth size="small" displayEmpty value={refundForm.pay_mode} onChange={(e) => setRefundField('pay_mode', e.target.value)} sx={darkField}>
                  <MenuItem value="" disabled sx={{ fontSize: '12px' }}><em>Select Mode</em></MenuItem>
                  <MenuItem value="CASH" sx={{ fontSize: '12px' }}>CASH</MenuItem>
                  <MenuItem value="UPI" sx={{ fontSize: '12px' }}>UPI</MenuItem>
                </Select>
              </Box>
              {refundForm.pay_mode && refundAccountsFor(refundForm.pay_mode).length > 0 && (
                <Box sx={{ gridColumn: '1 / -1' }}>
                  <Typography sx={refundLabel}>ACCOUNT NAME</Typography>
                  <Select fullWidth size="small" displayEmpty value={refundForm.expense_account_id} onChange={(e) => setRefundField('expense_account_id', e.target.value)} sx={darkField}>
                    <MenuItem value="" disabled sx={{ fontSize: '12px' }}><em>Select Account</em></MenuItem>
                    {refundAccountsFor(refundForm.pay_mode).map((a) => <MenuItem key={a.id} value={a.id} sx={{ fontSize: '12px' }}>{a.account_name}</MenuItem>)}
                  </Select>
                </Box>
              )}
              {refundForm.pay_mode === 'UPI' && (
                <>
                  <Box>
                    <Typography sx={refundLabel}>PHONE PAY NUMBER</Typography>
                    <TextField fullWidth size="small" value={refundForm.phone_pay_number} onChange={(e) => setRefundField('phone_pay_number', e.target.value)} sx={darkField} />
                  </Box>
                  <Box>
                    <Typography sx={refundLabel}>PHONE PAY NAME</Typography>
                    <TextField fullWidth size="small" value={refundForm.phone_pay_name} onChange={(e) => setRefundField('phone_pay_name', e.target.value.toUpperCase())} sx={darkField} />
                  </Box>
                </>
              )}
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography sx={refundLabel}>REMARKS</Typography>
                <TextField fullWidth size="small" value={refundForm.remarks} placeholder="Optional" onChange={(e) => setRefundField('remarks', e.target.value)} sx={darkField} />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 2, mt: 2.5 }}>
              <Button disabled={refundSaving} onClick={() => setRefundForm(null)} sx={popBtn('#ff0000', glossBtn('#ff0000', '36px'))}>Close</Button>
              <Button disabled={refundSaving} onClick={saveRefundVoucher} sx={popBtn('#00be0d', glossBtn('#00be0d', '36px'))}>
                {refundSaving ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : 'Save Refund'}
              </Button>
            </Box>
          </Box>
        )}
      </Box>
    </Modal>
  );

  const handleSave = async () => {
    if (slotBlocked) { toast.error("Rooms not available for this time. Pick one of the possible times below."); return; }
    if (!(await askConfirm("Are you sure you want to save this reservation?"))) return;
    const errorList = [];

    if (!formData.company_name) errorList.push("Company Name");
    if (!formData.check_in_date) errorList.push("Check In Date");
    if (!formData.no_of_rooms) errorList.push("No of Rooms");
    if (!formData.no_of_persons) errorList.push("No of Persons");

    const checkVisible = (key, method) => {
      const m = (method || "").toUpperCase();
      if (m && !m.includes("HIDE") && !formData[key]) {
        errorList.push(key.replace(/_/g, " ").toUpperCase());
      }
    };

    if (config) {
      checkVisible("guest_name", isUpdate ? config.upd_guest_name_method : config.res_guest_name_method);
      checkVisible("booking_id", isUpdate ? (config.upd_booking_id_method || config.res_booking_id_method) : config.res_booking_id_method);
      checkVisible("mobile_no", isUpdate ? config.upd_phone_no_method : config.res_phone_no_method);
      checkVisible("gross_amount", isUpdate ? config.upd_gross_amount_method : config.res_gross_amount_method);
      checkVisible("advance", isUpdate ? config.upd_advance_method : config.res_advance_method);
    }

    if (!formData.booking_type) errorList.push("Booking Type");
    if (!formData.room_type) errorList.push("Room Type");
    if (!formData.food_plan) errorList.push("Food Plan");

    // HOUSE GUEST bookings must say who referred them; Reference stays optional for every other company
    const referenceMethod = String((isUpdate ? config?.upd_reference_method : config?.res_reference_method) || "").toUpperCase();
    if (String(formData.company_name || "").replace(/\s/g, "").toUpperCase() === "HOUSEGUEST"
      && !referenceMethod.includes("HIDE") && !String(formData.reference || "").trim()) {
      errorList.push("Reference");
    }

    // Enforce Time selection for 3/6 Hours short stays with specific error messages
    const rTypeUpper = (formData.room_type || "").toUpperCase();
    const bTypeUpper = (formData.booking_type || "").toUpperCase();

    const isWalkinMultiDay = (formData.company_name || "").trim().toUpperCase() === "WALKIN"
      && (rTypeUpper.includes("MULTIPLE DAY") || bTypeUpper.includes("MULTIPLE DAY"));
    if (isWalkinMultiDay && !formData.check_in_time) {
      toast.error("PLEASE SELECT IN TIME");
      return;
    }

    if (rTypeUpper.includes("3 HOUR") || rTypeUpper.includes("3HR") || bTypeUpper.includes("3 HOUR") || bTypeUpper.includes("3HR")) {
      if (!formData.check_in_time) {
        toast.error("PLEASE SELECT 3 HOURS TIME");
        return;
      }
    } else if (rTypeUpper.includes("6 HOUR") || rTypeUpper.includes("6HR") || bTypeUpper.includes("6 HOUR") || bTypeUpper.includes("6HR")) {
      if (!formData.check_in_time) {
        toast.error("PLEASE SELECT 6 HOURS TIME");
        return;
      }
    }





    if (!formData.payment_status) errorList.push("Payment Status");
    // Update page: pay mode is locked (advance is added with the Advance button, which asks its own mode)
    if (!isUpdate && (parseFloat(formData.advance) || 0) > 0 && !formData.payment_mode) errorList.push("Payment Mode");

    if (errorList.length > 0) {
      toast.error(`Please enter required fields: ${errorList.join(", ")}`);
      return;
    }

    if (config && config.booking_id_code && formData.booking_id) {
      const requiredPrefix = String(config.booking_id_code).trim().toUpperCase();
      const enteredCode = String(formData.booking_id).trim().toUpperCase();
      if (requiredPrefix && !enteredCode.startsWith(requiredPrefix)) {
        toast.error(`Invalid Booking ID. It must start with the company code: ${requiredPrefix}`);
        return;
      }
    }

    if (formData.mobile_no && formData.mobile_no.length !== 10) {
      toast.error("Mobile number must be 10 digits");
      return;
    }

    if (capError) {
      toast.error(capError);
      return;
    }

    if (!formData.low_price && !formData.low_price_approved && (parseFloat(formData.gross_amount) || 0) < calculatedGross) {
      toast.error(`Gross amount cannot be less than calculated amount (₹${calculatedGross})`);
      return;
    }

    const payload = {
      company_name: String(formData.company_name || ""),
      guest_name: String(formData.guest_name || ""),
      booking_id: String(formData.booking_id || ""),
      food_plan: String(formData.food_plan || ""),
      phone_no: String(formData.mobile_no || ""),
      booking_type: String(formData.booking_type || ""),
      room_type: String(formData.room_type || ""),
      reference: String(formData.reference || ""),
      remark: String(formData.remark || ""),
      check_in_date: formData.check_in_date,
      check_out_date: formData.check_out_date || formData.check_in_date,
      no_of_nights: dayjs(formData.check_out_date || formData.check_in_date).diff(dayjs(formData.check_in_date), 'day') || 1,
      check_in_time: String(formData.check_in_time || "12:00 PM"),
      check_out_time: String(formData.check_out_time || "11:00 AM"),
      no_of_rooms: parseInt(formData.no_of_rooms) || 0,
      no_of_persons: parseInt(formData.no_of_persons) || 0,
      total_gross_amt: parseFloat(formData.gross_amount) || 0,
      advance_amt: parseFloat(formData.advance) || 0,
      balance_amt: parseFloat(formData.balance) || 0,
      pay_mode: String(formData.payment_mode || ""),
      status: String(formData.status || "CONFIRMED").toUpperCase(),
      payment_status: String(formData.payment_status || "PENDING").toUpperCase(),
      is_room_reserved: !!formData.is_room_reserved,
      room_number: formData.room_number,
      reserved_username: formData.reserved_username || localStorage.getItem("user_name") || "SESHU",
      low_price: Boolean(formData.low_price),
      low_price_approved: Boolean(formData.low_price_approved) ? 1 : 0,
      hike_price: parseFloat(formData.gross_amount || formData.room_charges || formData.hike_price || 0),
      hike_price_formatted: parseFloat(formData.gross_amount || formData.room_charges || formData.hike_price || 0).toFixed(2),
      hike_amount: parseFloat(formData.gross_amount || formData.room_charges || formData.hike_price || 0),
      price_hike: parseFloat(formData.gross_amount || formData.room_charges || formData.hike_price || 0)
    };

    setLoading(true);
    try {
      if (editId) {
        await api.put(`api/reservations/${editId}`, payload);
        toast.success("Reservation updated");
      } else {
        await api.post("api/reservations", payload);
        toast.success("Reservation saved");
      }
      showRoomsLeft(payload.check_in_date, payload.check_out_date);
      handleReset();
      fetchInitialData();
      if (onClose) onClose();
      navigate("/room-master");
    } catch (e) {
      if (e.response && e.response.data && e.response.data.errors) {
        const errors = Object.values(e.response.data.errors).flat().join(", ");
        toast.error(`Error: ${errors}`);
      } else {
        toast.error(e.response?.data?.message || "Failed to save reservation");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (targetIdInput) => {
    let rowId = (typeof targetIdInput === 'object' ? targetIdInput.id : targetIdInput) || editId;
    if (!rowId || rowId === "undefined") return;

    setEditId(rowId);
    setListLoading(true);

    try {
      let data = null;

      // STEP 1: Try Check-Ins API (Mirroring CheckinUpdate.js logic)
      try {
        const allRes = await api.get("api/check-ins");
        const list = allRes?.data?.data || allRes?.data || [];
        const found = list.find(c => String(c.id) === String(rowId)) ||
          list.find(c => String(c.reservation_id) === String(rowId)) ||
          list.find(c => String(c.booking_id) === String(rowId));


        if (found) {
          data = found;
          try {
            const singleRes = await api.get(`api/check-ins/${found.id}`);
            let singleData = singleRes?.data?.data || singleRes?.data;
            if (Array.isArray(singleData) && singleData.length > 0) singleData = singleData[0];
            if (singleData && typeof singleData === 'object') data = { ...data, ...singleData };
          } catch (e) { }
        }
      } catch (err) { }

      // STEP 2: Try Reservations API if not found or if preferred
      if (!data) {
        try {
          const res2 = await api.get(`api/reservations/${rowId}`);
          data = res2?.data?.data || res2?.data;
          if (Array.isArray(data) && data.length > 0) data = data[0];
        } catch (e) { }
      }

      // STEP 3: Current Guest Fallback
      if (!data && (typeof targetIdInput === 'object' && targetIdInput.room_number)) {
        try {
          const guestRes = await api.get(`api/room-masters/current-guest?room_number=${targetIdInput.room_number}`);
          data = guestRes?.data?.data || guestRes?.data;
          if (Array.isArray(data) && data.length > 0) data = data[0];
        } catch (e) { }
      }

      // STEP 4: Map Data with Aggressive Fallbacks
      if (data && typeof data === 'object') {
        const mappedPaymentStatus = String(data.payment_status || data.pay_status || data.payment_type || "").trim().toUpperCase();
        const mappedStatus = String(data.status || (typeof targetIdInput === 'object' ? targetIdInput.status : "") || "CONFIRMED").trim().toUpperCase();

        setFormData(prev => ({
          ...prev,
          ...data,
          id: data.id || rowId,
          guest_name: data.guest_name || data.check_in_guest_name || data.booking_guest_name || prev.guest_name || "",
          mobile_no: data.phone_no || data.mobile_no || data.guest_phone_no || data.phone || prev.mobile_no || "",
          gross_amount: String(data.total_gross_amt || data.gross_amount || data.total_gross || prev.gross_amount || ""),
          advance: String(data.advance_amt !== undefined ? data.advance_amt : (data.advance || data.advance_paid || prev.advance || "0")),
          balance: String(data.balance_amt !== undefined ? data.balance_amt : (data.balance || data.balance_amount || prev.balance || "")),
          payment_status: mappedPaymentStatus || prev.payment_status,
          status: mappedStatus,
          payment_mode: data.pay_mode || data.payment_mode || prev.payment_mode || "",
          check_in_date: data.check_in_date || prev.check_in_date || "",
          check_out_date: data.check_out_date || prev.check_out_date || "",
          room_type: data.room_type ? String(data.room_type).toUpperCase() : (prev.room_type || ""),
          booking_type: data.booking_type ? String(data.booking_type).toUpperCase() : (prev.booking_type || ""),
          company_name: data.company_name ? String(data.company_name).toUpperCase() : (prev.company_name || ""),
          reserved_username: data.reserved_username || data.reserved_by || data.user_name || data.created_by || data.username || prev.reserved_username || "SESHU",
          summary: data.summary || prev.summary || null,
          checked_in_rooms_count: data.summary?.checked_in_rooms_count !== undefined ? data.summary.checked_in_rooms_count : (data.checked_in_rooms_count || prev.checked_in_rooms_count || 0),
          checked_in_rooms_list: data.summary?.checked_in_rooms_list || data.checked_in_rooms_list || prev.checked_in_rooms_list || "",
          low_price: data.low_price !== undefined ? Boolean(data.low_price === true || data.low_price === 1 || data.low_price === "1" || data.low_price === "true") : prev.low_price,
          low_price_approved: data.low_price_approved !== undefined ? Boolean(data.low_price_approved === true || data.low_price_approved === 1 || data.low_price_approved === "1" || data.low_price_approved === "true" || data.is_low_price_approved === 1) : prev.low_price_approved,
        }));


        if (data.company_name) {
          handleCompanyChange(data.company_name);
        }
      } else if (typeof targetIdInput === 'object') {
        // Ultra-Fallback: ensure fields match even in original object
        setFormData(prev => ({
          ...prev,
          ...targetIdInput,
          guest_name: targetIdInput.guest_name || targetIdInput.check_in_guest_name || targetIdInput.booking_guest_name || prev.guest_name || "",
          mobile_no: targetIdInput.phone_no || targetIdInput.mobile_no || targetIdInput.guest_phone_no || targetIdInput.phone || prev.mobile_no || "",
          low_price: targetIdInput.low_price !== undefined ? Boolean(targetIdInput.low_price === true || targetIdInput.low_price === 1 || targetIdInput.low_price === "1" || targetIdInput.low_price === "true") : prev.low_price,
          low_price_approved: targetIdInput.low_price_approved !== undefined ? Boolean(targetIdInput.low_price_approved === true || targetIdInput.low_price_approved === 1 || targetIdInput.low_price_approved === "1" || targetIdInput.low_price_approved === "true" || targetIdInput.is_low_price_approved === 1) : prev.low_price_approved,
        }));
      }
    } catch (e) {
      console.error("Deep fetch failed", e);
    } finally {
      setListLoading(false);
    }
  };

  const getOpt = (fieldKey, fallback) => {
    if (!config) return [];
    const singular = fieldKey.replace(/_statuses$/, '_status').replace(/_modes$/, '_mode').replace(/_types$/, '_type').replace(/s$/, '');
    const plural = fieldKey.endsWith('s') ? fieldKey : `${fieldKey}s`;

    let str = "";
    if (fieldKey === "payment_statuses" || fieldKey === "payment_status") {
      str = config.payment_statuses || config.payment_status || config.payment_type || "";
    } else if (fieldKey === "breakfast_plans" || fieldKey === "food_plan") {
      str = config.breakfast_plans || config.food_plan || "";
    } else {
      str = config[fieldKey] || config[plural] || config[singular] || "";
    }

    if (str) {
      if (str.toUpperCase().trim() === "ALL") return fallback;
      const parts = [...new Set(str.split(",").map(x => x.trim()).filter(x => x))];
      return parts.map(name => ({ name }));
    }
    // If config exists but no specific plans are defined, return empty list
    return [];
  };

  const renderConfigField = (name, label, method, type, listOptions = [], extraProps = {}) => {
    const m = method?.toUpperCase() || "TEXT ENTER";
    const isHidden = m === "HIDE";
    const currentVal = isHidden ? "" : formData[name];

    // Field is no longer completely removed when hidden, but will be disabled.

    const handlePaste = (e) => {
      if (name === 'mobile_no') {
        const pasteData = e.clipboardData.getData('text');
        const digitsOnly = pasteData.replace(/\D/g, '');
        if (digitsOnly.length > 0 && digitsOnly.length < 10) {
          e.preventDefault();
          toast.error("Invalid Paste: Phone number must be exactly 10 digits");
        }
      }
    };

    const isCopyPaste = m.includes("COPY PASTE") || m.includes("COPY-PASTE") || m.includes("COPYPASTE");
    const isTextAllowed = m.includes("TEXT") || m.includes("BOTH") || m.includes("ENTER") || !isCopyPaste;

    const handleKeyDown = (e) => {
      // Only block typing if Copy-Paste is required AND Text entry is NOT allowed
      if (isCopyPaste && !isTextAllowed && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
      }
    };

    const isSelect = m === "SELECT BOX" || m === "LIST BOX" || m === "LISTBOX";
    let fieldNode;

    if (isSelect) {
      const pluralKey = name === 'booking_type' ? 'booking_types' :
        name === 'room_type' ? 'room_types' :
          name === 'food_plan' ? 'breakfast_plans' :
            name === 'payment_mode' ? 'payment_modes' : name;
      const allowedItems = config?.[pluralKey] || config?.[name] || "";
      let filtered = allowedItems ? listOptions.filter(o => {
        const val = o.option_name || o.name || o.type_name || o.mode_name || o.plan_name;
        return allowedItems.split(",").map(x => x.trim()).includes(val);
      }) : [...listOptions];

      // CRITICAL: Ensure current value is ALWAYS in the options list so MUI Select can display it
      if (currentVal && !filtered.some(o => (o.option_name || o.name || o.type_name || o.mode_name || o.plan_name) === currentVal)) {
        filtered.push({ name: currentVal, option_name: currentVal });
      }

      fieldNode = (
        <Select
          fullWidth size="small" name={name} value={currentVal}
          onChange={handleInputChange} disabled={isPartiallyCheckedIn || isHidden || (filtered.length <= 1) || (name === "payment_mode" && isUpdate)}
          // Update page: pay mode is locked and shows only "Select" (the saved mode is not shown)
          {...(name === "payment_mode" && isUpdate ? { displayEmpty: true, renderValue: () => <em>Select</em> } : {})}
          IconComponent={filtered.length <= 1 ? () => null : undefined}
          sx={darkField}
          MenuProps={{
            PaperProps: {
              sx: { bgcolor: '#1a2035', color: '#e0e6f0', border: '1px solid #3a4a6b', '& .MuiMenuItem-root:hover': { bgcolor: '#253050' } }
            }
          }}
        >
          <MenuItem value="" sx={{ color: '#8899bb', fontSize: '12px' }}><em>-- Select {label} --</em></MenuItem>
          {filtered.map((o, idx) => {
            const val = o.option_name || o.name || o.type_name || o.mode_name || o.plan_name;
            return <MenuItem key={idx} value={val} sx={{ color: '#e0e6f0', fontSize: '12px', fontWeight: '400' }}>{val}</MenuItem>;
          })}
        </Select>
      );
    } else {
      // "ID AUTO" also matches the saved spelling "ID AUTO GENEARATE": an auto-generated Booking ID is locked
      const isDisabled = isPartiallyCheckedIn || (name === "booking_id" && m.includes("ID AUTO")) || name === "balance" || isHidden || (name === "advance" && isUpdate);
      const isCurrencyField = name === "gross_amount" || name === "advance" || name === "balance";
      const isFocused = focusedField === name;
      const displayVal = (isCurrencyField && !isFocused) ? formatCurrency(currentVal) : currentVal;

      fieldNode = (
        <TextField
          autoComplete="off"
          fullWidth size="small" name={name} value={displayVal}
          onChange={(e) => {
            if (isCurrencyField) {
              const raw = e.target.value.replace(/[^0-9.]/g, "");
              // Allow only one decimal point
              const parts = raw.split('.');
              const sanitized = parts[0] + (parts.length > 1 ? '.' + parts.slice(1).join('') : '');
              handleInputChange({ target: { name, value: sanitized } });
            } else {
              handleInputChange(e);
            }
          }}
          onFocus={() => setFocusedField(name)}
          onKeyDown={handleKeyDown} onPaste={handlePaste}
          onBlur={(e) => {
            setFocusedField(null);
            handleBlur(e);
          }}
          disabled={isDisabled} multiline={name === 'remark'} rows={name === 'remark' ? 3 : 1}
          placeholder={isCopyPaste ? "Paste..." : ""}
          sx={{
            ...darkField,
            ...(name === 'remark' ? {
              height: 'auto',
              '& .MuiOutlinedInput-root': { height: 'auto', minHeight: '80px', alignItems: 'flex-start', color: '#e0e6f0', bgcolor: 'transparent', fontSize: '12px !important' },
              '& .MuiInputBase-input': { textAlign: 'left !important' }
            } : {}),
            ...(isHidden ? { opacity: 0.6 } : {})
          }}
        />
      );
    }

    return (
      <Box sx={{ mb: 0.8 }} key={name}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '20px', mb: 0 }}>
          <Typography sx={getDarkLabel()}>{label}</Typography>
          {name === 'gross_amount' && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {/* 1st Checkbox: Allow Low Price (Sets low_price = true) */}
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={Boolean(formData.low_price)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData(prev => ({ ...prev, low_price: checked }));
                    }}
                    sx={{
                      color: '#FF9800',
                      '&.Mui-checked': { color: '#FF9800' },
                      p: 0,
                      height: '14px',
                      width: '14px',
                      mr: 0.5
                    }}
                  />
                }
                label={
                  <Typography sx={{ color: '#FF9800', fontSize: '9.5px', fontWeight: 'bold', lineHeight: 1 }}>
                    Allow
                  </Typography>
                }
                // shown after Approve (Approve first, Allow last)
                sx={{ m: 0, height: '14px', order: 2 }}
              />

              {/* 2nd Checkbox: Approve Low Price (Super Admin Only - Sets low_price_approved = true) */}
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
                      sx={{
                        color: '#4CAF50',
                        '&.Mui-checked': { color: '#4CAF50' },
                        p: 0,
                        height: '14px',
                        width: '14px',
                        mr: 0.5
                      }}
                    />
                  }
                  label={
                    <Typography sx={{ color: '#4CAF50', fontSize: '9.5px', fontWeight: 'bold', lineHeight: 1 }}>
                      Approve
                    </Typography>
                  }
                  sx={{ m: 0, height: '14px' }}
                />
              )}
            </Box>
          )}
          {name === 'mobile_no' && hasPhoneHistory && (
            <Typography
              onClick={() => fetchPhoneHistory(formData.mobile_no)}
              sx={{
                color: '#FFD700',
                fontSize: '10px',
                fontWeight: 'bold',
                cursor: 'pointer',
                textDecoration: 'none',
                border: '1px solid #FFD700',
                px: 0.5,
                borderRadius: '2px',
                animation: 'pulse 1.5s infinite ease-in-out',
                ...pulseStyle,
                '&:hover': { color: '#fff', bgcolor: '#FFD700' }
              }}
            >
              VIEW HISTORY (FOUND!)
            </Typography>
          )}

          {name === 'advance' && (parseFloat(formData.advance) || 0) > 0 && (
            <Typography
              onClick={handleOpenAdvModal}
              sx={{
                color: '#FFD700', fontSize: '9px', fontWeight: 'bold', cursor: 'pointer',
                border: '1px solid #FFD700', px: 0.5, borderRadius: '2px',
                '&:hover': { bgcolor: '#FFD700', color: '#000' }
              }}
            >
              PAY HISTORY
            </Typography>
          )}
        </Box>
        {fieldNode}
      </Box>
    );
  };

  const nights = (formData.check_in_date && formData.check_out_date)
    ? dayjs(formData.check_out_date).diff(dayjs(formData.check_in_date), 'day')
    : 0;
  const bType = (formData.booking_type || "").toUpperCase();
  const rType = (formData.room_type || "").toUpperCase();
  const isHourlyBooking = bType.includes("HOUR") || bType.includes("HR") || rType.includes("HOUR") || rType.includes("HR");
  // WALKIN + MULTIPLE DAY: staff picks the in time (out time = in time + master duration)
  const isWalkinMultiDayForm = (formData.company_name || "").trim().toUpperCase() === "WALKIN"
    && (bType.includes("MULTIPLE DAY") || rType.includes("MULTIPLE DAY"));
  const isShortStay = isHourlyBooking || bType.includes("DAYUSE") || bType.includes("DAY USE") || rType.includes("DAYUSE") || rType.includes("DAY USE");

  const paymentOptions = (() => {
    const baseOpts = getOpt("payment_statuses", options.paymentStatuses.map(ps => ({ name: ps.status_name || ps.name })));
    const current = (formData.payment_status || "").toUpperCase().trim();
    const allOpts = baseOpts.map(o => ({ ...o, name: (o.name || "").toUpperCase().trim() }));
    if (current && !allOpts.some(o => o.name === current)) {
      allOpts.push({ name: current });
    }
    return allOpts;
  })();

  if (isMobile) {
    return (
      <>
      {oldGuestPopup}
      {confirmPopup}
      {refundVoucherPopup}
      <MobileReservationForm
        formData={formData}
        setFormData={setFormData}
        handleInputChange={handleInputChange}
        handleCompanyChange={handleCompanyChange}
        handleBlur={handleBlur}
        companies={companies}
        roomTypes={roomTypes}
        bookingTypes={bookingTypes}
        options={options}
        config={config}
        loading={loading}
        editId={editId}
        isUpdate={isUpdate}
        isPartiallyCheckedIn={isPartiallyCheckedIn}
        TIME_OPTIONS={TIME_OPTIONS}
        hasPhoneHistory={hasPhoneHistory}
        fetchPhoneHistory={fetchPhoneHistory}
        availableRooms={availableRooms}
        isRoomModalOpen={isRoomModalOpen}
        setIsRoomModalOpen={setIsRoomModalOpen}
        roomLoading={roomLoading}
        fetchAvailableRooms={fetchAvailableRooms}
        handleRoomSelect={handleRoomSelect}
        handleSave={handleSave}
        handleCancel={handleCancel}
        handleDelete={handleDelete}
        handleNoShow={handleNoShow}
        handleRefund={handleRefund}
        handleReset={handleReset}
        handleOpenAdvModal={handleOpenAdvModal}
        navigate={navigate}
        onClose={onClose}
        calculatedGross={calculatedGross}
        capError={capError}
        slotInfo={slotInfo}
        slotChecking={slotChecking}
        slotBlocked={slotBlocked}
        pickSlot={pickSlot}
        showRefundWithCancel={showRefundWithCancel}
        checkBookingIdUniqueness={checkBookingIdUniqueness}
      />
      </>
    );
  }

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 1, px: 2, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>
      <Grid container spacing={1} sx={{ width: '100%', maxWidth: '1600px' }}>
        {/* LEFT BOX: FORM */}
        <Grid size={{ xs: 12, md: 'auto' }} sx={{ width: { xs: '100%', md: '490px' }, flexShrink: 0 }}>
          <Box sx={{ bgcolor: '#0c1726', color: '#e0e6f0', border: '1px solid #2a5566', borderRadius: '0px', overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={panelHeadSx}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>
                {isUpdate ? 'Reservation Update Page' : 'Reservation Page'}
              </Typography>
            </Box>

            <Box sx={{ px: 2, pt: 1, pb: 1.5, flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Grid container columnSpacing={2.5}>
                {/* Column 1 of Form */}
                <Grid item xs={6} size={6} sx={{ minWidth: 0 }}>
                  <Box sx={{ mb: 0.8 }}>
                    <Typography sx={getDarkLabel()}>Company Name</Typography>
                    <Select size="small" name="company_name" value={formData.company_name}
                      disabled={isPartiallyCheckedIn}
                      onChange={(e) => handleCompanyChange(e.target.value)} sx={{ ...darkField, width: '100%' }}>
                      <MenuItem value=""><em>Select Company</em></MenuItem>
                      {[...new Set(companies.map(c => (c.company_name || "").toUpperCase()))].filter(Boolean).map((name, idx) => (
                        <MenuItem key={idx} value={name}>{name}</MenuItem>
                      ))}
                    </Select>
                  </Box>

                  {renderConfigField("guest_name", "Guest Name", isUpdate ? config?.upd_guest_name_method : config?.res_guest_name_method, isUpdate ? config?.upd_guest_name_type : config?.res_guest_name_type, [])}
                  {renderConfigField("booking_id", "Booking ID", isUpdate ? (config?.upd_booking_id_method || config?.res_booking_id_method) : config?.res_booking_id_method, isUpdate ? (config?.upd_booking_id_type || config?.res_booking_id_type) : config?.res_booking_id_type, [])}
                  {renderConfigField("mobile_no", "Phone Number", isUpdate ? config?.upd_phone_no_method : config?.res_phone_no_method, isUpdate ? config?.upd_phone_no_type : config?.res_phone_no_type, [])}
                  {renderConfigField("room_type", "Booking Type", "SELECT BOX", "TEXT", getOpt("room_types", roomTypes.map(t => ({ name: t.type_name || t.name }))))}
                  {renderConfigField("booking_type", "Room Type", "SELECT BOX", "TEXT", getOpt("booking_types", bookingTypes.map(t => ({ name: t.type_name || t.name }))))}
                  {renderConfigField("food_plan", "Food Plan", "SELECT BOX", "TEXT", getOpt("breakfast_plans", options.foodPlans.map(t => ({ name: t.plan_name || t.name }))))}
                  {renderConfigField("reference", "Reference", isUpdate ? (config?.upd_reference_method || config?.res_reference_method) : config?.res_reference_method, isUpdate ? (config?.upd_reference_type || config?.res_reference_type) : config?.res_reference_type, getOpt("reference", options.referenceOptions))}
                  {renderConfigField("remark", "Remark", isUpdate ? config?.upd_remark_method : config?.res_remark_method, isUpdate ? config?.upd_remark_type : config?.res_remark_type, getOpt("remark", options.remarkOptions))}
                </Grid>

                {/* Column 2 of Form */}
                <Grid item xs={6} size={6} sx={{ minWidth: 0 }}>
                  <Box sx={{ width: '100%' }}>
                    <Box sx={{ mb: 0.8 }}>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Box sx={{ flexGrow: 1 }}>
                          <Typography sx={getDarkLabel()}>Check In & Check Out Date</Typography>
                        </Box>
                        <Typography sx={{ ...getDarkLabel(), width: '40px', textAlign: 'center' }}>Nights</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, height: '32px', overflow: 'visible' }}>
                        <Box sx={{ flexGrow: 1, minWidth: 0, height: '32px', '& .react-datepicker-wrapper, & .react-datepicker__input-container': { display: 'block', width: '100%', height: '32px' } }}>
                          <DatePicker
                            disabled={isPartiallyCheckedIn}
                            selectsRange={!isShortStay}
                            // a user may pick yesterday onwards only; admin / super admin any date
                            minDate={(localStorage.getItem("role") || "").toLowerCase() === "user" ? dayjs().subtract(1, "day").startOf("day").toDate() : null}
                            selected={isShortStay ? toDate(formData.check_in_date) : undefined}
                            startDate={!isShortStay ? toDate(formData.check_in_date) : undefined}
                            endDate={!isShortStay ? toDate(formData.check_out_date) : undefined}
                            onChange={(update) => {
                              if (isShortStay) {
                                const d = dayjs(update).format("YYYY-MM-DD");
                                setFormData(prev => ({ ...prev, check_in_date: d, check_out_date: d }));
                              } else {
                                const [start, end] = update;
                                setFormData(prev => ({
                                  ...prev,
                                  check_in_date: start ? dayjs(start).format("YYYY-MM-DD") : prev.check_in_date,
                                  check_out_date: end ? dayjs(end).format("YYYY-MM-DD") : ""
                                }));
                              }
                            }}
                            dateFormat="dd-MM-yyyy"
                            customInput={
                              <Box sx={{ ...darkField, display: 'flex', alignItems: 'center', height: '32px', px: 1, cursor: 'pointer', justifyContent: 'center', color: '#ffffff', fontSize: '12px', position: 'relative' }}>
                                {(!formData.check_in_date && !formData.check_out_date) ? (
                                  <EventIcon sx={{ fontSize: 16, color: '#8899bb', position: 'absolute', left: '8px' }} />
                                ) : (
                                  <>
                                    {formData.check_in_date && dayjs(formData.check_in_date).isValid() ? dayjs(formData.check_in_date).format("DD-MM-YYYY") : ""}
                                    {!isShortStay && (
                                      <>
                                        <span style={{ margin: '0 4px', color: '#8899bb' }}>-</span>
                                        {formData.check_out_date && dayjs(formData.check_out_date).isValid() ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""}
                                      </>
                                    )}
                                  </>
                                )}
                              </Box>
                            }
                          />
                        </Box>
                        <Box sx={{ ...darkField, width: '40px', height: '32px', boxSizing: 'border-box', color: '#ffffff', fontWeight: 'normal', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{nights}</Box>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mb: 0.8 }}>
                      {(() => {
                        // For hourly bookings, filter times between config check_in_time and check_out_time
                        let inTimeOpts = TIME_OPTIONS;
                        let outTimeOpts = TIME_OPTIONS;
                        if (isHourlyBooking) {
                          // master window e.g. 06:01 AM – 11:00 PM: first start = that hour (06:00 AM),
                          // last start = window end minus the hours (3 HOURS -> 08:00 PM, 6 HOURS -> 05:00 PM)
                          const durM = String(`${formData.room_type || ""} ${formData.booking_type || ""}`).toUpperCase().match(/(\d+)\s*H/);
                          const durMin = (durM ? parseInt(durM[1], 10) : 0) * 60;
                          inTimeOpts = TIME_OPTIONS.filter(opt => {
                            const [h, m] = opt.value.split(':').map(Number);
                            if (m !== 0) return false; // Only allow 00 minutes
                            if (config && config.check_in_time && config.check_out_time) {
                              const cfgInH = parseInt(config.check_in_time.split(':')[0], 10);
                              const cfgOutH = parseInt(config.check_out_time.split(':')[0], 10);
                              const cfgOutM = parseInt(config.check_out_time.split(':')[1], 10);
                              const cfgInMinutes = cfgInH * 60;
                              const cfgOutMinutes = cfgOutH * 60 + cfgOutM;
                              if (cfgOutMinutes <= cfgInMinutes) return true; // window over midnight: no limit
                              const totalMin = h * 60 + m;
                              return totalMin >= cfgInMinutes && totalMin + durMin <= cfgOutMinutes;
                            }
                            return true;
                          });
                          outTimeOpts = TIME_OPTIONS;
                        } else if (isShortStay) {
                          // DAY USE = 12 hours, like 3 HOURS: whole hours from the master in hour, ending by the master out
                          // (04:00 AM – 06:00 PM -> in 04:00, 05:00, 06:00 AM); out time = in + 12 h
                          inTimeOpts = TIME_OPTIONS.filter(opt => {
                            const [h, m] = opt.value.split(':').map(Number);
                            if (m !== 0) return false;
                            if (!(config && config.check_in_time && config.check_out_time)) return true;
                            const [ih] = config.check_in_time.split(':').map(Number);
                            const [oh, om] = config.check_out_time.split(':').map(Number);
                            const inMin = ih * 60;
                            const outMin = oh * 60 + (om || 0);
                            if (outMin <= inMin) return true; // window over midnight: no limit
                            return h * 60 + 720 <= outMin && h * 60 >= inMin;
                          });
                        } else if (isWalkinMultiDayForm) {
                          // WALKIN MULTIPLE DAY: every half hour (12:00 AM, 12:30 AM ... 11:30 PM);
                          // up to the master out time the stay is 24 hrs, after it the stay ends at the master out time
                          inTimeOpts = TIME_OPTIONS.filter(opt => ['00', '30'].includes(opt.value.split(':')[1]));
                        }
                        // a worked-out out time (in time + duration) may not be on the 15-minute list: show it anyway
                        if (formData.check_out_time && !outTimeOpts.some(o => o.value === formData.check_out_time)) {
                          const [oh, om] = formData.check_out_time.split(':').map(Number);
                          const oh12 = oh === 0 ? 12 : oh > 12 ? oh - 12 : oh;
                          outTimeOpts = [...outTimeOpts, {
                            value: formData.check_out_time,
                            label: `${String(oh12).padStart(2, '0')}:${String(om).padStart(2, '0')} ${oh >= 12 ? 'PM' : 'AM'}`,
                          }];
                        }
                        // Build label hint for allowed time range
                        const fmtCfgTime = (t) => {
                          if (!t) return '';
                          const parts = t.split(':').map(Number);
                          const h = parts[0]; const m = parts[1] || 0;
                          const ampm = h >= 12 ? 'PM' : 'AM';
                          const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
                          return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
                        };
                        // hourly window: first in time (06:01 -> 06:00 AM, the first one in the list) next to In Time,
                        // window end (11:00 PM) next to Out Time
                        // 3 / 6 HOURS and DAY USE
                        const hasWindow = !!((isHourlyBooking || isShortStay) && config && config.check_in_time && config.check_out_time);
                        const inHint = hasWindow ? fmtCfgTime(`${config.check_in_time.split(':')[0]}:00`) : '';
                        const outHint = hasWindow ? fmtCfgTime(config.check_out_time) : '';
                        const hintSx = { fontSize: '9px', color: '#00e5ff', fontWeight: 'bold', letterSpacing: '0.3px', whiteSpace: 'nowrap' };
                        return (
                          <>
                            <Box sx={{ flex: 1, mb: 0 }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '20px', mb: 0 }}>
                                <Typography sx={getDarkLabel()}>Ch-In Time</Typography>
                                {inHint && <Typography sx={hintSx}>{inHint}</Typography>}
                              </Box>
                              <Select
                                fullWidth size="small" name="check_in_time" value={formData.check_in_time}
                                onChange={handleInputChange}
                                sx={{ ...darkField, height: '32px', '& .MuiSelect-select': { py: '2px', fontSize: '11px' } }}
                                disabled={isPartiallyCheckedIn || !(isHourlyBooking || isShortStay || isWalkinMultiDayForm)}
                              >
                                <MenuItem value="" sx={{ color: '#8899bb', fontSize: '11px' }}><em>-- Select --</em></MenuItem>
                                {inTimeOpts.map((opt, i) => <MenuItem key={i} value={opt.value} sx={{ fontSize: '11px' }}>{opt.label}</MenuItem>)}
                              </Select>
                            </Box>
                            <Box sx={{ flex: 1 }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '20px', mb: 0 }}>
                                <Typography sx={getDarkLabel()}>Ch-Out Time</Typography>
                                {outHint && <Typography sx={hintSx}>{outHint}</Typography>}
                              </Box>
                              <Select
                                fullWidth size="small" name="check_out_time" value={formData.check_out_time}
                                onChange={handleInputChange}
                                sx={{ ...darkField, height: '32px', '& .MuiSelect-select': { py: '2px', fontSize: '11px' } }}
                                // out time is filled on its own; MULTIPLE DAY etc. may change it (3/6 HOURS, DAY USE stay = in + hours)
                                disabled={isPartiallyCheckedIn || isHourlyBooking || isShortStay}
                              >
                                <MenuItem value="" sx={{ color: '#8899bb', fontSize: '11px' }}><em>-- Select --</em></MenuItem>
                                {outTimeOpts.map((opt, i) => <MenuItem key={i} value={opt.value} sx={{ fontSize: '11px' }}>{opt.label}</MenuItem>)}
                              </Select>
                            </Box>
                          </>
                        );
                      })()}
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mb: 0.8 }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ mb: 0 }}><Typography sx={getDarkLabel()}>No of Room</Typography></Box>
                        <TextField fullWidth size="small" name="no_of_rooms" value={formData.no_of_rooms} onChange={handleInputChange} disabled={isPartiallyCheckedIn} sx={{ ...darkField, height: '32px' }} />
                      </Box>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ mb: 0 }}><Typography sx={getDarkLabel()}>No of Persons</Typography></Box>
                        <TextField fullWidth size="small" name="no_of_persons" value={formData.no_of_persons} onChange={handleInputChange} disabled={isPartiallyCheckedIn} sx={{ ...darkField, height: '32px' }} />
                      </Box>
                    </Box>

                    <Box sx={{ mb: 0.8 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '20px', mb: 0 }}>
                        <Typography sx={getDarkLabel()}>Payment Status</Typography>
                      </Box>
                      <Select fullWidth size="small" name="payment_status" value={formData.payment_status} onChange={handleInputChange} sx={darkField} disabled={isPartiallyCheckedIn || paymentOptions.length <= 1}>
                        {paymentOptions.map((ps, idx) => <MenuItem key={idx} value={ps.name.toUpperCase()} sx={{ fontSize: '11px' }}>{ps.name.toUpperCase()}</MenuItem>)}
                      </Select>
                    </Box>

                    {renderConfigField("gross_amount", "Gross Amount", isUpdate ? (config?.upd_gross_amount_method || config?.res_gross_amount_method) : config?.res_gross_amount_method, isUpdate ? (config?.upd_gross_amount_type || config?.res_gross_amount_type) : config?.res_gross_amount_type, [])}
                    {renderConfigField("advance", "Advance", isUpdate ? (config?.upd_advance_method || config?.res_advance_method) : config?.res_advance_method, isUpdate ? (config?.upd_advance_type || config?.res_advance_type) : config?.res_advance_type, [])}
                    <Box>
                      {renderConfigField("balance", "Balance Amount", "TEXT ENTER", "NUMERIC", [])}
                    </Box>
                    {(parseFloat(formData.advance) || 0) > 0 &&
                      renderConfigField("payment_mode", "Payment Mode", "SELECT BOX", "TEXT", getOpt("payment_modes", options.paymentModes.map(m => ({ name: m.mode_name || m.name }))))
                    }

                    <Box sx={{ mt: '25px', mb: 0.8, width: '100%' }}>
                      <Grid container spacing={1}>
                        <Grid item xs={6} size={6}>
                          <Button
                            fullWidth
                            onClick={() => onClose ? onClose() : navigate("/room-master")}
                            sx={glossBtn('#ff0000', '36px')}
                          >
                            Close
                          </Button>
                        </Grid>

                        {!isPartiallyCheckedIn && (
                          <>
                            {/* Save/Update button — visible to all */}
                            <Grid item xs={6} size={6}>
                              <Button
                                fullWidth
                                onClick={handleSave}
                                // Update: role "user" cannot update walk-in kinds (WALKIN, TREEBO-WALKIN, ... any name with WALKIN)
                                // or HOUSE GUEST; other companies stay open for all. Save (new booking) stays for all
                                disabled={loading || slotBlocked || (isUpdate && (localStorage.getItem('role') || '').toLowerCase() === 'user'
                                  && (() => { const k = (formData.company_name || "").toUpperCase().replace(/[^A-Z]/g, ""); return k.includes("WALKIN") || k.includes("HOUSEGUEST"); })())}
                                sx={{ ...glossBtn('#00be0d', '36px'), '&.Mui-disabled': { opacity: 0.45, color: '#ffffff' }, ...((isUpdate && showRefundWithCancel) ? { display: 'none' } : {}) }}
                              >
                                {loading ? <CircularProgress size={14} color="inherit" /> : (isUpdate ? "Update" : "Save")}
                              </Button>
                            </Grid>

                            {/* Refund button (admin only) — in the slot next to Advance */}
                            {isUpdate && localStorage.getItem('role') !== 'user' && (
                              <Grid item xs={6} size={6}>
                                <Button
                                  fullWidth
                                  onClick={handleRefund}
                                  sx={glossBtn('#ffc400')}
                                >
                                  Refund
                                </Button>
                              </Grid>
                            )}

                            {/* Advance button */}
                            {isUpdate && (
                              <Grid item xs={6} size={6}>
                                <Button
                                  fullWidth
                                  onClick={handleOpenAdvModal}
                                  sx={glossBtn('#0eceff')}
                                >
                                  Advance
                                </Button>
                              </Grid>
                            )}

                            {/* Admin-only buttons: Delete, No Show */}
                            {isUpdate && localStorage.getItem('role') !== 'user' && (() => {
                              const hasAdvance = (parseFloat(stripCurrency(formData.advance)) || 0) > 0;
                              return (
                                <>
                                  <Grid item xs={6} size={6}>
                                    <Button
                                      fullWidth
                                      onClick={handleDelete}
                                      disabled={hasAdvance || loading}
                                      sx={glossBtn('#e91e63')}
                                    >
                                      Delete
                                    </Button>
                                  </Grid>
                                  <Grid item xs={6} size={6}>
                                    <Button
                                      fullWidth
                                      onClick={handleNoShow}
                                      // every booking can be No Show (any company, with or without advance)
                                      disabled={loading}
                                      sx={glossBtn('#df27ff')}
                                    >
                                      No Show
                                    </Button>
                                  </Grid>
                                </>
                              );
                            })()}

                            {/* Cancel button — full-width last row (where Refund used to be) */}
                            {isUpdate && (() => {
                              const role = localStorage.getItem('role');
                              const comp = (formData.company_name || "").toUpperCase().trim();
                              // any walk-in kind (WALKIN, TREEBO-WALKIN, ONLINE WALKIN, WALK IN ...) or HOUSE GUEST
                              const compKey = comp.replace(/[^A-Z]/g, "");
                              const isWalkinOrHouseGuest = compKey.includes("WALKIN") || compKey.includes("HOUSEGUEST");
                              if (role === 'user' && isWalkinOrHouseGuest) return null;
                              const hasAdvance = (parseFloat(stripCurrency(formData.advance)) || 0) > 0;
                              return (
                                <Grid item xs={12} size={12}>
                                  <Button
                                    fullWidth
                                    onClick={handleCancel}
                                    disabled={hasAdvance || loading}
                                    sx={glossBtn('#6b7f8c')}
                                  >
                                    Cancel
                                  </Button>
                                </Grid>
                              );
                            })()}
                          </>
                        )}
                      </Grid>
                    </Box>
                  </Box>

                  {/* rooms free for the chosen date / time (Save is off when not enough) + possible times */}
                  {!isPartiallyCheckedIn && <SlotAlert info={slotInfo} checking={slotChecking} onPick={pickSlot} />}

                  {/* Informational banner when reservation has checked-in rooms */}
                  {hasCheckedInRooms && (
                    <Box sx={{
                      display: 'flex', alignItems: 'center', p: 1, mt: 1,
                      bgcolor: 'rgba(255, 152, 0, 0.15)', borderRadius: '4px',
                      border: '1px solid #ff9800'
                    }}>
                      <Typography sx={{ color: '#ffb74d', fontSize: '11px', fontWeight: 'bold' }}>
                        {isPartiallyCheckedIn
                          ? <>⚠️ ROOM CHECKED-IN: All rooms of this reservation are checked in ({formData.summary?.checked_in_rooms_list || formData.checked_in_rooms_list || "Room"}). Reservation update is locked.</>
                          : <>⚠️ ROOM CHECKED-IN: Room(s) {formData.summary?.checked_in_rooms_list || formData.checked_in_rooms_list || ""} already checked in and are not changed. This update applies only to the remaining {pendingRoomsCount} room(s): {formData.room_number || "-"}.</>}
                      </Typography>
                    </Box>
                  )}

                  {/* Capacity Alert (if any) */}
                  {capError && (
                    <Box sx={{
                      display: 'flex', flexDirection: 'column', gap: 0.5, p: 1, mt: 1,
                      bgcolor: 'rgba(255,107,107,0.1)', borderRadius: '6px',
                      border: '1px solid rgba(255,107,107,0.3)'
                    }}>
                      <Typography sx={{ color: '#ff6b6b', fontWeight: 'bold', fontSize: '11px' }}>⚠️ CAPACITY ALERT</Typography>
                      <Typography sx={{ color: '#e0e6f0', fontSize: '10px', fontWeight: '500' }}>{capError}</Typography>
                      <Typography sx={{ color: '#ff6b6b', fontSize: '9px', mt: 0.5 }}>Calculated Gross for this setup: ₹{formatCurrency(calculatedGross)}</Typography>
                    </Box>
                  )}
                </Grid>
              </Grid>

              {/* Assign Specific Rooms — Admin only */}
              {localStorage.getItem("role") !== "user" && !isPartiallyCheckedIn && (
                <Box sx={{ mt: 'auto', pt: 1.5, borderTop: '1px solid #1d3a4c' }}>
                  <Box sx={{
                    p: 1.5, background: 'linear-gradient(180deg, #0e2238 0%, #0a1a2c 100%)', borderRadius: '0px', border: '1px solid #2c6f8e',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                  }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Checkbox
                        size="small" checked={formData.is_room_reserved}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormData(prev => ({ ...prev, is_room_reserved: checked }));
                          if (checked) fetchAvailableRooms();
                        }}
                        sx={{ color: '#4B90FC', '&.Mui-checked': { color: '#4B90FC' }, p: 0 }}
                      />
                      <Typography sx={{ fontSize: '13px', fontWeight: 'bold', color: '#fff' }}>Assign Specific Rooms Now?</Typography>
                    </Box>
                    {formData.is_room_reserved && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Typography sx={{ fontSize: '12px', fontWeight: 'bold', color: '#4B90FC' }}>Rooms: {formData.room_number || "None"}</Typography>
                        <Button size="small" onClick={() => { fetchAvailableRooms(); setIsRoomModalOpen(true); }} sx={{ bgcolor: '#4B90FC', color: '#fff', fontSize: '10px', height: '24px', '&:hover': { bgcolor: '#3a7ae0' } }}>PICK</Button>
                        {(formData.room_number) && (
                          <Button size="small" onClick={() => setFormData(prev => ({ ...prev, room_number: "" }))} sx={{ bgcolor: 'rgba(255, 69, 58, 0.1)', color: '#ff453a', border: '1px solid #ff453a', fontSize: '10px', height: '24px' }}>CLEAR</Button>
                        )}
                      </Box>
                    )}
                  </Box>
                </Box>
              )}
            </Box>
          </Box>
        </Grid>

        {/* RIGHT BOX: RESERVATION LIST */}
        <Grid size={{ xs: 12, md: 'grow' }} sx={{ minWidth: 0 }}>
          <Box sx={{ bgcolor: '#0c1726', color: '#e0e6f0', border: '1px solid #2a5566', borderRadius: '0px', overflow: 'hidden', height: '100%', width: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ ...panelHeadSx, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Reservation List</Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {['Yesterday', 'Today', 'Tomorrow'].map((lbl) => {
                  const val = lbl === 'Yesterday' ? dayjs().subtract(1, 'day').format("YYYY-MM-DD") : (lbl === 'Today' ? dayjs().format("YYYY-MM-DD") : dayjs().add(1, 'day').format("YYYY-MM-DD"));
                  return (
                    <Button key={lbl} onClick={() => setListDate(val)} sx={{
                      bgcolor: listDate === val ? '#2C8D8D' : 'rgba(30, 45, 69, 0.5)', color: '#fff',
                      fontSize: '11px', height: '24px', border: '1px solid #0E1729', px: 1.5,
                      '&:hover': { bgcolor: '#247a7a' }
                    }}>{lbl.toUpperCase()}</Button>
                  );
                })}
                <TextField type="date" size="small" value={listDate} onChange={(e) => setListDate(e.target.value)}
                  InputProps={{ endAdornment: <EventIcon sx={{ fontSize: 16, color: '#3fa9d6', pointerEvents: 'none', mr: '-6px' }} /> }}
                  sx={{
                    background: 'rgba(30, 45, 69, 0.5)', border: '1px solid #0E1729', borderRadius: '4px', height: '24px', boxSizing: 'border-box', justifyContent: 'center',
                    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
                    '& .MuiInputBase-input': { color: '#fff', py: 0, fontSize: '11px', colorScheme: 'dark' },
                    '& .MuiInputBase-root': { height: '22px', position: 'relative' },
                    '& .MuiInputBase-input::-webkit-calendar-picker-indicator': { opacity: 0, position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0, padding: 0, cursor: 'pointer' }
                  }} />
              </Box>
            </Box>


            <TableContainer sx={{ flexGrow: 1 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Guest Name</TableCell>
                    <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center', width: '120px' }}>Company Name</TableCell>
                    <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Booking Type</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Persons</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Rooms</TableCell>
                    <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center', width: '100px' }}>Check In-Out</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Night</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Reservation By</TableCell>
                    {localStorage.getItem("role") !== "user" && (
                      <TableCell align="right" sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center' }}>Gross Amt</TableCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {listLoading ? (
                    <TableRow><TableCell colSpan={9} align="center"><CircularProgress size={24} sx={{ my: 4 }} /></TableCell></TableRow>
                  ) : dateFilteredReservations.map((res) => (
                    <TableRow key={res.id}>
                      <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                        <Typography sx={{ color: '#fff', fontSize: '12px', fontWeight: 'normal', textTransform: 'uppercase' }}>{res.guest_name}</Typography>
                        <Typography sx={{ color: '#8faac8', fontSize: '10px' }}>{res.mobile_no || res.phone_no}</Typography>
                      </TableCell>
                      <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 0.5, width: '120px' }}>
                        <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>{res.company_name}</Typography>
                        <Typography sx={{ color: '#4B90FC', fontSize: '9px' }}>ID: {res.booking_id}</Typography>
                      </TableCell>
                      <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                        <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>{res.booking_type}</Typography>
                        <Typography sx={{ color: '#4B90FC', fontSize: '9px' }}>{res.room_type}</Typography>
                      </TableCell>
                      <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                        <Typography sx={{ color: '#fff', fontSize: '12px', fontWeight: 'normal' }}>{res.no_of_persons}</Typography>
                        <Typography sx={{ color: '#8faac8', fontSize: '9px' }}>{res.food_plan}</Typography>
                      </TableCell>
                      <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                        <Typography sx={{ color: '#fff', fontSize: '12px', fontWeight: 'normal' }}>{res.no_of_rooms}</Typography>
                      </TableCell>
                      <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 0.5, width: '100px' }}>
                        {(() => {
                          const rt = (res.room_type || '').toUpperCase();
                          const bt = (res.booking_type || '').toUpperCase();
                          const isHourly = rt.includes('HOUR') || rt.includes('HR') || bt.includes('HOUR') || bt.includes('HR');
                          const fmtTime = (t) => {
                            if (!t) return '';
                            const parts = t.split(':').map(Number);
                            const h = parts[0]; const m = parts[1] || 0;
                            const ampm = h >= 12 ? 'PM' : 'AM';
                            const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
                            return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
                          };
                          if (isHourly) {
                            return (
                              <>
                                <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>{dayjs(res.check_in_date).format("DD-MM-YYYY")}</Typography>
                                <Typography sx={{ color: '#4B90FC', fontSize: '10px' }}>{fmtTime(res.check_in_time)} → {fmtTime(res.check_out_time)}</Typography>
                              </>
                            );
                          }
                          return (
                            <>
                              <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>{dayjs(res.check_in_date).format("DD-MM-YYYY")}</Typography>
                              <Typography sx={{ color: '#ff6b6b', fontSize: '11px' }}>{dayjs(res.check_out_date).format("DD-MM-YYYY")}</Typography>
                            </>
                          );
                        })()}
                      </TableCell>
                      <TableCell align="center" sx={{ color: '#4B90FC', fontWeight: 'normal', borderBottom: '1px solid #1c3346' }}>{res.no_of_nights}</TableCell>
                      <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                        <Typography sx={{ color: '#fff', fontSize: '11px', fontWeight: 'normal' }}>
                          {res.reserved_username || res.reserved_by || res.user_name || res.created_by || res.username}
                        </Typography>
                        <Typography sx={{ color: '#8faac8', fontSize: '9px' }}>
                          {res.created_at ? dayjs(res.created_at).format("DD-MM-YYYY hh:mm A") : (res.created_time || dayjs().format("DD-MM-YYYY hh:mm A"))}
                        </Typography>
                      </TableCell>
                      {localStorage.getItem("role") !== "user" && (
                        <TableCell align="right" sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                          <Typography sx={{ color: '#ffffff', fontWeight: 'normal', fontSize: '13px' }}>₹{res.total_gross_amt}</Typography>
                          <Typography sx={{ color: '#f59e0b', fontSize: '10px' }}>Adv: ₹{res.advance_amt || 0}</Typography>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Grid>
      </Grid>

      {/* Modals */}
      <Box>
        {/* Advance Management Modal */}
        <Modal
          open={isAdvModalOpen}
          onClose={() => setIsAdvModalOpen(false)}
          closeAfterTransition
          BackdropComponent={Backdrop}
          BackdropProps={{ timeout: 500 }}
        >
          <Fade in={isAdvModalOpen}>
            <Box sx={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: { xs: '92%', sm: 600 }, bgcolor: '#0c1726', color: '#e0e6f0', border: '1px solid #2a5566',
              borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
            }}>
              {/* same teal glass header as the reservation page panels */}
              <Box sx={{ ...panelHeadSx, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Advance History</Typography>
                <Typography onClick={() => setIsAdvModalOpen(false)} sx={{ color: '#fff', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Typography>
              </Box>
              <Box sx={{ p: 2.5 }}>

                {/* List Section */}
                <Box sx={{ maxHeight: '250px', overflowY: 'auto', mb: 2, border: '1px solid #2c6f8e', background: 'linear-gradient(180deg, #0e2238 0%, #0a1a2c 100%)' }}>
                  <Table size="small" stickyHeader sx={{ '& .MuiTableCell-root': { borderBottom: '1px solid #1d3a4c', py: 0.8 } }}>
                    <TableHead>
                      <TableRow sx={{ '& .MuiTableCell-head': { bgcolor: '#0b3c47', color: '#bfefff', fontWeight: 'bold', fontSize: '11px', borderBottom: '1px solid #2c6f8e' } }}>
                        <TableCell>DATE &amp; TIME</TableCell>
                        <TableCell>ADVANCE TYPE</TableCell>
                        <TableCell>USER NAME</TableCell>
                        <TableCell>MODE</TableCell>
                        <TableCell align="right">AMOUNT</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {advLoading && advHistory.length === 0 ? (
                        <TableRow><TableCell colSpan={5} align="center" sx={{ py: 2 }}><CircularProgress size={20} /></TableCell></TableRow>
                      ) : advHistory.length === 0 ? (
                        <TableRow><TableCell colSpan={5} align="center" sx={{ color: '#8899bb', fontSize: '11px', py: 2 }}>No history found</TableCell></TableRow>
                      ) : (
                        advHistory.map((h) => (
                          <TableRow key={h.id}>
                            <TableCell sx={{ color: '#e0e6f0', fontSize: '11px' }}>
                              {dayjs(h.date).format("DD-MM-YYYY")} <span style={{ color: '#8899bb' }}>{h.time}</span>
                            </TableCell>
                            <TableCell sx={{ color: '#ffb74d', fontSize: '11px', fontWeight: 500 }}>
                              {String(h.advance_type || 'ROOM ADVANCE').toUpperCase()}
                            </TableCell>
                            <TableCell sx={{ color: '#00e5ff', fontSize: '11px', fontWeight: 500 }}>
                              {h.reserved_username || h.reserved_by || h.user_name || h.username || h.user || h.created_by || ''}
                            </TableCell>
                            <TableCell sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: '500' }}>{h.pay_mode}</TableCell>
                            <TableCell align="right" sx={{ color: '#16a34a', fontWeight: 'bold', fontSize: '11px' }}>₹{h.advance_amount}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Box>

                {/* Total Collected */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1.5, py: 1, mb: 2, border: '1px solid #2c6f8e', background: 'linear-gradient(180deg, #0e2238 0%, #0a1a2c 100%)' }}>
                  <Typography sx={{ color: '#8faac8', fontSize: '12px', fontWeight: 'bold' }}>TOTAL COLLECTED:</Typography>
                  <Typography sx={{ color: '#16e06a', fontSize: '16px', fontWeight: 'bold' }}>
                    ₹{advHistory.reduce((acc, curr) => acc + parseFloat(curr.advance_amount || 0), 0).toFixed(2)}
                  </Typography>
                </Box>

                {/* Add New Advance Section */}
                <Typography sx={{ color: '#8faac8', fontSize: '10px', fontWeight: 'bold', mb: 1, textTransform: 'uppercase' }}>
                  Add New Advance
                </Typography>
                <Grid container spacing={2} sx={{ mb: 2.5 }}>
                  <Grid item xs={7}>
                    <TextField
                      fullWidth size="small" type="number" placeholder="Enter Amount"
                      value={advAddData.amount} onChange={(e) => setAdvAddData(prev => ({ ...prev, amount: e.target.value }))}
                      sx={{ ...darkField }}
                    />
                  </Grid>
                  <Grid item xs={5}>
                    <Select
                      fullWidth size="small" value={advAddData.mode}
                      onChange={(e) => setAdvAddData(prev => ({ ...prev, mode: e.target.value }))}
                      displayEmpty
                      sx={{ ...darkField, height: '32px' }}
                    >
                      <MenuItem value="" disabled sx={{ fontSize: '12px' }}><em>Select Mode</em></MenuItem>
                      <MenuItem value="CASH" sx={{ fontSize: '12px' }}>CASH</MenuItem>
                      <MenuItem value="UPI" sx={{ fontSize: '12px' }}>UPI</MenuItem>
                      <MenuItem value="CARD" sx={{ fontSize: '12px' }}>CARD</MenuItem>
                    </Select>
                  </Grid>
                </Grid>


                {/* glossy Close / Add buttons, same as the reservation page */}
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Button onClick={() => setIsAdvModalOpen(false)} sx={popBtn('#ff0000', glossBtn('#ff0000', '36px'))}>
                    Close
                  </Button>
                  <Button onClick={handleAddAdvance} disabled={advLoading} sx={popBtn('#00be0d', glossBtn('#00be0d', '36px'))}>
                    {advLoading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : "Add Advance"}
                  </Button>
                </Box>
              </Box>
            </Box>
          </Fade>
        </Modal>

        {/* Room Selection Modal */}
        <Modal
          open={isRoomModalOpen}
          onClose={() => setIsRoomModalOpen(false)}
          closeAfterTransition
          BackdropComponent={Backdrop}
          BackdropProps={{ timeout: 500 }}
        >
          <Fade in={isRoomModalOpen}>
            <Box sx={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: 450, bgcolor: '#0b1120', color: '#e0e6f0', border: '1px solid #4D5E69',
              borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
            }}>
              <Box sx={{ bgcolor: '#2C8D8D', py: 1, px: 2, borderBottom: '1px solid #4D5E69' }}>
                <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Select Available Room</Typography>
              </Box>
              <Box sx={{ p: 3 }}>
                <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: 2, textAlign: 'center' }}>
                  Date: {dayjs(formData.check_in_date).format("DD MMM YYYY")}
                </Typography>

                <Box sx={{ maxHeight: '300px', overflowY: 'auto', pr: 1 }}>
                  {roomLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
                  ) : availableRooms.length === 0 ? (
                    <Typography sx={{ textAlign: 'center', py: 4, color: '#8faac8' }}>No rooms available for this date.</Typography>
                  ) : (
                    <Grid container spacing={1}>
                      {(() => {
                        const currentRooms = formData.room_number ? formData.room_number.split(",").map(r => r.trim()).filter(Boolean) : [];
                        const combinedRooms = [...availableRooms];

                        currentRooms.forEach(rn => {
                          if (!combinedRooms.some(r => r.room_number === rn)) {
                            combinedRooms.unshift({ id: `assigned_${rn}`, room_number: rn });
                          }
                        });

                        return combinedRooms.map((room) => (
                          <Grid item xs={3} key={room.id || room.room_number}>
                            {(() => {
                              const isSelected = currentRooms.includes(room.room_number);
                              return (
                                <Button
                                  fullWidth
                                  variant={isSelected ? "contained" : "outlined"}
                                  onClick={() => handleRoomSelect(room)}
                                  sx={{
                                    height: '40px',
                                    fontSize: '13px',
                                    fontWeight: 'bold',
                                    color: isSelected ? '#fff' : '#4B90FC',
                                    borderColor: isSelected ? 'transparent' : '#4B90FC',
                                    bgcolor: isSelected ? '#4B90FC' : 'transparent',
                                    '&:hover': {
                                      bgcolor: isSelected ? '#ff453a' : 'rgba(75, 144, 252, 0.1)',
                                      borderColor: isSelected ? 'transparent' : '#4B90FC',
                                      color: '#fff'
                                    }
                                  }}
                                >
                                  {room.room_number}
                                </Button>
                              );
                            })()}
                          </Grid>
                        ));
                      })()}
                    </Grid>
                  )}
                </Box>

                <Box sx={{ mt: 3, textAlign: 'center' }}>
                  <Button onClick={() => setIsRoomModalOpen(false)} sx={{ bgcolor: '#e91e63', color: '#fff', border: '1px solid #e91e63', borderRadius: '4px', px: 4, py: 0.5, fontSize: '12px', textTransform: 'capitalize', '&:hover': { bgcolor: '#c2185b' } }}>
                    Save
                  </Button>
                </Box>
              </Box>
            </Box>
          </Fade>
        </Modal>

        {oldGuestPopup}
        {confirmPopup}
        {refundVoucherPopup}

        {/* Phone History Modal */}
        <Modal
          open={isPhoneModalOpen}
          onClose={() => setIsPhoneModalOpen(false)}
          closeAfterTransition
          BackdropComponent={Backdrop}
          BackdropProps={{ timeout: 500 }}
        >
          <Fade in={isPhoneModalOpen}>
            <Box sx={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: 700, bgcolor: '#0b1120', color: '#e0e6f0', border: '1px solid #4D5E69',
              borderRadius: '0px', boxShadow: 24, p: 0, outline: 'none', overflow: 'hidden'
            }}>
              <Box sx={{ bgcolor: '#2C8D8D', py: 1, px: 2, borderBottom: '1px solid #4D5E69' }}>
                <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Booking History: {formData.mobile_no}</Typography>
              </Box>
              <Box sx={{ p: 3 }}>

                <Box sx={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #1e2d45', borderRadius: '8px' }}>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#1a2035' }}>
                      <TableRow>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>ID</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Guest & Company</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Stay Dates</TableCell>
                        <TableCell sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Room Type</TableCell>
                        <TableCell align="right" sx={{ color: '#8899bb', fontWeight: 'bold', fontSize: '11px' }}>Total Amount</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {phoneLoading ? (
                        <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4 }}><CircularProgress size={20} /></TableCell></TableRow>
                      ) : phoneHistory.length === 0 ? (
                        <TableRow><TableCell colSpan={5} align="center" sx={{ color: '#8899bb', fontSize: '12px', py: 4 }}>No past reservations found</TableCell></TableRow>
                      ) : (
                        phoneHistory.map((res) => (
                          <TableRow key={res.id}>
                            <TableCell sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: 'bold' }}>#{res.id}</TableCell>
                            <TableCell sx={{ py: 1.5 }}>
                              <Typography sx={{ color: '#e0e6f0', fontSize: '12px', fontWeight: '500' }}>{res.guest_name}</Typography>
                              <Typography sx={{ color: '#8899bb', fontSize: '10px' }}>{res.company_name}</Typography>
                            </TableCell>
                            <TableCell sx={{ color: '#e0e6f0', fontSize: '11px' }}>
                              {dayjs(res.check_in_date).format("DD MMM YYYY")} - {dayjs(res.check_out_date).format("DD MMM YYYY")}
                            </TableCell>
                            <TableCell sx={{ color: '#8899bb', fontSize: '11px' }}>{res.room_type}</TableCell>
                            <TableCell align="right" sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px' }}>₹{res.total_gross_amt}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Box>

                <Box sx={{ mt: 3, textAlign: 'center' }}>
                  <Button onClick={() => setIsPhoneModalOpen(false)} sx={{ bgcolor: '#e91e63', color: '#fff', border: '1px solid #e91e63', borderRadius: '4px', px: 4, py: 0.5, fontSize: '12px', textTransform: 'capitalize', '&:hover': { bgcolor: '#c2185b' } }}>
                    Close
                  </Button>
                </Box>
              </Box>
            </Box>
          </Fade>
        </Modal>
        {/* Duplicate Booking ID Notification Modal */}
        <Modal
          open={isDupModalOpen}
          onClose={(event, reason) => {
            // Only allow closing via the button — block backdrop click and escape key
            if (reason === 'backdropClick' || reason === 'escapeKeyDown') return;
            setIsDupModalOpen(false);
          }}
          disableEscapeKeyDown
          closeAfterTransition
          BackdropComponent={Backdrop}
          BackdropProps={{ timeout: 500 }}
        >
          <Fade in={isDupModalOpen}>
            <Box sx={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              width: 350, bgcolor: '#0b1120', color: '#e0e6f0', border: '1px solid #ff453a',
              borderRadius: '0px', boxShadow: 24, p: 4, outline: 'none', textAlign: 'center'
            }}>
              <Box sx={{ mb: 2 }}>
                <Typography variant="h5" sx={{ color: '#ff453a', fontWeight: 'bold' }}>⚠️</Typography>
                <Typography variant="h6" sx={{ color: '#ff453a', fontWeight: 'bold', mt: 1 }}>
                  Duplicate Booking ID
                </Typography>
              </Box>
              <Typography sx={{ color: '#e0e6f0', fontSize: '13px', mb: 3, lineHeight: 1.6 }}>
                Sorry! The Booking ID <strong>{formData.booking_id}</strong> is already in use by another reservation.
                <br />
                Please enter a <strong>Unique ID</strong> to proceed.
              </Typography>
              <Button
                fullWidth
                onClick={() => {
                  setIsDupModalOpen(false);
                  setFormData(prev => ({ ...prev, booking_id: "" }));
                }}
                variant="contained"
                sx={{
                  bgcolor: '#ff453a',
                  color: '#fff',
                  fontWeight: 'bold',
                  borderRadius: '8px',
                  '&:hover': { bgcolor: '#d33' }
                }}
              >
                RE-ENTER BOOKING ID
              </Button>
            </Box>
          </Fade>
        </Modal>
      </Box>
    </Box >
  );
}







