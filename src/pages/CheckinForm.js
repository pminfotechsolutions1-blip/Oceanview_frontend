import React, { useState, useEffect, useRef } from "react";
import { Box, Typography, Grid, TextField, Button, Select, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, Autocomplete, TableContainer, CircularProgress, Dialog, DialogTitle, DialogContent, IconButton } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import EventIcon from "@mui/icons-material/Event";
import { toast } from "react-toastify";
import API from "../API/API";
import { fetchCachedMaster } from "../API/masterCache";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, glassBtn, headBar, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from "../components/common/formTheme";
import { appConfirm } from "../components/common/ConfirmDialog";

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

const INITIAL_FORM = {
  reservation_id: "", room_id: "", room_number: "", booking_guest_name: "", booking_phone_no: "",
  check_in_guest_name: "", guest_phone_no: "", id_proof_no: "", id_proof_type: "", state: "",
  district_name: "", address: "", check_in_date: "", check_out_date: "", visiting_purpose: "",
  booking_type: "", room_type: "", ep_cp_plan: "", company_name: "", booking_id: "", no_of_nights: "",
  no_of_guests: "", child: "", citizenship: "INDIAN", country_name: "INDIA", status: "Checked-In",
  cust_gst_company: "", customer_gst_no: "", credit_company: "", reference: "", remark: "",
  check_in_time: "", check_out_time: "", print_bill: false,
  original_reservation_check_in_date: ""
};

const darkField = {
  background: FIELD_BG,
  boxShadow: FIELD_SHADOW,
  borderRadius: '0px',
  border: FIELD_BORDER,
  height: '32px !important',
  minHeight: '32px !important',
  width: '100%',
  boxSizing: 'border-box',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
  '& fieldset': { border: 'none !important' },
  '& .MuiOutlinedInput-root': {
    color: '#ffffff !important',
    height: '30px !important',
    minHeight: '30px !important',
    fontSize: '12px',
    borderRadius: '0px',
    boxSizing: 'border-box',
    border: 'none !important',
    '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
    '& fieldset': { border: 'none !important' },
    '&.Mui-disabled': {
      bgcolor: 'transparent',
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiInputBase-input': {
    padding: '2px 8px !important',
    color: '#ffffff !important',
    WebkitTextFillColor: '#ffffff !important',
    fontSize: '12px',
    height: '24px !important',
    boxSizing: 'border-box',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiSelect-select': {
    padding: '2px 8px !important',
    fontSize: '12px !important',
    display: 'flex',
    alignItems: 'center',
    height: '24px !important',
    minHeight: '24px !important',
    color: '#ffffff !important',
    boxSizing: 'border-box',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiSvgIcon-root': { color: FIELD_ICON },
};

const getDarkLabel = () => ({
  color: LABEL_COLOR,
  fontSize: '11px',
  fontWeight: '400',
  lineHeight: '20px',
  mb: 0,
  whiteSpace: 'nowrap',
  display: 'block'
});

const generateTimeOptions = () => {
  const options = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 30) {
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

// Every Check Page box must be filled before CHECK IN (in on-screen order)
const REQUIRED_FIELDS = [
  ['room_number', 'Room No'],
  ['booking_guest_name', 'Booking Guest Name'],
  ['booking_phone_no', 'Booking Guest Phone No'],
  ['check_in_guest_name', 'Check In Guest Name'],
  ['guest_phone_no', 'Check in Guest Ph No'],
  ['id_proof_type', 'ID Proof Type'],
  ['id_proof_no', 'ID Proof No'],
  ['state', 'State'],
  ['district_name', 'City'],
  ['company_name', 'Company Name'],
  ['booking_id', 'Booking ID'],
  ['room_type', 'Booking Type'],
  ['booking_type', 'Room Type'],
  ['ep_cp_plan', 'Food Plan'],
  ['visiting_purpose', 'Visiting Purpose'],
  ['citizenship', 'Citizen Ship'],
  ['country_name', 'Country'],
  ['check_in_date', 'Check In'],
  ['check_out_date', 'Check Out'],
  ['no_of_nights', 'Nights'],
  ['no_of_guests', 'Adults'],
  ['child', 'Childs'],
];
const PHONE_FIELDS = ['booking_phone_no', 'guest_phone_no'];
const ID_PROOF_TYPES = ['Aadhar', 'Voter ID', 'Passport', 'Driving License'];
// Locked boxes: come only from the selected reservation, never typed on the check-in page
const LOCKED_FIELDS = ['booking_guest_name', 'booking_phone_no', 'company_name', 'booking_id', 'room_type', 'booking_type', 'ep_cp_plan'];
// Manual entry boxes stay editable even after they have a value
const EDITABLE_FIELDS = ['check_in_guest_name', 'guest_phone_no', 'remark', 'reference', 'address', 'id_proof_no', 'id_proof_type', 'state', 'district_name', 'citizenship', 'country_name', 'visiting_purpose', 'no_of_guests', 'child'];
const normKey = (v) => String(v || "").toUpperCase().replace(/[\s-]/g, "");

// 3 HOURS / 6 HOURS / DAY USE bookings (or same-day stays) have 0 nights
const isShortStay = (fd) => {
  const types = normKey(fd.booking_type) + "|" + normKey(fd.room_type);
  if (/HOUR|HR|DAYUSE|DAYSUSE/.test(types)) return true;
  return !!fd.check_in_date && fd.check_in_date === fd.check_out_date;
};

// Fields still empty / invalid: phones need 10 digits, Adults at least 1, Childs may be 0, Nights 0 only for short stays.
// Only the User role is asked; locked boxes are skipped since they come from the reservation and can't be typed
const getMissingFields = (fd) => (localStorage.getItem("role") || "").toLowerCase() !== "user" ? [] : REQUIRED_FIELDS.filter(([key]) => {
  const v = fd[key];
  if (LOCKED_FIELDS.includes(key)) return false;
  if (key === 'no_of_nights' && isShortStay(fd)) return false;
  // Phone isn't in every reservation, so it is optional; when typed it must be 10 digits
  if (PHONE_FIELDS.includes(key)) return !!String(v || '').trim() && String(v).replace(/\D/g, '').length !== 10;
  if (v === undefined || v === null || String(v).trim() === '') return true;
  if (key === 'no_of_guests' || key === 'no_of_nights') return !(parseInt(v, 10) > 0);
  return false;
});
// Check In Guest Name: at least 2 words with a space between, in any order —
// full surname or a single-letter initial, before or after the name
// (KAVURI HARI, HARI KAVURI, K HARI, HARI K, K.V. RAO)
const isInitialFirstName = (name) => {
  const parts = String(name || "").trim().toUpperCase().split(/\s+/).filter(p => /[A-Z]/.test(p));
  return parts.length >= 2 && parts.some(p => /[A-Z]{2,}/.test(p));
};
// The hotel's own phone number is not a guest number: it is never accepted as the Check in Guest Ph No
const HOTEL_PHONES = ['9700081919'];
const isHotelPhone = (v) => HOTEL_PHONES.includes(String(v || '').replace(/\D/g, '').slice(-10));
const alertHotelPhone = () => toast.error("9700081919 is the hotel number. It is not accepted. Please enter the guest's own phone number.", { toastId: 'hotel-phone', autoClose: 6000 });

const MISSING_BORDER ={ border: '1px solid #ef4444 !important', boxShadow: '0 0 4px rgba(239,68,68,0.6)' };

// Company master has one row per booking type / room type / food plan (e.g. WALKIN MULTIPLE DAY vs WALKIN DAY USE),
// so early check-in rules must come from the row matching this booking, not the company's first row
const findCompanyRule = (rows, companyName, bookingType, roomType, foodPlan) => {
  const list = (Array.isArray(rows) ? rows : rows ? [rows] : []).filter(c => normKey(c.company_name) === normKey(companyName));
  let matches = list.filter(c => normKey(c.booking_type) === normKey(bookingType));
  if (!matches.length) return null;
  for (const [key, val] of [["room_type", roomType], ["food_plan", foodPlan]]) {
    if (!normKey(val)) continue;
    const narrowed = matches.filter(c => normKey(c[key]) === normKey(val));
    if (narrowed.length) matches = narrowed;
  }
  return matches[0];
};

export default function CheckinForm({ onClose, initialData }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ ...INITIAL_FORM, ...(initialData || {}) });
  const [allowBackdated, setAllowBackdated] = useState(false);
  // After a CHECK IN attempt with empty boxes, those boxes get a red border until filled
  const [showMissing, setShowMissing] = useState(false);
  const missingKeys = showMissing ? getMissingFields(formData).map(([key]) => key) : [];
  const shortStay = isShortStay(formData);

  // Hourly / day-use bookings fill Nights with 0 automatically
  useEffect(() => {
    if (shortStay && String(formData.no_of_nights) !== "0") {
      setFormData(prev => ({ ...prev, no_of_nights: "0" }));
    }
  }, [shortStay, formData.no_of_nights]);

  const getEarlyCheckinInfo = () => {
    const bType = (formData.booking_type || "").toUpperCase();
    const rType = (formData.room_type || "").toUpperCase();
    const isHourly = bType.includes("HOUR") || bType.includes("HR") || rType.includes("HOUR") || rType.includes("HR");

    // If the check-in date in the form is today, but the original check-in date was in the past, it's not early!
    if (formData.original_reservation_check_in_date && dayjs(formData.original_reservation_check_in_date).startOf('day').isBefore(dayjs().startOf('day'))) {
      return null;
    }

    const isToday = dayjs(formData.check_in_date).isSame(dayjs(), 'day');
    if (!isHourly || !formData.check_in_time || allowBackdated || !isToday) return null;

    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const [schedH, schedM] = formData.check_in_time.split(":").map(Number);
    const scheduledTime = new Date(now);
    scheduledTime.setHours(schedH, schedM, 0, 0);

    const diffMs = scheduledTime - now;

    if (diffMs > 0) {
      // Any difference before scheduled time is considered early for hourly booking per user request
      const totalAmt = parseFloat(formData.total_gross_amt || 0);
      const bookingDuration = rType.includes("3") ? 3 : (rType.includes("6") ? 6 : 1);
      const hourlyRate = totalAmt / bookingDuration;
      const amount = Math.round(hourlyRate);
      const minutesEarly = Math.ceil(diffMs / (60 * 1000));
      return { minutesEarly, amount };
    }
    return null;
  };

  const earlyCheckin = getEarlyCheckinInfo();

  const [listDate, setListDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [listData, setListData] = useState([]);

  const [companies, setCompanies] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [bookingTypes, setBookingTypes] = useState([]);
  const [visitingPurposes, setVisitingPurposes] = useState([]);
  const [citizenshipList, setCitizenshipList] = useState([]);
  const [countryList, setCountryList] = useState([]);
  const [stateList, setStateList] = useState([]);
  const [districtList, setDistrictList] = useState([]);
  const [rawStatesData, setRawStatesData] = useState([]);
  const [rawDistrictsData, setRawDistrictsData] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  // Complimentary water bottle prompt (company setting = YES): { item_name, available } while open
  const [waterPrompt, setWaterPrompt] = useState(null);
  const waterPromptResolve = useRef(null);
  const [guestImageCount, setGuestImageCount] = useState(0);
  const [guestImageSuccess, setGuestImageSuccess] = useState(false);
  const [remainingData, setRemainingData] = useState(null);
  const [openRemainingModal, setOpenRemainingModal] = useState(false);
  // Multi-room reservation: "N persons in M rooms - persons in this room?" popup
  const [personsAsk, setPersonsAsk] = useState({ open: false, value: "", total: 0, rooms: 0 });
  // most persons this room may take: each other room still to come keeps at least 1
  const personsMax = (pa) => Math.max(1, pa.total - (pa.rooms - 1));
  const confirmPersonsAsk = () => {
    const n = parseInt(personsAsk.value, 10);
    const max = personsMax(personsAsk);
    if (!(n > 0)) { toast.error("Please enter no of persons for this room"); return; }
    if (n > max) { toast.error(`Max ${max} persons for this room (${personsAsk.rooms - 1} more room(s) still to check in)`); return; }
    setFormData(prev => ({ ...prev, no_of_guests: String(n) }));
    setPersonsAsk(p => ({ ...p, open: false }));
  };
  const [pendingEarlyCheckinData, setPendingEarlyCheckinData] = useState(null);
  const isProcessingSelectRef = React.useRef(false);

  const isPhoneValidTick = (formData.guest_phone_no || '').length === 10 && guestImageSuccess === true && guestImageCount >= 1;

  const checkLowPriceBlocked = (data) => {
    if (!data) return false;
    const isLowPrice = Boolean(
      data.low_price === true ||
      data.low_price === 1 ||
      data.low_price === "1" ||
      data.low_price === "true"
    );
    const isApproved = Boolean(
      data.low_price_approved === true ||
      data.low_price_approved === 1 ||
      data.low_price_approved === "1" ||
      data.low_price_approved === "true"
    );
    return isLowPrice && !isApproved;
  };

  // Apply initialData (from props or location state)
  useEffect(() => {
    const passedData = location.state;
    if (passedData) {
      const targetRes = passedData.resume_reservation_data || passedData;
      if (checkLowPriceBlocked(targetRes)) {
        alert("Check In not possible due to tariff low. Contact admin.");
        toast.error("Check In not possible due to tariff low. Contact admin.");
        return;
      }
      if (passedData.pendingEarlyCheckinData) {
        setPendingEarlyCheckinData(passedData.pendingEarlyCheckinData);
      }
      if (passedData.resume_reservation_data) {
        // Split rooms to ensure only one is used
        const firstNum = String(passedData.room_number || passedData.resume_reservation_data.room_number || "").split(",")[0].trim();
        const firstId = String(passedData.room_id || passedData.resume_reservation_data.room_id || "").split(",")[0].trim();

        handleSelectReservation(passedData.resume_reservation_data, true);

        setFormData(prev => ({
          ...prev,
          room_number: firstNum || prev.room_number,
          room_id: firstId || prev.room_id,
          hasCompletedEarlyCheckin: true,
          original_reservation_check_in_date: passedData.resume_reservation_data.check_in_date || passedData.check_in_date || prev.original_reservation_check_in_date
        }));
        if (firstNum && !firstId) handleRoomSearch(firstNum);
      } else {
        const firstNum = String(passedData.room_number || "").split(",")[0].trim();
        const firstId = String(passedData.room_id || "").split(",")[0].trim();

        setFormData(prev => ({
          ...prev,
          ...passedData,
          reservation_id: passedData.reservation_id || (passedData.status && passedData.status.toUpperCase().includes('RESERVED') ? passedData.id : prev.reservation_id),
          room_number: firstNum || passedData.room_number,
          room_id: firstId || passedData.room_id,
          check_in_date: passedData.check_in_date || prev.check_in_date || "",
          // Check In Guest Name / Phone are typed by staff at check-in, never pre-filled
          check_in_guest_name: "",
          guest_phone_no: "",
          no_of_guests: "",
          original_reservation_check_in_date: passedData.check_in_date || prev.original_reservation_check_in_date
        }));

        if (firstNum && !firstId) {
          handleRoomSearch(firstNum);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, listDate]);

  // Reservation end (its own check-out date + time). Once passed, check-in is not allowed.
  const [reservationEnd, setReservationEnd] = useState(null);
  useEffect(() => {
    setReservationEnd(null);
    if (!formData.reservation_id) return;
    api.get(`api/reservations/${formData.reservation_id}`)
      .then(res => {
        const r = res?.data?.data || res?.data;
        if (r && r.check_out_date) {
          const outDate = dayjs(r.check_out_date).format("YYYY-MM-DD");
          const outTime = (r.check_out_time || "11:00:00").slice(0, 8);
          setReservationEnd(dayjs(`${outDate}T${outTime}`));
        }
      })
      .catch(() => setReservationEnd(null));
  }, [formData.reservation_id]);
  const isReservationExpired = !!(reservationEnd && reservationEnd.isValid() && dayjs().isAfter(reservationEnd));

  useEffect(() => {
    if (formData.reservation_id) {
      api.get(`api/check-ins/remaining?reservation_id=${formData.reservation_id}`)
        .then(res => {
          const data = res?.data?.data || res?.data;
          if (data && data.remaining_persons !== undefined) {
            setRemainingData(data);
            // Last room of the reservation: all remaining persons go here directly.
            // More rooms still to come: ask how many persons are in this room.
            const roomsLeft = Math.max(1, parseInt(data.rooms_to_come ?? data.remaining_rooms, 10) || 1);
            if (roomsLeft > 1 && parseInt(data.remaining_persons, 10) > 1) {
              setFormData(prev => ({ ...prev, no_of_guests: "" }));
              setPersonsAsk({ open: true, value: "", total: parseInt(data.remaining_persons, 10), rooms: roomsLeft });
            } else {
              setFormData(prev => ({ ...prev, no_of_guests: data.remaining_persons }));
            }
          }
        })
        .catch(err => {
          console.log("Failed to fetch remaining check-in details", err);
          setRemainingData(null);
        });
    } else {
      setRemainingData(null);
    }
  }, [formData.reservation_id]);

  // Fetch dropdown options
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [resComps, resRooms, resBookTypes, resPurposes, resCitizens, resCountries, resStates, resDistricts] = await Promise.all([
          // always fresh: a company setting added in the master must show at once
          fetchCachedMaster("api/company-masters", true),
          fetchCachedMaster("api/room-types", true),
          fetchCachedMaster("api/booking-types", true),
          fetchCachedMaster("api/visiting-purposes"),
          fetchCachedMaster("api/citizenships"),
          fetchCachedMaster("api/countries"),
          // always fresh, so states / cities added in Masters show up without logging out
          fetchCachedMaster("api/states", true),
          fetchCachedMaster("api/districts", true)
        ]);
        setCompanies(resComps || []);
        setRawStatesData(resStates || []);
        setRawDistrictsData(resDistricts || []);
        setRoomTypes((resRooms || []).map(t => t.type_name || t.name || t));
        setBookingTypes((resBookTypes || []).map(t => t.type_name || t.name || t));
        setVisitingPurposes((resPurposes || []).map(p => p.visiting_purpose || p.name || p));
        setCitizenshipList((resCitizens || []).map(c => c.citizenship || c.name || c));
        setCountryList((resCountries || []).map(c => c.name || c.country_name || c));
        setStateList((resStates || []).map(s => s.name || s.state_name || s));
        setDistrictList((resDistricts || []).map(d => d.name || d.district_name || d));
      } catch (e) {
        console.error("Failed to fetch options", e);
      }
    };
    fetchOptions();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get(`api/reservations?date=${listDate}`);
        const rawData = res?.data?.data || res?.data || [];
        const filteredData = rawData.filter(r => (r.status || "").toUpperCase() !== "NO SHOW");
        setListData(filteredData);
      } catch (e) {
        setListData([]);
      }
    };
    fetchData();
  }, [listDate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let val = value;

    if (['guest_phone_no', 'booking_phone_no', 'mobile_no'].includes(name)) {
      val = value.replace(/\D/g, '').slice(0, 10);
      if (name === 'guest_phone_no' && isHotelPhone(val)) { alertHotelPhone(); val = ''; }
    } else if (['guest_name', 'check_in_guest_name', 'booking_guest_name'].includes(name)) {
      val = value.replace(/[0-9]/g, '').toUpperCase();
    } else if (['check_in_time', 'check_out_time'].includes(name)) {
      val = value; // Keep as is
    } else {
      val = value.toUpperCase();
    }
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  const handleKeyDown = (e, name) => {
    const configMap = {
      guest_phone_no: 'res_phone_no_method',
      booking_phone_no: 'res_phone_no_method',
      check_in_guest_name: 'res_guest_name_method',
      booking_guest_name: 'res_guest_name_method'
    };
    if (!config || !configMap[name]) return;
    const method = config[configMap[name]] || "TEXT ENTER";

    if (method === "COPY PASTE" || method === "PASTE ONLY" || method === "PASTE ENTER") {
      if (!(e.ctrlKey && (e.key === 'v' || e.key === 'V' || e.key === 'a' || e.key === 'A'))) {
        e.preventDefault();
      }
    }
  };

  const handlePaste = (e, name) => {
    if (name === 'guest_phone_no' || name === 'booking_phone_no') {
      const paste = (e.clipboardData || window.clipboardData).getData('text');
      let clean = paste.replace(/\D/g, '').slice(-10);
      if (name === 'guest_phone_no' && isHotelPhone(clean)) { alertHotelPhone(); clean = ''; }
      e.preventDefault();
      setFormData(prev => ({ ...prev, [name]: clean }));
    }
  };

  // Fetch guest-images count and success status when guest_phone_no reaches 10 digits
  useEffect(() => {
    const phone = formData.guest_phone_no;
    const roomNum = formData.room_number ? String(formData.room_number).trim() : "";
    if (phone && phone.length === 10) {
      let queryUrl = `api/guest-images?phone_number=${phone}`;
      if (roomNum) {
        queryUrl += `&room_number=${encodeURIComponent(roomNum)}`;
      }
      api.get(queryUrl)
        .then(res => {
          const isSuccess = res?.data?.success === true || res?.data?.success === "true" || res?.data?.success === 1;
          const count = res?.data?.count ?? (res?.data?.data?.length ?? 0);
          setGuestImageSuccess(isSuccess);
          setGuestImageCount(count);
        })
        .catch(() => {
          setGuestImageSuccess(false);
          setGuestImageCount(0);
        });
    } else {
      setGuestImageSuccess(false);
      setGuestImageCount(0);
    }
  }, [formData.guest_phone_no, formData.room_number]);

  // ID proofs already uploaded for this room (Saved Submissions, status WAITING, uploaded yesterday or today):
  // their mobile number fills Check in Guest Ph No, so the green tick comes and Check In works.
  // Runs whenever the room or the selected booking changes (room chart, typed room, reservation click,
  // back from early check-in). No waiting upload -> the field stays as before for staff to type.
  const phoneNowRef = useRef("");
  phoneNowRef.current = formData.guest_phone_no || "";
  useEffect(() => {
    const roomNo = String(formData.room_number || "").split(",")[0].trim();
    if (!roomNo || phoneNowRef.current) return;
    let alive = true;
    // only uploads made yesterday or today; older WAITING entries are not looked at
    const yesterday = dayjs().subtract(1, "day").format("YYYY-MM-DD");
    const today = dayjs().format("YYYY-MM-DD");
    api.get("api/guest-images", { room_number: roomNo, status: "waiting", from_date: yesterday, to_date: today }, true)
      .then((r) => {
        if (!alive || phoneNowRef.current) return; // staff typed a number meanwhile
        const list = Array.isArray(r?.data) ? r.data : (Array.isArray(r?.data?.data) ? r.data.data : []);
        const upload = list
          .filter((g) => String(g.status || "").toLowerCase() === "waiting" && String(g.room_number || "").trim() === roomNo)
          .filter((g) => { const d = g.created_at ? dayjs(g.created_at).format("YYYY-MM-DD") : ""; return d === yesterday || d === today; })
          .sort((a, b) => dayjs(b.created_at).valueOf() - dayjs(a.created_at).valueOf())[0];
        const phone = String(upload?.phone_number || "").replace(/\D/g, "").slice(-10);
        if (phone.length !== 10 || isHotelPhone(phone)) return;
        setFormData((prev) => (prev.guest_phone_no || String(prev.room_number || "").split(",")[0].trim() !== roomNo ? prev : { ...prev, guest_phone_no: phone }));
        toast.success(`ID proofs found for room ${roomNo}: Check in Guest Ph No ${phone}`, { toastId: `waiting-phone-${roomNo}` });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [formData.room_number, formData.reservation_id]);

  // Old customer: when Check in Guest Ph No (else Booking Guest Phone No) has 10 digits, fill ID Proof Type,
  // ID Proof No, Visiting Purpose, State, City and Address from the guest's previous visits (newest visit that has them).
  // Typed values are kept.
  const prevVisitPhoneRef = useRef("");
  const autoFilledRef = useRef({});
  useEffect(() => {
    const ten = (v) => String(v || "").replace(/\D/g, "").slice(-10); // "+91 9666..." → last 10
    // only the Check In Guest Ph No fills the guest's last-stay details; the Booking Guest Phone No
    // is often an agent / OTA number shared by many guests, so it never fills them
    const phone = ten(formData.guest_phone_no);
    if (phone.length !== 10) {
      prevVisitPhoneRef.current = "";
      // the phone was removed or changed: take back what the earlier phone had filled (typed values are kept)
      const auto = autoFilledRef.current;
      if (Object.keys(auto).length) {
        autoFilledRef.current = {};
        setFormData((prev) => {
          const next = { ...prev };
          Object.keys(auto).forEach((k) => { if (prev[k] === auto[k]) next[k] = ""; });
          return next;
        });
      }
      return;
    }
    if (prevVisitPhoneRef.current === phone) return;
    prevVisitPhoneRef.current = phone;
    let cancelled = false;
    let done = false;
    api.get(`api/guests/last-details?phone=${phone}`)
      .then((res) => {
        if (cancelled || prevVisitPhoneRef.current !== phone) return;
        done = visitingPurposes.length > 0; // purposes not loaded yet: look again once they are
        const d = res?.data || {};
        const norm = (s) => String(s || "").toUpperCase().replace(/[^A-Z]/g, "").replace("AADHAAR", "AADHAR");
        // only a value the dropdown has (else the box would look empty)
        const pick = (val, opts) => (opts || []).map((o) => String(o).toUpperCase()).find((o) => norm(o) === norm(val)) || "";
        const idType = pick(d.id_proof_type, ID_PROOF_TYPES);
        const idNo = String(d.id_proof_no || "").trim().toUpperCase();
        const purpose = pick(d.visiting_purpose, visitingPurposes);
        // a box is replaced when empty or still holding the value filled by an earlier phone (typed values are kept);
        // a phone with no history clears what the earlier phone had filled, so one guest's details never stay on another
        const auto = autoFilledRef.current;
        setFormData((prev) => {
          const next = { ...prev };
          const filled = {};
          const take = (key, val) => {
            if (!prev[key] || prev[key] === auto[key]) {
              next[key] = val;
              filled[key] = val;
            }
          };
          take("id_proof_type", idType);
          take("id_proof_no", idNo);
          take("visiting_purpose", purpose);
          // City and Address belong to the state: not filled under a different state typed by staff
          take("state", d.state || "");
          const sameState = String(next.state || "").toUpperCase() === (d.state || "");
          take("district_name", sameState ? d.district_name || "" : "");
          const sameCity = sameState && String(next.district_name || "").toUpperCase() === (d.district_name || "");
          take("address", sameCity ? d.address || "" : "");
          autoFilledRef.current = filled;
          return next;
        });
      })
      .catch(() => { });
    return () => {
      cancelled = true;
      if (!done) prevVisitPhoneRef.current = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.guest_phone_no, visitingPurposes]);

  // Update config and fetch extra settings when company name changes
  useEffect(() => {
    const checkCompanySettings = async () => {
      if (!formData.company_name) {
        setConfig(null);
        setFormData(prev => ({ ...prev, print_bill: false }));
        return;
      }

      // Local config check (from company-masters)
      const found = companies.find(c => (c.company_name || "").toUpperCase() === formData.company_name.toUpperCase());
      if (found) setConfig(found);

      // Hit the specific companies API for additional settings (invoice_generate)
      try {
        const res = await api.get(`api/companies?company_name=${encodeURIComponent(formData.company_name.trim())}`);
        const data = res?.data?.data || res?.data || [];
        const list = Array.isArray(data) ? data : [data];
        const targetName = formData.company_name.trim().toUpperCase();
        const companyRecord = list.find(c => (c.company_name || "").trim().toUpperCase() === targetName) || list[0];

        if (companyRecord) {
          const invGen = companyRecord.invoice_generate;
          const shouldPrint = invGen === true || invGen === 1 || String(invGen) === "1" || String(invGen).toUpperCase() === "YES" || String(invGen).toUpperCase() === "TRUE";
          setFormData(prev => ({ ...prev, print_bill: shouldPrint }));
        }
      } catch (e) {
        console.error("Failed to fetch specific company settings", e);
      }
    };

    checkCompanySettings();
  }, [formData.company_name, companies]);

  // Company settings record for this check-in: same company, preferably the same booking / room type
  const companyGivesWaterBottle = (list) => {
    const norm = (v) => String(v || "").replace(/\s+/g, "").toUpperCase();
    const same = (list || []).filter(c => norm(c.company_name) === norm(formData.company_name));
    if (!same.length) return false;
    const exact = same.find(c => norm(c.booking_type) === norm(formData.booking_type) && norm(c.room_type) === norm(formData.room_type))
      || same.find(c => norm(c.booking_type) === norm(formData.booking_type) || norm(c.room_type) === norm(formData.room_type))
      || same[0];
    return String(exact.complimentary_water_bottle || "").toUpperCase() === "YES";
  };

  const answerWaterPrompt = (give) => {
    setWaterPrompt(null);
    if (waterPromptResolve.current) {
      waterPromptResolve.current(give);
      waterPromptResolve.current = null;
    }
  };

  // After check-in: ask "give complimentary water bottle?" (only when the company setting is YES).
  // YES -> 1 bottle recorded as a COMPLIMENTARY sale (amount 0, out of stock). NO -> nothing.
  const offerComplimentaryWaterBottle = async (checkInId) => {
    // fresh settings (the cached company list may be older than a Company Settings change)
    let list = companies;
    try {
      const fresh = await fetchCachedMaster("api/company-masters", true);
      if (Array.isArray(fresh) && fresh.length) list = fresh;
    } catch (e) { /* use cached list */ }
    if (!companyGivesWaterBottle(list)) return;
    let info = { item_name: "WATER BOTTLE", available: null };
    try {
      const res = await api.get("api/stock-sales/water-bottle");
      if (res?.data?.item) info = { item_name: res.data.item.item_name, available: res.data.available };
    } catch (e) { /* still ask; the save reports any stock problem */ }

    const give = await new Promise((resolve) => {
      waterPromptResolve.current = resolve;
      setWaterPrompt(info);
    });
    if (!give) return;

    try {
      const res = await api.post("api/stock-sales/complimentary", {
        check_in_id: checkInId || null,
        room_number: formData.room_number,
        guest_name: formData.check_in_guest_name || formData.booking_guest_name,
        company_name: formData.company_name,
      });
      if (res) toast.success(`Complimentary ${info.item_name} given (Room ${formData.room_number})`);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to record complimentary water bottle");
    }
  };

  const handleSubmit = async () => {
    if (loading) return;
    if (isReservationExpired) {
      toast.error(`Reservation period ended (${reservationEnd.format("DD-MM-YYYY hh:mm A")}). Extend the reservation or mark No Show.`);
      return;
    }

    if (checkLowPriceBlocked(formData)) {
      alert("Check In not possible due to tariff low. Contact admin.");
      toast.error("Check In not possible due to tariff low. Contact admin.");
      return;
    }

    // All boxes are required: name every empty / invalid one and mark it red
    const missing = getMissingFields(formData);
    if (missing.length > 0) {
      setShowMissing(true);
      const labels = missing.map(([key, label]) =>
        PHONE_FIELDS.includes(key) && formData[key] ? `${label} (10 digits)` : label);
      toast.error(`Please enter: ${labels.join(", ")}`, { autoClose: 6000 });
      return;
    }
    setShowMissing(false);

    if (String(formData.check_in_guest_name || "").trim() && !isInitialFirstName(formData.check_in_guest_name)) {
      toast.error("Check In Guest Name must have 2 words with a space (e.g. KAVURI HARI or K HARI)", { autoClose: 6000 });
      return;
    }

    if (isHotelPhone(formData.guest_phone_no)) {
      alertHotelPhone();
      return;
    }

    // Users can check in only when the Check in Guest Ph No shows the green tick
    // (10 digits and the guest's ID images uploaded for that number); a red cross blocks them
    if ((localStorage.getItem("role") || "").toLowerCase() === "user" && !isPhoneValidTick) {
      const phone = String(formData.guest_phone_no || "");
      toast.error(phone.length !== 10
        ? "Please enter the 10-digit Check in Guest Ph No"
        : "Guest ID images are not uploaded for this Check in Guest Ph No. Upload them (green tick) and then Check In.",
        { autoClose: 6000 });
      return;
    }

    if (!await appConfirm("Are you sure you want to save this Check-In?")) return;
    setLoading(true);

    // Admins are not asked for guest name / phone (phone may be missing from the reservation)
    const isUserRole = (localStorage.getItem("role") || "").toLowerCase() === "user";
    if (isUserRole && !formData.check_in_guest_name) {
      toast.error("Please enter ChkIn Guest Name");
      setLoading(false);
      return;
    }
    if (isUserRole && formData.guest_phone_no && formData.guest_phone_no.length < 10) {
      toast.error("Please enter valid 10-digit Guest Phone No");
      setLoading(false);
      return;
    }

    if (!formData.no_of_guests || parseInt(formData.no_of_guests) <= 0) {
      toast.error("Please manually enter Number of Adults");
      setLoading(false);
      return;
    }
    // Childs is typed every time (0 when none); children are not counted in the persons
    if (formData.child === undefined || formData.child === null || String(formData.child).trim() === "" || !/^\d+$/.test(String(formData.child).trim())) {
      toast.error("Please enter Childs (0 if no children)");
      setLoading(false);
      return;
    }
    // Multi-room reservation: leave at least 1 person for each other room still to check in
    if (remainingData) {
      const roomsLeft = Math.max(1, parseInt(remainingData.rooms_to_come ?? remainingData.remaining_rooms, 10) || 1);
      const max = Math.max(1, (parseInt(remainingData.remaining_persons, 10) || 0) - (roomsLeft - 1));
      if (roomsLeft > 1 && parseInt(formData.no_of_guests, 10) > max) {
        toast.error(`Max ${max} adults for this room (${roomsLeft - 1} more room(s) still to check in)`);
        setLoading(false);
        return;
      }
    }

    let roomCapacity = 1;
    if (config) {
      // offered person counts: a rate is set (0 included, e.g. HOUSE GUEST); empty = not applicable
      const offered = (v) => v !== null && v !== undefined && v !== "";
      roomCapacity = offered(config.quad_person_rate) ? 4 : (offered(config.triple_person_rate) ? 3 : (offered(config.double_person_rate) ? 2 : 1));
    }

    try {
      await api.post("api/check-ins/validate-guests", {
        reservation_id: formData.reservation_id ? parseInt(formData.reservation_id) : null,
        room_number: String(formData.room_number || "").trim(),
        guests_count: parseInt(formData.no_of_guests) || 1,
        room_capacity: roomCapacity
      });
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.error || "Guest capacity validation failed.";
      toast.error(errorMsg);
      setLoading(false);
      return;
    }

    let submitRoomId = formData.room_id;
    const currentRoomNum = String(formData.room_number || "").trim();

    // Safety Net: Force lookup if ID is missing but number is present
    if (!submitRoomId && currentRoomNum) {
      try {
        const allRoomsRes = await api.get("api/room-masters");
        const rmList = allRoomsRes?.data?.data || allRoomsRes?.data || [];

        // Aggressive search: look for room number in any possible field name
        const foundRm = rmList.find(r =>
          (r.room_number && String(r.room_number).trim() === currentRoomNum) ||
          (r.room_no && String(r.room_no).trim() === currentRoomNum) ||
          (r.room && String(r.room).trim() === currentRoomNum)
        );

        if (foundRm) {
          submitRoomId = foundRm.id || foundRm.room_master_id || foundRm.room_id;
          setFormData(prev => ({ ...prev, room_id: submitRoomId }));
        }
      } catch (e) {
        console.error("Critical Room Lookup Failure", e);
      }
    }

    const bType = (formData.booking_type || "").toUpperCase();
    const rType = (formData.room_type || "").toUpperCase();
    const isHourlyBooking = bType.includes("HOUR") || bType.includes("HR") || rType.includes("HOUR") || rType.includes("HR");

    if (isHourlyBooking) {
      if (!formData.check_in_time) {
        toast.error("Please select Check-In Time for hourly booking");
        setLoading(false);
        return;
      }
      if (!formData.check_out_time) {
        toast.error("Please select Check-Out Time for hourly booking");
        setLoading(false);
        return;
      }
    }

    const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const systemDate = dayjs(nowIST).format("YYYY-MM-DD");
    const systemTime = dayjs(nowIST).format("HH:mm:ss");

    const currentUser = localStorage.getItem("user_name") || localStorage.getItem("name") || localStorage.getItem("user") || "ADMIN";

    const payload = {
      ...formData,
      room_id: submitRoomId,
      room_number: currentRoomNum,
      no_of_nights: parseInt(formData.no_of_nights) || 1,
      no_of_guests: parseInt(formData.no_of_guests) || 1,
      child: parseInt(formData.child) || 0,
      check_in_date: formData.check_in_date || systemDate,
      check_in_time: formData.check_in_time || systemTime,
      original_check_in_date: systemDate,
      original_check_in_time: systemTime,
      original_check_out_date: formData.check_out_date || dayjs(systemDate).add(1, 'day').format("YYYY-MM-DD"),
      original_check_out_time: formData.check_out_time || "11:00:00",
      status: "Checked-In",
      user_name: currentUser,
      tariff_by: currentUser
    };

    // Validation: Early check-in logic for hourly bookings (3H/6H)
    if (isHourlyBooking && formData.check_in_time) {
      const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      const [schedH, schedM] = formData.check_in_time.split(":").map(Number);
      const scheduledTime = new Date(now);
      scheduledTime.setHours(schedH, schedM, 0, 0);

      const diffMs = scheduledTime - now;

      const isToday = dayjs(formData.check_in_date).isSame(dayjs(), 'day');
      const isOriginalPast = formData.original_reservation_check_in_date && dayjs(formData.original_reservation_check_in_date).startOf('day').isBefore(dayjs().startOf('day'));
      // If early, redirect to early check-in charges
      if (isToday && !isOriginalPast && diffMs > 0 && !formData.hasCompletedEarlyCheckin && !allowBackdated) {
        const minutesEarly = Math.ceil(diffMs / (60 * 1000));

        // Calculate static 1 hour charge based on room type (3H or 6H)
        const totalAmt = parseFloat(formData.total_gross_amt || 0);
        const bookingDuration = rType.includes("3") ? 3 : (rType.includes("6") ? 6 : 1);
        const hourlyRate = totalAmt / bookingDuration;
        const earlyChargeAmount = Math.round(hourlyRate);

        const ok = await appConfirm(`EARLY ARRIVAL DETECTED!\nGuest is checking in ${minutesEarly} minutes before scheduled time.\n\nA static 1-hour charge of Rs. ${earlyChargeAmount} applies.\n\nRedirect to Early Check-In Charges?`);

        if (ok) {
          setLoading(false);
          if (onClose) onClose();
          navigate("/early-checkin", {
            state: {
              reservation_id: formData.reservation_id,
              check_in_id: formData.id,
              room_number: formData.room_number,
              guest_name: formData.check_in_guest_name || formData.booking_guest_name,
              booking_type: formData.booking_type,
              company_name: formData.company_name || "WALKIN",
              total_charges: earlyChargeAmount,
              start_time: dayjs(now).format("HH:mm"),
              end_time: formData.check_in_time,
              post_early_checkin_redirect: '/checkin-form',
              resume_reservation_data: formData,
              reservation_id_to_resume: formData.reservation_id
            }
          });
          return;
        }
      }
    }


    // // ✅ NEW: Block submit if checkout date has already passed
    // if (formData.check_out_date) {
    //   const checkoutDay = dayjs(formData.check_out_date).startOf('day');
    //   if (checkoutDay.isBefore(dayjs().startOf('day'))) {
    //     alert(`⛔ CHECK-IN NOT POSSIBLE!\n\nThe checkout date (${dayjs(formData.check_out_date).format('DD-MM-YYYY')}) has already passed.\n\nCHECKOUT DATE ALREADY PASSED — CHECK-IN NOT POSSIBLE.`);
    //     setLoading(false);
    //     return;
    //   }
    // }

    // Validation: Ensure the room is not locked by another reservation that has this room assigned
    const checkInDate = formData.check_in_date || dayjs().format("YYYY-MM-DD");
    const today = dayjs().startOf('day');

    if (dayjs(checkInDate).isBefore(today)) {
      if (!allowBackdated) {
        toast.error("PLEASE CHECK 'ALLOW BACKDATED' TO PROCEED WITH PAST DATE CHECK-IN");
        setLoading(false);
        return;
      }
    }

    const lockedByOther = listData.find(r =>
      r.room_number &&
      String(r.room_number).split(",").some(n => n.trim() === currentRoomNum) &&
      !["CANCELLED", "NO SHOW", "CHECKED-OUT"].includes(String(r.status).toUpperCase()) &&
      String(r.id) !== String(formData.reservation_id) &&
      // Turnover check: Only flag if they stay BEYOND our check-in day
      dayjs(r.check_out_date).startOf('day').isAfter(dayjs(checkInDate).startOf('day'), 'day')
    );

    // Validation: Block check-in if room is currently occupied by another active CHECKED-IN guest (not just reserved)
    if (currentRoomNum) {
      try {
        const guestRes = await api.get(`api/room-masters/current-guest?room_number=${encodeURIComponent(currentRoomNum)}`);
        const guestData = guestRes?.data?.data || guestRes?.data;
        if (guestData) {
          const guestStatus = (guestData.status || "").toUpperCase();
          const currentAssignedRoom = String(guestData.room_number || guestData.current_room || "").trim();
          const isShiftedToAnotherRoom = currentAssignedRoom && currentAssignedRoom !== currentRoomNum;
          const shiftDetailsArr = guestData.shift_details;
          const isShiftedOut = Array.isArray(shiftDetailsArr) && shiftDetailsArr.some(sd => {
            const fromRoom = String(sd.from_room || "").trim();
            const msg = (sd.message || "").toUpperCase();
            return fromRoom === currentRoomNum || msg.includes(`FROM ${currentRoomNum} `) || msg.includes(`FROM ${currentRoomNum} TO`);
          });

          // ONLY block if the status EXPLICITLY shows an active check-in (not a reservation or unknown state)
          const isActiveCheckin = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => guestStatus.includes(s));
          const isCheckedOut = guestStatus.includes("CHECKED-OUT") || guestStatus.includes("CHECKOUT");
          // Also ensure it has a real check_in_id (not just a reservation record)
          const hasCheckinId = !!(guestData.check_in_id || guestData.check_in_guest_name);
          const curResId = guestData.reservation_id || guestData.id || guestData.check_in_id;
          const formResId = formData.reservation_id || formData.id;
          const isSameRecord = curResId && formResId && String(curResId) === String(formResId);

          if (isActiveCheckin && hasCheckinId && !isCheckedOut && !isSameRecord && !isShiftedToAnotherRoom && !isShiftedOut) {
            toast.error(`⛔ CHECK-IN NOT POSSIBLE!\nRoom ${currentRoomNum} is currently OCCUPIED by ${guestData.guest_name || guestData.check_in_guest_name || 'another guest'}. Please check out the existing guest first.`);
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        // Fallback to checking calendar if current-guest fails
      }

      try {
        const pastCheckinDate = dayjs().subtract(7, 'day').format("YYYY-MM-DD");
        const calRes = await api.get(`api/room-masters/calendar?date=${pastCheckinDate}`);
        const calRooms = calRes?.data?.data || calRes?.data || [];
        const targetRoomObj = calRooms.find(r => String(r.room_number || "").trim() === currentRoomNum);
        if (targetRoomObj && targetRoomObj.calendar) {
          for (let i = targetRoomObj.calendar.length - 1; i >= 0; i--) {
            const dayEntry = targetRoomObj.calendar[i];
            const slots = dayEntry?.slots || [];
            for (const slot of slots) {
              const slotStatus = (slot.status || "").toUpperCase();
              const resStatus = (slot.reservation_details?.status || "").toUpperCase();
              // ONLY block if the slot status is explicitly a checked-in status
              const isCheckinSlot = ["CHECKIN", "OCCUPIED", "INAC", "CHECKEDIN", "CHECKED-IN", "CHECKINAC", "CHECK IN"].some(s => slotStatus.includes(s));
              // The reservation_details status must also confirm it is Checked-In (not just Reserved)
              const resIsCheckedIn = resStatus === "CHECKED-IN" || resStatus === "CHECKEDIN" || resStatus === "CHECKIN" || resStatus === "OCCUPIED" || resStatus === "INAC";
              const isNotCheckedOut = resStatus !== "CHECKED-OUT" && !slotStatus.includes("CHECKED-OUT");
              // Must have an actual check_in_id to be a real checked-in record
              const hasCheckinId = !!(slot.check_in_id);
              const curResId = slot.reservation_id || slot.check_in_id || slot.reservation_details?.id;
              const formResId = formData.reservation_id || formData.id;
              const isSameRecord = curResId && formResId && String(curResId) === String(formResId);

              // Check if guest shifted out of this room
              const currentAssignedRoom = String(slot.check_in_details?.room_number || slot.reservation_details?.room_number || slot.room_number || "").trim();
              const isShiftedToAnotherRoom = currentAssignedRoom && currentAssignedRoom !== currentRoomNum;

              const shiftDetailsArr = slot.check_in_details?.shift_details || slot.shift_details;
              const isShiftedOut = Array.isArray(shiftDetailsArr) && shiftDetailsArr.some(sd => {
                const fromRoom = String(sd.from_room || "").trim();
                const msg = (sd.message || "").toUpperCase();
                return fromRoom === currentRoomNum || msg.includes(`FROM ${currentRoomNum} `) || msg.includes(`FROM ${currentRoomNum} TO`);
              });

              if (isShiftedToAnotherRoom || isShiftedOut || slotStatus.includes("SHIFT")) {
                continue; // Skip checkin slots that shifted out of this room
              }

              // Block ONLY if: slot has check-in status AND has a real check_in_id AND reservation confirms checked-in
              if (isCheckinSlot && isNotCheckedOut && (hasCheckinId || resIsCheckedIn) && !isSameRecord) {
                const activeGuestName = slot.guest_name || slot.reservation_details?.guest_name || "another guest";
                toast.error(`⛔ CHECK-IN NOT POSSIBLE!\nRoom ${currentRoomNum} is currently OCCUPIED by ${activeGuestName}. Please check out the existing guest first.`);
                setLoading(false);
                return;
              }
            }
          }
        }
      } catch (errCal) {
        console.error("Calendar active check-in check error", errCal);
      }
    }

    // WALKIN + MULTIPLE DAY reservation: no early check-in for this booking. A user can check in only from the
    // reserved date + in time; before that only admin / superadmin can check in (no early charges either way).
    const isWalkinMultiDay = normKey(formData.company_name) === normKey("WALKIN")
      && [formData.booking_type, formData.room_type].some(v => String(v || "").toUpperCase().includes("MULTIPLE DAY"));
    if (isWalkinMultiDay && formData.reservation_id && formData.check_in_time && !allowBackdated) {
      const resDate = formData.original_reservation_check_in_date || formData.check_in_date;
      const reservedAt = dayjs(`${dayjs(resDate).format("YYYY-MM-DD")} ${String(formData.check_in_time).slice(0, 8)}`);
      const role = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");
      const isAdminRole = role === "admin" || role === "superadmin";
      if (reservedAt.isValid() && dayjs().isBefore(reservedAt) && !isAdminRole) {
        toast.error(`Check-In allowed only from the reserved time (${reservedAt.format("DD-MM-YYYY hh:mm A")}). Before that only Admin can check in.`);
        setLoading(false);
        return;
      }
    }

    try {
      // 1. Fetch Company Early Check-in Rules before submitting
      let isEarlyCheckIn = false;
      let earlyCheckInData = null;
      if (formData.company_name && !isWalkinMultiDay) {
        try {
          const compRes = await api.get(`api/company-masters/by-name/${encodeURIComponent(formData.company_name.trim())}`);
          const compInfo = compRes?.data?.data || compRes?.data;
          const comp = findCompanyRule(compInfo, formData.company_name, formData.booking_type, formData.room_type, formData.ep_cp_plan);

          if (comp && comp.early_check_in_start_time && comp.early_check_in_end_time) {
            // Calculate exactly the Indian Standard Time (IST)
            const currDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
            const currTime = String(currDate.getHours()).padStart(2, '0') + ":" + String(currDate.getMinutes()).padStart(2, '0');

            const isToday = dayjs(formData.check_in_date).isSame(dayjs(), 'day');
            const isOriginalPast = formData.original_reservation_check_in_date && dayjs(formData.original_reservation_check_in_date).startOf('day').isBefore(dayjs().startOf('day'));
            const userRole = (localStorage.getItem("role") || "").toLowerCase();

            if (!allowBackdated && isToday && !isOriginalPast) {
              if (currTime < comp.early_check_in_start_time) {
                if (userRole === "user") {
                  toast.error(`Check-In before Early Check-In start time (${comp.early_check_in_start_time}) is not allowed for Users. Only Admin can process.`);
                  return;
                } else {
                  isEarlyCheckIn = true;
                  earlyCheckInData = {
                    start_time: comp.early_check_in_start_time,
                    end_time: comp.early_check_in_end_time,
                    early_check_in_amount: comp.early_check_in_amount,
                    company_name: comp.company_name
                  };
                }
              } else if (currTime >= comp.early_check_in_start_time && currTime <= comp.early_check_in_end_time) {
                isEarlyCheckIn = true;
                earlyCheckInData = {
                  start_time: comp.early_check_in_start_time,
                  end_time: comp.early_check_in_end_time,
                  early_check_in_amount: comp.early_check_in_amount,
                  company_name: comp.company_name
                };
              }
            }
          }
        } catch (e) {
          console.error("Failed to check company early check-in rules - trying fallback lookup", e);
          // Fallback: try fetching all companies
          try {
            const allCompRes = await api.get("api/company-masters");
            const allComps = allCompRes?.data?.data || allCompRes?.data || [];
            const comp = findCompanyRule(allComps, formData.company_name, formData.booking_type, formData.room_type, formData.ep_cp_plan);
            if (comp && comp.early_check_in_start_time && comp.early_check_in_end_time) {
              const currDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
              const currTime = String(currDate.getHours()).padStart(2, '0') + ":" + String(currDate.getMinutes()).padStart(2, '0');
              const isToday = dayjs(formData.check_in_date).isSame(dayjs(), 'day');
              const isOriginalPast = formData.original_reservation_check_in_date && dayjs(formData.original_reservation_check_in_date).startOf('day').isBefore(dayjs().startOf('day'));
              const userRole = (localStorage.getItem("role") || "").toLowerCase();

              if (!allowBackdated && isToday && !isOriginalPast) {
                if (currTime < comp.early_check_in_start_time) {
                  if (userRole === "user") {
                    toast.error(`Check-In before Early Check-In start time (${comp.early_check_in_start_time}) is not allowed for Users. Only Admin can process.`);
                    return;
                  } else {
                    isEarlyCheckIn = true;
                    earlyCheckInData = {
                      start_time: comp.early_check_in_start_time,
                      end_time: comp.early_check_in_end_time,
                      early_check_in_amount: comp.early_check_in_amount,
                      company_name: comp.company_name
                    };
                  }
                } else if (currTime >= comp.early_check_in_start_time && currTime <= comp.early_check_in_end_time) {
                  isEarlyCheckIn = true;
                  earlyCheckInData = {
                    start_time: comp.early_check_in_start_time,
                    end_time: comp.early_check_in_end_time,
                    early_check_in_amount: comp.early_check_in_amount,
                    company_name: comp.company_name
                  };
                }
              }
            }
          } catch (err2) { }
        }
      }

      // 2. Submit Check-In
      const checkinRes = await api.post("api/check-ins", payload);
      const createdCheckinId = checkinRes?.data?.id || checkinRes?.data?.data?.id || checkinRes?.data?.check_in_id;
      toast.success("Check-In Successful!");

      // 2b. If pending early check-in charges exist, save them atomically now
      if (pendingEarlyCheckinData) {
        try {
          await api.post("api/guest-additional-services", {
            ...pendingEarlyCheckinData,
            check_in_id: createdCheckinId || pendingEarlyCheckinData.check_in_id || formData.reservation_id || payload.reservation_id
          });
        } catch (errEC) {
          console.error("Failed to save pending early check-in charges", errEC);
        }
      }

      // 2c. Complimentary water bottle (company setting YES -> ask YES / NO)
      await offerComplimentaryWaterBottle(createdCheckinId);

      // 3. Conditional Navigation
      if (isEarlyCheckIn && !formData.hasCompletedEarlyCheckin) {
        toast.info("Early Check-In rules apply. Redirecting to Early Check-In Charges...");
        if (onClose) onClose();
        navigate("/early-checkin", {
          state: {
            reservation_id: formData.reservation_id || formData.id,
            check_in_id: createdCheckinId || formData.check_in_id || formData.id,
            room_number: formData.room_number,
            guest_name: formData.check_in_guest_name,
            booking_type: formData.booking_type,
            room_type: formData.room_type,
            food_plan: formData.ep_cp_plan,
            company_name: earlyCheckInData.company_name || formData.company_name,
            start_time: earlyCheckInData.start_time,
            end_time: earlyCheckInData.end_time,
            total_charges: earlyCheckInData.early_check_in_amount,
            post_early_checkin_redirect: '/room-advance'
          }
        });
      } else {
        if (onClose) {
          onClose();
        } else {
          if (formData.payment_status === "NOT PAID" || !formData.payment_status) {
            navigate("/room-advance", {
              state: {
                room_number: formData.room_number,
                roomData: formData
              }
            });
          } else {
            navigate("/room-master");
          }
        }
      }
    } catch (e) {
      const errorMsg = e.response?.data?.message || e.response?.data?.error || "Failed to save Check-In";
      if (errorMsg.includes("MAINTENANCE") || errorMsg.includes("OCCUPIED")) {
        toast.error(`Error: ${errorMsg}. Please check room ${currentRoomNum} on the Dashboard. It might still be occupied by a previous guest or under maintenance.`);
      } else {
        toast.error(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const toDate = (val) => {
    if (!val) return null;
    const d = dayjs(val);
    return d.isValid() ? d.toDate() : null;
  };

  const handleRoomSearch = async (rawNum) => {
    if (!rawNum) return;
    const num = String(rawNum).split(",")[0].trim();
    try {
      const res = await api.get(`api/room-masters/current-guest?room_number=${num}`);
      const roomData = res?.data?.data || res?.data;
      if (roomData && (roomData.room_master_id || roomData.room_id || roomData.id)) {
        setFormData(prev => ({
          ...prev,
          room_id: roomData.room_master_id || roomData.room_id || roomData.id,
          room_type: (roomData.room_type || prev.room_type || "").toUpperCase()
        }));
        return;
      }
    } catch (e) {
      // It's expected to fail if the room is vacant. Fallback triggered below.
    }

    // Fallback: search in room-types or similar if current-guest throws 404 or missing ID
    try {
      const allRooms = await api.get("api/room-masters");
      const rooms = allRooms?.data?.data || allRooms?.data || [];
      const found = rooms.find(r => String(r.room_number) === String(num));
      if (found) {
        setFormData(prev => ({ ...prev, room_id: found.id, room_type: (found.room_type || prev.room_type || "").toUpperCase() }));
      } else {
        toast.error(`Room ${num} not found in database`);
      }
    } catch (err) {
      console.error("Failed to fetch room masters", err);
    }
  };

  const handleSelectReservation = async (res, bypassEarlyCheck = false) => {
    if (isProcessingSelectRef.current) return;

    if (checkLowPriceBlocked(res)) {
      alert("Check In not possible due to tariff low. Contact admin.");
      toast.error("Check In not possible due to tariff low. Contact admin.");
      return;
    }

    // Block a room-locked reservation up front, before the early check-in redirect,
    // otherwise the guest pays early check-in and the check-in is rejected afterwards
    const roomError = strictRoomError(res, formData.room_number);
    if (roomError) {
      toast.error(roomError);
      return;
    }

    isProcessingSelectRef.current = true;

    try {
      // Step 1: Check early check-in FIRST (before showing popup)
      if (!bypassEarlyCheck) {

        // Company-based early check-in check
        if (res.company_name) {
          try {
            const compRes = await api.get(`api/company-masters/by-name/${encodeURIComponent(res.company_name.trim())}`);
            const compInfo = compRes?.data?.data || compRes?.data;
            const comp = findCompanyRule(compInfo, res.company_name, res.booking_type, res.room_type, res.food_plan || res.ep_cp_plan);
            if (comp && comp.early_check_in_start_time && comp.early_check_in_end_time) {
              const currDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
              const currTime = String(currDate.getHours()).padStart(2, '0') + ":" + String(currDate.getMinutes()).padStart(2, '0');
              const isToday = dayjs(res.check_in_date).isSame(dayjs(), 'day');
              const isOriginalPast = res.check_in_date && dayjs(res.check_in_date).startOf('day').isBefore(dayjs().startOf('day'));

              if (!allowBackdated && isToday && !isOriginalPast) {
                const userRole = (localStorage.getItem("role") || "").toLowerCase();
                const isBeforeStart = currTime < comp.early_check_in_start_time;
                const isWithinTimeframe = currTime >= comp.early_check_in_start_time && currTime <= comp.early_check_in_end_time;

                if (isBeforeStart) {
                  if (userRole === "user") {
                    toast.error(`Check-In before Early Check-In start time (${comp.early_check_in_start_time}) is not allowed for Users. Only Admin can process.`);
                    return;
                  } else {
                    // early check-in popup removed: go straight to charges page

                    if (onClose) onClose();
                    navigate("/early-checkin", {
                      state: {
                        reservation_id: res.id,
                        check_in_id: res.id,
                        room_number: formData.room_number || res.room_number || "",
                        room_id: formData.room_id || res.room_id || res.room_master_id || "",
                        guest_name: res.guest_name || "",
                        company_name: res.company_name,
                        booking_type: res.booking_type,
                        start_time: comp.early_check_in_start_time || "10:00",
                        end_time: comp.early_check_in_end_time || "13:00",
                        total_charges: comp.early_check_in_amount,
                        post_early_checkin_redirect: '/checkin-form',
                        reservation_id_to_resume: res.id,
                        resume_reservation_data: res
                      }
                    });
                    return;
                  }
                } else if (isWithinTimeframe) {
                  // early check-in popup removed: go straight to charges page

                  if (onClose) onClose();
                  navigate("/early-checkin", {
                    state: {
                      reservation_id: res.id,
                      check_in_id: res.id,
                      room_number: formData.room_number || res.room_number || "",
                      room_id: formData.room_id || res.room_id || res.room_master_id || "",
                      guest_name: res.guest_name || "",
                      company_name: res.company_name,
                      booking_type: res.booking_type,
                      start_time: comp.early_check_in_start_time || "10:00",
                      end_time: comp.early_check_in_end_time || "13:00",
                      total_charges: comp.early_check_in_amount,
                      post_early_checkin_redirect: '/checkin-form',
                      reservation_id_to_resume: res.id,
                      resume_reservation_data: res
                    }
                  });
                  return;
                }
              }
            }
          } catch (e) {
            try {
              const allCompRes = await api.get("api/company-masters");
              const allComps = allCompRes?.data?.data || allCompRes?.data || [];
              const comp = findCompanyRule(allComps, res.company_name, res.booking_type, res.room_type, res.food_plan || res.ep_cp_plan);
              if (comp && comp.early_check_in_start_time && comp.early_check_in_end_time) {
                const currDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
                const currTime = String(currDate.getHours()).padStart(2, '0') + ":" + String(currDate.getMinutes()).padStart(2, '0');
                const isToday = dayjs(res.check_in_date).isSame(dayjs(), 'day');
                const isOriginalPast = res.check_in_date && dayjs(res.check_in_date).startOf('day').isBefore(dayjs().startOf('day'));

                if (!allowBackdated && isToday && !isOriginalPast) {
                  const userRole = (localStorage.getItem("role") || "").toLowerCase();
                  const isBeforeStart = currTime < comp.early_check_in_start_time;
                  const isWithinTimeframe = currTime >= comp.early_check_in_start_time && currTime <= comp.early_check_in_end_time;

                  if (isBeforeStart) {
                    if (userRole === "user") {
                      toast.error(`Check-In before Early Check-In start time (${comp.early_check_in_start_time}) is not allowed for Users. Only Admin can process.`);
                      return;
                    } else {
                      // early check-in popup removed: go straight to charges page

                      if (onClose) onClose();
                      navigate("/early-checkin", {
                        state: {
                          reservation_id: res.id,
                          check_in_id: res.id,
                          room_number: formData.room_number || res.room_number || "",
                          room_id: formData.room_id || res.room_id || res.room_master_id || "",
                          guest_name: res.guest_name || "",
                          company_name: res.company_name,
                          booking_type: res.booking_type,
                          start_time: comp.early_check_in_start_time || "10:00",
                          end_time: comp.early_check_in_end_time || "13:00",
                          total_charges: comp.early_check_in_amount,
                          post_early_checkin_redirect: '/checkin-form',
                          reservation_id_to_resume: res.id,
                          resume_reservation_data: res
                        }
                      });
                      return;
                    }
                  } else if (isWithinTimeframe) {
                    // early check-in popup removed: go straight to charges page

                    if (onClose) onClose();
                    navigate("/early-checkin", {
                      state: {
                        reservation_id: res.id,
                        check_in_id: res.id,
                        room_number: formData.room_number || res.room_number || "",
                        room_id: formData.room_id || res.room_id || res.room_master_id || "",
                        guest_name: res.guest_name || "",
                        company_name: res.company_name,
                        booking_type: res.booking_type,
                        start_time: comp.early_check_in_start_time || "10:00",
                        end_time: comp.early_check_in_end_time || "13:00",
                        total_charges: comp.early_check_in_amount,
                        post_early_checkin_redirect: '/checkin-form',
                        reservation_id_to_resume: res.id,
                        resume_reservation_data: res
                      }
                    });
                    return;
                  }
                }
              }
            } catch (err2) { }
          }
        }

        // Hourly (3H/6H) early check-in check
        const bType = (res.booking_type || "").toUpperCase();
        const rType = (res.room_type || "").toUpperCase();
        const isHourly = bType.includes("HOUR") || bType.includes("HR") || rType.includes("HOUR") || rType.includes("HR");

        if (isHourly && res.check_in_time) {
          const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
          const [schedH, schedM] = res.check_in_time.split(":").map(Number);
          const scheduledTime = new Date(now);
          scheduledTime.setHours(schedH, schedM, 0, 0);

          const isToday = dayjs(res.check_in_date).isSame(dayjs(), 'day');
          const isOriginalPast = res.check_in_date && dayjs(res.check_in_date).startOf('day').isBefore(dayjs().startOf('day'));
          const diffMs = scheduledTime - now;
          if (isToday && !isOriginalPast && diffMs > 0 && !allowBackdated) {
            const totalAmt = parseFloat(res.total_gross_amt || res.gross_amount || 0);
            const bookingDuration = rType.includes("3") ? 3 : (rType.includes("6") ? 6 : 1);
            const hourlyRate = totalAmt / (res.room_number ? res.room_number.split(",").length : 1) / bookingDuration;
            const earlyChargeAmount = Math.round(hourlyRate);
            const minutesEarly = Math.ceil(diffMs / (60 * 1000));

            const ok = await appConfirm(`EARLY ARRIVAL DETECTED for ${rType} booking!\nGuest arrived ${minutesEarly} minutes early.\nA static extra charge of Rs. ${earlyChargeAmount} applies.\n\nProceed to Early Check-In charges page?`);
            if (ok) {
              if (onClose) onClose();
              navigate("/early-checkin", {
                state: {
                  reservation_id: res.id,
                  check_in_id: res.id,
                  room_number: formData.room_number || (res.room_number ? String(res.room_number).split(",")[0].trim() : ""),
                  room_id: formData.room_id || (res.room_id ? String(res.room_id).split(",")[0].trim() : ""),
                  guest_name: res.guest_name || "",
                  company_name: res.company_name || "WALKIN",
                  booking_type: res.booking_type,
                  total_charges: earlyChargeAmount,
                  start_time: dayjs(now).format("HH:mm"),
                  end_time: res.check_in_time,
                  post_early_checkin_redirect: '/checkin-form',
                  reservation_id_to_resume: res.id,
                  resume_reservation_data: res
                }
              });
              return;
            }
          }
        }
      }

      // Step 2: continue without the same-guest popup; Check In Guest Name / Phone stay empty for staff to type
      await _continueSelectReservation(res, true, false);
    } finally {
      setTimeout(() => {
        isProcessingSelectRef.current = false;
      }, 600);
    }
  };

  // Only VIP "ROOM RESERVED" bookings (is_room_reserved) are locked to their room, same rule as the
  // backend. A normal "RESERVED ROOM" booking may check in to another room; the backend swaps it.
  const strictRoomError = (res, roomNumber) => {
    const firstRoomNum = res.room_number ? String(res.room_number).split(",")[0].trim() : "";
    const upperResStatus = (res.status || "").toUpperCase();
    const isStrictRoom = upperResStatus === "ROOM RESERVED" ||
      res.is_room_reserved === true || res.is_room_reserved === 1 || res.is_room_reserved === "1";
    if (isStrictRoom && firstRoomNum && roomNumber && firstRoomNum !== String(roomNumber).trim()) {
      return `ERROR: THIS RESERVATION IS STRICTLY FOR ROOM ${firstRoomNum}! YOU CANNOT CHECK-IN TO ROOM ${roomNumber}.`;
    }
    return "";
  };

  const _continueSelectReservation = async (res, bypassEarlyCheck, isSameGuest) => {
    // Extract only the first room if multiple are present in reservation
    const firstRoomNum = res.room_number ? String(res.room_number).split(",")[0].trim() : "";
    const firstRoomId = res.room_id ? String(res.room_id).split(",")[0].trim() : (res.room_master_id ? String(res.room_master_id).split(",")[0].trim() : "");

    const roomError = strictRoomError(res, formData.room_number);
    if (roomError) {
      toast.error(roomError);
      return;
    }

    // Populate form
    let nights = dayjs(res.check_out_date).diff(dayjs(res.check_in_date), 'day');
    // Late arrival (booking was for an earlier day, guest comes today): check in today, so the Check In
    // "Today" box is ticked automatically (same as ticking it by hand; untick goes back to the booking date)
    let checkInDate = res.check_in_date || "";
    const todayStr = dayjs().format("YYYY-MM-DD");
    if (checkInDate && dayjs(checkInDate).startOf('day').isBefore(dayjs().startOf('day'))) {
      checkInDate = todayStr;
      if (nights && res.check_out_date) {
        const diff = dayjs(res.check_out_date).diff(dayjs(todayStr), 'day');
        nights = diff > 0 ? diff : 1;
      }
    }

    setFormData(prev => ({
      ...prev,
      reservation_id: res.id || "",
      room_number: prev.room_number || firstRoomNum || "",
      room_id: prev.room_id || firstRoomId || "",
      booking_guest_name: (res.guest_name || "").toUpperCase(),
      booking_phone_no: res.phone_no || "",
      check_in_guest_name: isSameGuest ? (res.guest_name || "").toUpperCase() : "",
      guest_phone_no: isSameGuest ? (res.phone_no || "") : "",
      check_in_date: checkInDate,
      check_out_date: res.check_out_date || "",
      check_in_time: res.check_in_time || "12:00:00",
      check_out_time: res.check_out_time || "11:00:00",
      no_of_nights: nights || "",
      booking_type: (res.booking_type || "").toUpperCase(),
      room_type: res.room_type ? res.room_type.toUpperCase() : prev.room_type,
      ep_cp_plan: (res.food_plan || "").toUpperCase(),
      company_name: (res.company_name || "").toUpperCase(),
      booking_id: (res.booking_id || "").toUpperCase(),
      no_of_guests: "",
      total_gross_amt: (res.total_gross_amt || res.gross_amount || 0) / (res.room_number ? String(res.room_number).split(",").length : 1),
      previous_advance_paid: (res.advance_amt || res.advance || 0) / (res.room_number ? String(res.room_number).split(",").length : 1),
      payment_status: res.payment_status || prev.payment_status || "",
      status: res.status || prev.status || "",
      original_reservation_check_in_date: res.check_in_date || ""
    }));

    // If we just populated a room number but no ID, search for it
    if (!formData.room_id && (res.room_number || formData.room_number)) {
      handleRoomSearch(res.room_number || formData.room_number);
    }
    toast.info(`Selected Reservation #${res.id}`);
  };

  const getFilteredDistricts = React.useCallback((selectedStateName) => {
    if (!rawDistrictsData || !rawDistrictsData.length) return [];
    if (!selectedStateName) {
      return [...new Set(rawDistrictsData.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
    }
    const stateUpper = selectedStateName.toUpperCase();
    const matchedState = rawStatesData.find(s => {
      const sName = (s.name || s.state_name || s.title || String(s)).toUpperCase();
      return sName === stateUpper;
    });

    const filtered = rawDistrictsData.filter(d => {
      if (matchedState && (String(d.state_id) === String(matchedState.id))) return true;
      const dStateName = (d.state_name || d.state?.name || d.state || "").toUpperCase();
      if (dStateName && dStateName === stateUpper) return true;
      return false;
    });

    if (filtered.length === 0) {
      return [...new Set(rawDistrictsData.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
    }

    return [...new Set(filtered.map(d => (d.name || d.district_name || d).toUpperCase()).filter(Boolean))];
  }, [rawStatesData, rawDistrictsData]);

  const renderField = (name, label, type = "text", options = [], isSelect = false, extraAction = null, isSearchable = false) => {
    const isMultiline = name === 'address';
    let fieldNode;

    // Reservation boxes are always locked (filled only by picking a reservation); Room No is locked when it came
    // from the clicked room; any other box with auto-filled data is locked unless it is a manual entry box
    const isActuallyDisabled = LOCKED_FIELDS.includes(name)
      || (name === 'room_number' ? !!(location.state?.room_number && formData.room_number) : (!!formData[name] && !EDITABLE_FIELDS.includes(name)));

    const fieldStyle = {
      ...darkField,
      width: '100%',
      ...(isMultiline ? { '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: '30px', padding: '0 !important', display: 'flex', alignItems: 'center' } } : {}),
      '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], padding: '2px 8px !important', fontSize: '12px !important', fontWeight: '400 !important', lineHeight: '20px', color: name === 'room_number' ? '#ffa500 !important' : '#ffffff !important', WebkitTextFillColor: name === 'room_number' ? '#ffa500 !important' : '#ffffff !important' },
      ...(missingKeys.includes(name) ? MISSING_BORDER : {})
    };

    if (isSearchable) {
      fieldNode = (
        <Autocomplete
          fullWidth size="small" options={options} value={formData[name] || ""}
          onChange={(event, newValue) => {
            const valUpper = (newValue || "").toUpperCase();
            setFormData(prev => {
              const next = { ...prev, [name]: valUpper };
              if (name === 'state') {
                next.country_name = prev.country_name || "INDIA";
                const filteredCities = getFilteredDistricts(valUpper);
                if (prev.district_name && !filteredCities.includes(prev.district_name.toUpperCase())) {
                  next.district_name = "";
                }
              }
              return next;
            });
          }}
          renderInput={(params) => <TextField {...params} sx={{ ...fieldStyle, background: 'transparent', boxShadow: 'none', border: 'none', height: '30px !important', minHeight: '30px !important' }} />}
          PaperProps={{ sx: { bgcolor: '#223344', color: '#e0e6f0', border: '1px solid #3a4a6b', '& .MuiMenuItem-root:hover': { bgcolor: '#253050' } } }}
          sx={{
            ...fieldStyle,
            height: '32px !important',
            width: '100%',
            '& .MuiOutlinedInput-root': {
              ...fieldStyle['& .MuiOutlinedInput-root'],
              height: '30px !important',
              minHeight: '30px !important',
              padding: '0 !important',
              display: 'flex',
              alignItems: 'center'
            },
            '& .MuiInputBase-input': {
              padding: '2px 8px !important',
              height: '24px !important',
              fontSize: '12px !important',
              fontWeight: '400 !important'
            },
            // keep the dropdown arrow vertically centred like the plain selects
            '& .MuiAutocomplete-endAdornment': {
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              right: '4px !important'
            },
            '& .MuiAutocomplete-endAdornment .MuiIconButton-root': { p: '2px' }
          }}
        />
      );
    } else if (isSelect) {
      fieldNode = (
        <Select fullWidth size="small" name={name} value={formData[name] || ""} onChange={handleInputChange} sx={fieldStyle}>
          <MenuItem value=""><em>-- Select --</em></MenuItem>
          {options.map((o, idx) => <MenuItem key={idx} value={o.toUpperCase()}>{o.toUpperCase()}</MenuItem>)}
        </Select>
      );
    } else if (type === 'date') {
      fieldNode = (
        <Box sx={{
          width: '100%',
          '& .react-datepicker-wrapper': { width: '100%', display: 'block', height: '32px' },
          '& .react-datepicker__input-container input': {
            width: '100%', padding: '4px 8px', background: FIELD_BG, boxShadow: FIELD_SHADOW, color: '#ffffff',
            border: FIELD_BORDER, borderRadius: '0px', fontSize: '12px', fontWeight: '400', height: '32px', boxSizing: 'border-box', outline: 'none'
          },
        }}>
          <DatePicker
            minDate={dayjs().subtract(1, "year").toDate()}
            selected={toDate(formData[name])}
            onChange={(d) => setFormData(prev => ({ ...prev, [name]: dayjs(d).format("YYYY-MM-DD") }))}
            dateFormat="dd-MM-yyyy"
            popperPlacement="bottom-start"
          />
        </Box>
      );
    } else {
      const isPhone = name === 'guest_phone_no' || name === 'booking_phone_no';
      const phoneIsFull = name === 'guest_phone_no' && (formData[name] || '').length === 10;
      const showTick = phoneIsFull && guestImageSuccess === true && guestImageCount >= 1;
      const showCross = phoneIsFull && (!guestImageSuccess || guestImageCount === 0);
      fieldNode = (
        <Box sx={{ position: 'relative', width: '100%' }}>
          <TextField
            fullWidth size="small" name={name} value={formData[name] || ""}
            disabled={isActuallyDisabled}
            onChange={handleInputChange}
            onKeyDown={(e) => handleKeyDown(e, name)}
            onPaste={(e) => handlePaste(e, name)}
            multiline={isMultiline} rows={1}
            type={isPhone ? "tel" : type} sx={{
              ...fieldStyle,
              ...(showTick ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: '#28a745 !important', borderWidth: '2px !important' } } : {}),
              ...(showCross ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: '#ef4444 !important', borderWidth: '2px !important' } } : {})
            }}
            placeholder={isPhone ? "10 Digits" : ""}
            onBlur={name === 'room_number' ? (e) => handleRoomSearch(e.target.value) : null}
            InputProps={(showTick || showCross) ? {
              endAdornment: (
                <Box sx={{
                  position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  bgcolor: showTick ? '#28a745' : '#ef4444',
                  borderRadius: '50%', width: '18px', height: '18px',
                  fontSize: '13px', color: '#fff', fontWeight: 'bold', lineHeight: 1, flexShrink: 0,
                  boxShadow: showTick ? '0 0 6px rgba(40,167,69,0.7)' : '0 0 6px rgba(239,68,68,0.7)'
                }}>{showTick ? '✓' : '✕'}</Box>
              )
            } : {}}
          />
        </Box>
      );
    }

    const isOrangeLabel = ['room_number', 'check_in_guest_name', 'guest_phone_no'].includes(name);

    return (
      <Box sx={{ mb: 0.8, width: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '20px', mb: 0 }}>
          <Typography sx={getDarkLabel()}>
            {label.replace(':', '')}
          </Typography>
          {extraAction && (
            <Typography sx={{ color: '#28a745', fontSize: '9px', fontWeight: '600', cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}>
              {extraAction}
            </Typography>
          )}
        </Box>
        {React.cloneElement(fieldNode, { disabled: isActuallyDisabled })}
      </Box>
    );
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 1, px: 2, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>

      <Grid container spacing={1} sx={{ width: '100%', maxWidth: '1600px', alignItems: 'stretch' }}>
        {/* LEFT COMPONENT - FORM */}
        <Grid item xs={12} lg={5.5} xl={5}>
          <Box sx={{ bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', height: '100%', maxWidth: { xs: '100%', md: '480px' } }}>
            <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>
                Check Page
              </Typography>
              {onClose && (
                <Box onClick={onClose} sx={{ cursor: 'pointer', color: '#ffffff', fontSize: '18px', lineHeight: 1, '&:hover': { color: '#ff5555' } }}>✕</Box>
              )}
            </Box>

            <Box sx={{ px: 2, pt: 1, pb: 1 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '16px' }}>
                {/* Left Main Column */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                    {renderField('room_number', 'Room No:')}
                    {renderField('booking_guest_name', 'Booking Guest Name:')}
                    {renderField('booking_phone_no', 'Booking Guest Phone No:')}
                    {renderField('check_in_guest_name', 'Check In Guest Name:')}
                    {renderField('guest_phone_no', 'Check in Guest Ph No:')}
                    {renderField('id_proof_type', 'ID Proof Type:', 'text', ID_PROOF_TYPES, true)}
                    {renderField('id_proof_no', 'ID Proof No:')}
                    {renderField('state', 'State:', 'text', stateList, true, null, true)}
                    {renderField('district_name', 'City:', 'text', getFilteredDistricts(formData.state), true, 'New', true)}
                    {renderField('address', 'Address:')}
                  </Box>
                </Box>

                {/* Right Main Column */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
                    {renderField('company_name', 'Company Name:')}
                    {renderField('booking_id', 'Booking ID:')}
                    {renderField('room_type', 'Booking Type:')}
                    {renderField('booking_type', 'Room Type:')}
                    {renderField('ep_cp_plan', 'Food Plan:')}
                    {renderField('visiting_purpose', 'Visiting Purpose:', 'text', visitingPurposes, true)}

                    <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('citizenship', 'Citizen Ship:', 'text', citizenshipList, true, 'New')}</Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('country_name', 'Country:', 'text', countryList, true, 'New', true)}</Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, width: '100%', mb: 0.8 }}>
                      <Box sx={{ flex: 3.2, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', gap: 1, mb: 0, height: '20px', alignItems: 'center' }}>
                          <Typography sx={{ ...getDarkLabel(), flex: 1, minWidth: 0 }}>Check In</Typography>
                          <Typography sx={{ ...getDarkLabel(), flex: 1, minWidth: 0 }}>Check Out</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Box sx={{
                            flex: 1, minWidth: 0,
                            '& .react-datepicker-wrapper': { width: '100%', display: 'block', height: '32px' },
                            '& .react-datepicker__input-container input': {
                              width: '100%', padding: '4px 2px', background: FIELD_BG, boxShadow: FIELD_SHADOW, color: '#ffffff',
                              border: missingKeys.includes('check_in_date') ? '1px solid #ef4444' : FIELD_BORDER, borderRadius: '0px', fontSize: '12px', fontWeight: '400', height: '32px', boxSizing: 'border-box', outline: 'none', textAlign: 'center'
                            },
                          }}>
                            <DatePicker
                              selected={toDate(formData.check_in_date)}
                              onChange={(date) => {
                                const formatted = dayjs(date).format("YYYY-MM-DD");
                                setFormData(prev => {
                                  let nights = prev.no_of_nights;
                                  if (prev.check_out_date) {
                                    const diff = dayjs(prev.check_out_date).diff(dayjs(formatted), 'day');
                                    nights = diff > 0 ? diff : 1;
                                  }
                                  return {
                                    ...prev,
                                    check_in_date: formatted,
                                    no_of_nights: nights
                                  };
                                });
                              }}
                              dateFormat="dd-MM-yyyy"
                              disabled
                              customInput={<input />}
                            />
                          </Box>
                          <Box sx={{
                            flex: 1, minWidth: 0,
                            '& .react-datepicker-wrapper': { width: '100%', display: 'block', height: '32px' },
                            '& .react-datepicker__input-container input': {
                              width: '100%', padding: '4px 2px', background: FIELD_BG, boxShadow: FIELD_SHADOW, color: '#ffffff',
                              border: missingKeys.includes('check_out_date') ? '1px solid #ef4444' : FIELD_BORDER, borderRadius: '0px', fontSize: '12px', fontWeight: '400', height: '32px', boxSizing: 'border-box', outline: 'none', textAlign: 'center'
                            },
                          }}>
                            <DatePicker
                              selected={toDate(formData.check_out_date)}
                              onChange={(date) => {
                                const formatted = dayjs(date).format("YYYY-MM-DD");
                                setFormData(prev => {
                                  let nights = prev.no_of_nights;
                                  if (prev.check_in_date) {
                                    const diff = dayjs(formatted).diff(dayjs(prev.check_in_date), 'day');
                                    nights = diff > 0 ? diff : 1;
                                  }
                                  return {
                                    ...prev,
                                    check_out_date: formatted,
                                    no_of_nights: nights
                                  };
                                });
                              }}
                              dateFormat="dd-MM-yyyy"
                              minDate={toDate(formData.check_in_date)}
                              disabled
                              customInput={<input />}
                            />
                          </Box>
                        </Box>
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ mb: 0, height: '20px', display: 'flex', alignItems: 'center' }}>
                          <Typography sx={getDarkLabel()}>Nights</Typography>
                        </Box>
                        <TextField
                          fullWidth
                          size="small"
                          name="no_of_nights"
                          value={formData.no_of_nights || ""}
                          disabled
                          onChange={handleInputChange}
                          sx={{ ...darkField, ...(missingKeys.includes('no_of_nights') ? MISSING_BORDER : {}) }}
                        />
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('no_of_guests', 'Adults:', 'text', [], false, remainingData ? <span onClick={() => setOpenRemainingModal(true)}>Hist</span> : null)}</Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('child', 'Childs:')}</Box>
                    </Box>
                  </Box>
                </Box>
              </Box>

              <Box sx={{ mt: 1.5 }}>
                <Grid container spacing={1} justifyContent="center">
                  <Grid item xs={6}>
                    <Button
                      fullWidth
                      onClick={() => {
                        if (onClose) {
                          onClose();
                        } else {
                          navigate(-1);
                        }
                      }}
                      sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}
                    >
                      Close
                    </Button>
                  </Grid>
                  <Grid item xs={6}>
                    <Button
                      fullWidth
                      onClick={handleSubmit}
                      disabled={loading || isReservationExpired}
                      title={isReservationExpired ? `Reservation period ended (${reservationEnd.format("DD-MM-YYYY hh:mm A")}). Extend the reservation or mark No Show.` : ""}
                      sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}
                    >
                      {loading ? <CircularProgress size={16} color="inherit" /> : "Check In"}
                    </Button>
                  </Grid>
                  {isReservationExpired && (
                    <Grid item xs={12}>
                      <Typography sx={{ color: '#ff6b6b', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' }}>
                        Reservation period ended ({reservationEnd.format("DD-MM-YYYY hh:mm A")}). Extend the reservation or mark No Show to check in.
                      </Typography>
                    </Grid>
                  )}
                </Grid>
              </Box>
            </Box>
          </Box>
        </Grid>

        {/* RIGHT COMPONENT - LIST */}
        <Grid item xs={12} lg={6.5} xl={7}>
          <Box sx={{ bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', height: '100%', width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ ...headBar, py: 0.6, px: { xs: 1, sm: 2 }, display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', md: 'space-between' } }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500', display: { xs: 'none', md: 'block' } }}>
                Reservation List
              </Typography>
              <Box sx={{ display: 'flex', gap: { xs: 0.5, sm: 1 }, alignItems: 'center', width: { xs: '100%', md: 'auto' }, justifyContent: { xs: 'space-between', md: 'flex-end' } }}>
                {[
                  { label: 'Yesterday', val: dayjs().subtract(1, 'day').format("YYYY-MM-DD") },
                  { label: 'Today', val: dayjs().format("YYYY-MM-DD") },
                  { label: 'Tomorrow', val: dayjs().add(1, 'day').format("YYYY-MM-DD") }
                ].map((btn) => (
                  <Button key={btn.label} onClick={() => setListDate(btn.val)}
                    sx={{
                      bgcolor: listDate === btn.val ? '#2C8D8D' : 'rgba(30, 45, 69, 0.5)',
                      color: '#fff', fontSize: '10px', height: '24px', border: '1px solid #0E1729', px: { xs: 0.8, sm: 1.5 },
                      '&:hover': { bgcolor: '#247a7a' }
                    }}>
                    {btn.label.toUpperCase()}
                  </Button>
                ))}
                <TextField type="date" size="small" value={listDate} onChange={(e) => setListDate(e.target.value)}
                  InputProps={{ endAdornment: <EventIcon sx={{ fontSize: 16, color: FIELD_ICON, pointerEvents: 'none', mr: '-6px' }} /> }}
                  sx={{
                    background: 'rgba(30, 45, 69, 0.5)', border: '1px solid #0E1729', borderRadius: '4px', colorScheme: 'dark',
                    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
                    '& .MuiInputBase-root': { position: 'relative' },
                    '& .MuiInputBase-input': { color: '#fff', py: '4px', px: '4px', fontSize: '10px', height: '24px', boxSizing: 'border-box' },
                    '& .MuiInputBase-input::-webkit-calendar-picker-indicator': { opacity: 0, position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0, padding: 0, cursor: 'pointer' }
                  }}
                />
              </Box>
            </Box>

            <TableContainer sx={{ flexGrow: 1 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    {["GUEST NAME", "COMPANY NAME", "BOOKING ID", "ROOMS", "PERSONS", "CHECK IN - OUT", "NIGHT", "GROSS AMT"].map((h, i) => (
                      <TableCell key={h} align={['ROOMS', 'PERSONS', 'NIGHT'].includes(h) ? 'center' : (h === 'GROSS AMT' ? 'right' : 'left')}
                        sx={{
                          bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', borderBottom: '1px solid #2a5566', py: 0, height: '32px', boxSizing: 'border-box', textAlign: 'center',
                          display: (i === 0 || i === 1) ? 'table-cell' : { xs: 'none', md: 'table-cell' },
                          ...(i === 1 ? { width: '120px' } : {}), // COMPANY NAME
                          ...(i === 5 ? { width: '100px' } : {})  // CHECK IN - OUT
                        }}>
                        {h.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {listData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ color: '#8899bb', py: 5, fontSize: '12px' }}>
                        No data found for {dayjs(listDate).format("DD MMM YYYY")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    listData.map((res, idx) => {
                      const nights = dayjs(res.check_out_date).diff(dayjs(res.check_in_date), 'day');
                      return (
                        <TableRow
                          key={idx}
                          onClick={() => handleSelectReservation(res)}
                          sx={{ cursor: 'pointer', '&:hover': { bgcolor: '#1a2035' } }}
                        >
                          <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 0.5 }}>
                            <Typography sx={{ color: '#fff', fontSize: '12px', fontWeight: 'normal', textTransform: 'uppercase' }}>{res.guest_name || res.check_in_guest_name}</Typography>
                            <Typography sx={{ color: '#8899bb', fontSize: '10px' }}>{res.phone_no || res.guest_phone_no}</Typography>
                          </TableCell>
                          <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1c3346', fontSize: '11px', width: '120px' }}>
                            <Typography sx={{ color: '#e0e6f0', fontSize: '11px', fontWeight: 'normal' }}>{res.company_name || 'WALKIN'}</Typography>
                            <Typography sx={{ color: '#8899bb', fontSize: '9px', textTransform: 'uppercase' }}>{res.booking_id || 'N/A'}</Typography>
                          </TableCell>
                          <TableCell sx={{ borderBottom: '1px solid #1c3346', display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography sx={{ color: '#4B90FC', fontSize: '11px', fontWeight: 'normal' }}>{res.booking_id || 'N/A'}</Typography>
                            <Typography sx={{ color: '#8faac8', fontSize: '9px' }}>{res.room_type}</Typography>
                          </TableCell>
                          <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', color: '#e0e6f0', fontSize: '11px', display: { xs: 'none', md: 'table-cell' } }}>
                            {res.room_number ? String(res.room_number).split(",").length : 1}
                          </TableCell>
                          <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography sx={{ color: '#e0e6f0', fontSize: '11px' }}>
                              {res.remaining_persons !== undefined && res.remaining_persons !== null
                                ? res.remaining_persons
                                : (res.no_of_persons || res.no_of_guests || 1)}
                            </Typography>
                            <Typography sx={{ color: '#8faac8', fontSize: '9px' }}>{res.food_plan || res.ep_cp_plan || 'EP'}</Typography>
                          </TableCell>
                          <TableCell sx={{ borderBottom: '1px solid #1c3346', width: '100px', display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography sx={{ color: '#10b981', fontSize: '10px', fontWeight: 'normal' }}>{dayjs(res.check_in_date).format("DD-MM-YYYY")}</Typography>
                            <Typography sx={{ color: '#ef4444', fontSize: '10px', fontWeight: 'normal' }}>{dayjs(res.check_out_date).format("DD-MM-YYYY")}</Typography>
                          </TableCell>
                          <TableCell align="center" sx={{ borderBottom: '1px solid #1c3346', display: { xs: 'none', md: 'table-cell' } }}>
                            <Box sx={{ bgcolor: '#1a2035', color: '#e0e6f0', px: 1, py: 0.2, borderRadius: '4px', fontSize: '11px', fontWeight: 'normal', border: '1px solid #3a4a6b', display: 'inline-block' }}>
                              {nights}
                            </Box>
                          </TableCell>
                          <TableCell align="right" sx={{ borderBottom: '1px solid #1c3346', display: { xs: 'none', md: 'table-cell' } }}>
                            <Typography sx={{ color: '#e0e6f0', fontSize: '11px', fontWeight: 'normal' }}>{parseFloat(res.gross_amount || res.total_gross_amt || 0).toFixed(2)}</Typography>
                            <Typography sx={{ color: '#f59e0b', fontSize: '10px', fontWeight: 'normal' }}>Adv: {parseFloat(res.advance_amt || res.advance || 0).toFixed(2)}</Typography>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Grid>
      </Grid>

      {/* Remaining Check-In Details Modal */}
      {/* Multi-room reservation: persons in this room */}
      <Dialog open={personsAsk.open} onClose={() => setPersonsAsk(p => ({ ...p, open: false }))} maxWidth="xs" fullWidth
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '4px' } }}>
        <Box sx={{ bgcolor: '#2a8a8a', px: 2, py: 1, fontWeight: 'bold', fontSize: '14px' }}>No of Persons</Box>
        <Box sx={{ p: 2 }}>
          <Typography sx={{ fontSize: '13px', mb: 1.5 }}>
            This reservation has <span style={{ color: '#4B90FC', fontWeight: 'bold' }}>{personsAsk.total} members</span> in{' '}
            <span style={{ color: '#4B90FC', fontWeight: 'bold' }}>{personsAsk.rooms} rooms</span>.
            Please enter no of persons for this room.
          </Typography>
          <input autoFocus value={personsAsk.value} placeholder={`1 - ${personsMax(personsAsk)}`}
            onChange={e => { const v = e.target.value.replace(/\D/g, ''); setPersonsAsk(p => ({ ...p, value: v })); }}
            onKeyDown={e => { if (e.key === 'Enter') confirmPersonsAsk(); }}
            style={{ width: '100%', boxSizing: 'border-box', height: 32, background: '#1a2332', color: '#fff', border: '1px solid #4D5E69', padding: '0 8px', fontSize: 14, outline: 'none' }} />
          <Typography sx={{ fontSize: '11px', color: '#8899bb', mt: 1 }}>
            The remaining members go to the next room(s) of this reservation.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
            <Button size="small" variant="contained" onClick={() => setPersonsAsk(p => ({ ...p, open: false }))}
              sx={{ bgcolor: '#e91e63', '&:hover': { bgcolor: '#c2185b' } }}>Cancel</Button>
            <Button size="small" variant="contained" onClick={confirmPersonsAsk}
              sx={{ bgcolor: '#2a8a8a', '&:hover': { bgcolor: '#227070' } }}>OK</Button>
          </Box>
        </Box>
      </Dialog>

      <Dialog open={openRemainingModal} onClose={() => setOpenRemainingModal(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '4px' } }}>
        <DialogTitle sx={{ ...headBar, color: '#fff', fontSize: '15px', py: 1, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Check-In Details
          <Box onClick={() => setOpenRemainingModal(false)} sx={{ cursor: 'pointer', fontSize: '18px', fontWeight: 'bold', '&:hover': { color: '#ff5555' } }}>✕</Box>
        </DialogTitle>
        <DialogContent sx={{ p: 2 }}>
          {remainingData && (
            <Box>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={6}>
                  <Box sx={{ bgcolor: '#1a2035', border: '1px solid #3a4a6b', p: 1.5, borderRadius: '4px' }}>
                    <Typography sx={{ color: '#8faac8', fontSize: '11px', textTransform: 'uppercase', mb: 1 }}>Persons Summary</Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px', mb: 0.5 }}>Total Pax: <span style={{ color: '#4B90FC', fontWeight: 'bold' }}>{remainingData.total_persons}</span></Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px', mb: 0.5 }}>Checked In: <span style={{ color: '#8bc34a', fontWeight: 'bold' }}>{remainingData.checked_in_persons}</span></Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px' }}>Remaining: <span style={{ color: '#ef4444', fontWeight: 'bold' }}>{remainingData.remaining_persons}</span></Typography>
                  </Box>
                </Grid>
                <Grid item xs={6}>
                  <Box sx={{ bgcolor: '#1a2035', border: '1px solid #3a4a6b', p: 1.5, borderRadius: '4px' }}>
                    <Typography sx={{ color: '#8faac8', fontSize: '11px', textTransform: 'uppercase', mb: 1 }}>Rooms Summary</Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px', mb: 0.5 }}>Total Rooms: <span style={{ color: '#4B90FC', fontWeight: 'bold' }}>{remainingData.total_rooms}</span></Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px', mb: 0.5 }}>Checked In: <span style={{ color: '#8bc34a', fontWeight: 'bold' }}>{remainingData.checked_in_rooms}</span></Typography>
                    <Typography sx={{ color: '#e0e6f0', fontSize: '13px' }}>Remaining: <span style={{ color: '#ef4444', fontWeight: 'bold' }}>{remainingData.remaining_rooms}</span></Typography>
                  </Box>
                </Grid>
              </Grid>

              {remainingData.checked_in_details && remainingData.checked_in_details.length > 0 && (
                <Box>
                  <Typography sx={{ color: '#8faac8', fontSize: '12px', textTransform: 'uppercase', mb: 1 }}>Checked-In Rooms Data</Typography>
                  <TableContainer sx={{ border: '1px solid #3a4a6b', borderRadius: '4px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#1a2035' }}>
                        <TableRow>
                          <TableCell sx={{ color: '#8faac8', py: 0.5, borderBottom: '1px solid #3a4a6b', fontSize: '11px' }}>Room No</TableCell>
                          <TableCell sx={{ color: '#8faac8', py: 0.5, borderBottom: '1px solid #3a4a6b', fontSize: '11px' }} align="center">Guests</TableCell>
                          <TableCell sx={{ color: '#8faac8', py: 0.5, borderBottom: '1px solid #3a4a6b', fontSize: '11px' }} align="right">Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {remainingData.checked_in_details.map((dt, idx) => (
                          <TableRow key={idx}>
                            <TableCell sx={{ color: '#e0e6f0', py: 0.5, borderBottom: '1px solid #1e2d45', fontSize: '12px' }}>{dt.room_number}</TableCell>
                            <TableCell sx={{ color: '#e0e6f0', py: 0.5, borderBottom: '1px solid #1e2d45', fontSize: '12px' }} align="center">{dt.no_of_guests}</TableCell>
                            <TableCell sx={{ color: dt.status === 'CHECKED-IN' ? '#8bc34a' : '#e0e6f0', py: 0.5, borderBottom: '1px solid #1e2d45', fontSize: '11px' }} align="right">{dt.status}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* Complimentary water bottle prompt (company setting "Complimentary Water Bottle" = YES) */}
      <Dialog
        open={!!waterPrompt}
        onClose={() => {}}
        disableEscapeKeyDown
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '4px' } }}
      >
        <DialogTitle sx={{ ...headBar, color: '#fff', fontSize: '15px', fontWeight: 600, py: 1.2 }}>
          Complimentary Water Bottle
        </DialogTitle>
        <DialogContent sx={{ pt: '20px !important', textAlign: 'center' }}>
          <Typography sx={{ fontSize: '15px', color: '#fff', mb: 1 }}>
            Give 1 complimentary <b>{waterPrompt?.item_name}</b> to Room <b>{formData.room_number}</b>?
          </Typography>
          {waterPrompt?.available !== null && waterPrompt?.available !== undefined && (
            <Typography sx={{ fontSize: '12px', color: waterPrompt.available > 0 ? '#4caf50' : '#ff4d4d', mb: 2 }}>
              In stock: {waterPrompt.available}
            </Typography>
          )}
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', mb: 1 }}>
            <Button
              variant="contained"
              onClick={() => answerWaterPrompt(true)}
              disabled={waterPrompt?.available === 0}
              sx={{ bgcolor: '#4caf50', minWidth: 110, fontWeight: 700, '&:hover': { bgcolor: '#43a047' } }}
            >
              YES
            </Button>
            <Button
              variant="contained"
              onClick={() => answerWaterPrompt(false)}
              sx={{ bgcolor: '#e62e2e', minWidth: 110, fontWeight: 700, '&:hover': { bgcolor: '#c82323' } }}
            >
              NO
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
