import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Box, Typography, Grid, TextField, Button, Select, MenuItem, Checkbox,
  FormControlLabel, Table, TableBody, TableCell, TableHead, TableRow,
  CircularProgress, Backdrop
} from "@mui/material";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import { fetchCachedMaster } from "../API/masterCache";
import { getImageUrl } from "../utils/getImageUrl";
import MobileCheckinUpdate from "./mobile/MobileCheckinUpdate";
import { phonePopBtn } from "./mobile/mobileButton";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, glassBtn, headBar, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from "../components/common/formTheme";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

const darkField = {
  background: FIELD_BG,
  boxShadow: FIELD_SHADOW,
  borderRadius: '0px',
  border: FIELD_BORDER,
  height: '32px',
  boxSizing: 'border-box',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '& .MuiOutlinedInput-root': {
    color: '#ffffff !important',
    height: '30px',
    fontSize: '12px',
    borderRadius: '0px',
    '&.Mui-disabled': {
      bgcolor: 'transparent',
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
      cursor: 'not-allowed !important',
      pointerEvents: 'none !important',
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
      cursor: 'not-allowed !important',
      pointerEvents: 'none !important',
      userSelect: 'none !important',
    },
    '&:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 100px #0c2139 inset !important',
      WebkitTextFillColor: '#ffffff !important',
      transition: 'background-color 5000s ease-in-out 0s',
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
      cursor: 'not-allowed !important',
      pointerEvents: 'none !important',
    }
  },
  '& .MuiSvgIcon-root': { color: FIELD_ICON },
  '& .react-datepicker-wrapper': { width: '100%' },
};

const getDarkLabel = () => ({
  color: LABEL_COLOR,
  fontSize: '11px',
  fontWeight: '400',
  height: '20px',
  lineHeight: '20px',
  mb: 0,
  whiteSpace: 'nowrap',
  display: 'block'
});

const darkMenuProps = {
  PaperProps: {
    sx: {
      bgcolor: '#1a2b3c',
      border: '1px solid #4D5E69',
      borderRadius: '0px',
      '& .MuiMenuItem-root': {
        fontSize: '12px',
        color: '#e0e6f0',
        '&:hover': { bgcolor: '#2C4A6A' },
        '&.Mui-selected': { bgcolor: '#2C6D8D', color: '#fff' },
        '&.Mui-selected:hover': { bgcolor: '#3A8DAD' },
      },
      '& .MuiMenuItem-root em': {
        color: '#8faac8',
      }
    }
  }
};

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

// 3 HOURS / 6 HOURS / DAY USE bookings check out on the check-in day (booking_type and room_type labels are swapped on this page, so check both)
const normKey = (v) => String(v || "").toUpperCase().replace(/[\s-]/g, "");
const isShortStayType = (fd) => /HOUR|HR|DAYUSE|DAYSUSE/.test(normKey(fd.booking_type) + "|" + normKey(fd.room_type));

// same rule as the Reservation / Check Out forms
const checkIsMobile = () =>
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 900;

export default function CheckinUpdate({ id: propId, onClose, initialData }) {
  const navigate = useNavigate();
  const { id: paramId } = useParams();
  const location = useLocation();
  const id = propId || paramId || location.state?.id;
  const [formData, setFormData] = useState({
    check_in_date: "",
    check_out_date: "",
    check_in_time: "",
    check_out_time: "",
    room_number: "",
    booking_guest_name: "",
    booking_phone_no: "",
    check_in_guest_name: "",
    check_in_guest_phone_no: "",
    guest_phone_no: "",
    id_proof_no: "",
    id_proof_type: "",
    state: "",
    district_name: "",
    address: "",
    visiting_purpose: "",
    company_name: "",
    booking_type: "",
    room_type: "",
    ep_cp_plan: "",
    booking_id: "",
    no_of_guests: "",
    child: "",
    citizenship: "",
    country_name: "",
    reference: "",
    remark: "",
    cust_gst_company: "",
    customer_gst_no: "",
    credit_company: "",
    room_charges: "",
    no_of_nights: "",
    total_charges: "",
    total_tax: "",
    total_gross: "",
    include_tax: false,
    print_bill: null,
    print_bill_checkbox: false,
    invoice_no: "",
    next_invoice_no: "",
    breakfast_shifted_to_today: false,
    advance_amt: 0,
    balance_amt: 0
  });

  const [isMobile, setIsMobile] = useState(checkIsMobile());
  // popup buttons: on the phone the mobile pages' glass button, on the web their own style
  const popBtn = (color, webSx) => (isMobile ? phonePopBtn(color) : webSx);
  const popRowBtn = (color, webSx) => (isMobile ? { ...phonePopBtn(color, '34px'), flex: 'none' } : webSx);
  useEffect(() => {
    const onResize = () => setIsMobile(checkIsMobile());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const prevCompany = useRef("");

  const [companies, setCompanies] = useState([]);
  const [visitingPurposes, setVisitingPurposes] = useState([]);
  const [checkinId, setCheckinId] = useState(null);
  // Reservation date when it is earlier than the actual check-in date: shown above the Check In Date box,
  // and the nights / amounts are counted from it (the Check In Date itself stays the actual arrival date)
  const [resStartDate, setResStartDate] = useState("");
  const [citizenshipList, setCitizenshipList] = useState([]);
  const [countryList, setCountryList] = useState([]);
  const [stateList, setStateList] = useState([]);
  const [districtList, setDistrictList] = useState([]);
  const [rawStatesData, setRawStatesData] = useState([]);
  const [rawDistrictsData, setRawDistrictsData] = useState([]);
  const [fullCompanies, setFullCompanies] = useState([]);
  const [foodPlans, setFoodPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [allPrimaryCompanies, setAllPrimaryCompanies] = useState([]);
  const [isInvoiceGenAllowed, setIsInvoiceGenAllowed] = useState(true);
  const [guestImages, setGuestImages] = useState([]);
  const [lightboxImage, setLightboxImage] = useState(null);

  const [roomTypes, setRoomTypes] = useState([]);
  const [bookingTypes, setBookingTypes] = useState([]);
  const [config, setConfig] = useState(null);
  const [isCreditMasterOpen, setIsCreditMasterOpen] = useState(false);
  const [showShortStayPopup, setShowShortStayPopup] = useState(false);
  const [creditCompanies, setCreditCompanies] = useState([]);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [editingCompany, setEditingCompany] = useState(null);
  const imageInputRef0 = useRef(null);
  const imageInputRef1 = useRef(null);
  const imageInputRef2 = useRef(null);
  const imageInputRef3 = useRef(null);
  const imageInputRef4 = useRef(null);
  const imageInputRef5 = useRef(null);
  const imageInputRefs = [imageInputRef0, imageInputRef1, imageInputRef2, imageInputRef3, imageInputRef4, imageInputRef5];
  const [uploadingImg, setUploadingImg] = useState([false, false, false, false, false, false]);
  // Set once the company is changed on this page: UPDATE stays off until the fields below it are filled again
  const [companyChanged, setCompanyChanged] = useState(false);
  const blank = (v) => String(v ?? "").trim() === "";
  const missingAfterCompanyChange = companyChanged
    ? [["booking_id", "Booking ID"], ["room_type", "Booking Type"], ["booking_type", "Room Type"], ["ep_cp_plan", "Food Plan"]]
        .filter(([k]) => blank(formData[k])).map(([, l]) => l)
    : [];

  useEffect(() => {
    fetchOptions();
    if (id || initialData) fetchCheckinDetails(id || initialData?.id);
    fetchCreditCompanies();
  }, [id, initialData]);

  // Sync options when company or full list changes
  useEffect(() => {
    if (!formData.company_name || fullCompanies.length === 0) return;

    const upperVal = formData.company_name.toUpperCase();
    const matches = fullCompanies.filter(c => (c.company_name || '').toUpperCase() === upperVal);
    if (matches.length === 0) return;

    const splitArr = (str) => (str || '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
    const aggregate = (key) => {
      const all = matches.flatMap(m => {
        let v = m[key] || '';
        if (!v) {
          if (key.includes('booking')) v = m.booking_types || m.booking_type || '';
          else if (key.includes('room')) v = m.room_types || m.room_type || '';
          else if (key.includes('food') || key.includes('plan') || key.includes('breakfast')) v = m.breakfast_plans || m.food_plan || '';
        }
        return splitArr(v);
      });
      return [...new Set(all)];
    };

    const bTypes = aggregate('booking_types');
    const rTypes = aggregate('room_types');
    const fPlans = aggregate('breakfast_plans');

    // Update dropdown options to strictly show company-specific ones created in master
    setBookingTypes(bTypes);
    setRoomTypes(rTypes);
    setFoodPlans(fPlans);

    const b = (formData.booking_type || '').toUpperCase();
    const r = (formData.room_type || '').toUpperCase();
    const f = (formData.ep_cp_plan || '').toUpperCase();

    // Find the closest matching row in the company master to use as the config
    const exactMatch = matches.find(m => {
      const rowBTypes = (m.booking_types || m.booking_type || '').toUpperCase().split(',').map(x => x.trim());
      const rowRTypes = (m.room_types || m.room_type || '').toUpperCase().split(',').map(x => x.trim());
      const rowFPlans = (m.breakfast_plans || m.food_plan || '').toUpperCase().split(',').map(x => x.trim());
      return rowBTypes.includes(b) && rowRTypes.includes(r) && (f === '' || rowFPlans.includes(f));
    }) || matches[0];

    setConfig(exactMatch);

    const isCompanyChanged = prevCompany.current !== "" && prevCompany.current !== formData.company_name;
    const isFirstRun = prevCompany.current === "";
    prevCompany.current = formData.company_name;

    // Check if selected company has ID AUTO GENERATE configured
    const firstMatch = matches[0];
    const isAutoId = (firstMatch?.booking_id_method || "").toUpperCase().includes("ID AUTO");
    const prefixCode = firstMatch?.booking_id_code || firstMatch?.booking_id_details || firstMatch?.booking_id_prefix || "";

    if (isCompanyChanged) {
      if (isAutoId) {
        api.post("api/reservations/generate-booking-id", {
          company_name: formData.company_name,
          booking_id_code: prefixCode
        }).then(idRes => {
          const autoId = idRes?.data?.booking_id || idRes?.booking_id || "";
          setFormData(prev => ({ ...prev, booking_id: autoId }));
        }).catch(() => {
          setFormData(prev => ({ ...prev, booking_id: "" }));
        });
      }
    }

    // Get settings from Company Names Master (primary)
    const primaryComp = allPrimaryCompanies.find(c => (c.company_name || '').toUpperCase() === upperVal);
    const masterInvoiceGen = primaryComp ? primaryComp.invoice_generate : null;

    // Fallback settings from Company Settings Master (detailed)
    const masterBillGenSetting = String(exactMatch?.bill_generate || exactMatch?.invoice_generate || '').toUpperCase();

    let shouldBeChecked = false;
    if (masterInvoiceGen !== null) {
      // Prioritize Company Names Master
      shouldBeChecked = masterInvoiceGen === true || masterInvoiceGen === 1 || String(masterInvoiceGen).toUpperCase() === "YES" || String(masterInvoiceGen).toUpperCase() === "TRUE" || String(masterInvoiceGen) === "1";
    } else {
      // Fallback
      shouldBeChecked = masterBillGenSetting === "YES" || masterBillGenSetting === "TRUE" || exactMatch?.bill_generate === 1 || exactMatch?.invoice_generate === true;
    }

    // Always display the Print Bill option (checkbox)
    setIsInvoiceGenAllowed(true);

    // Company changed: Booking ID / Booking Type / Room Type / Food Plan are emptied and must be
    // filled again before UPDATE (saving them empty wiped the booking ID from the stay's records).
    // Otherwise auto-fill empty fields when exactly one option is available in master.
    if (isCompanyChanged) setCompanyChanged(true);
    setFormData(prev => ({
      ...prev,
      booking_id: isCompanyChanged ? (isAutoId ? prev.booking_id : "") : prev.booking_id,
      booking_type: isCompanyChanged ? "" : ((!prev.booking_type || prev.booking_type === '') && bTypes.length === 1 ? bTypes[0] : prev.booking_type),
      room_type: isCompanyChanged ? "" : ((!prev.room_type || prev.room_type === '') && rTypes.length === 1 ? rTypes[0] : prev.room_type),
      ep_cp_plan: isCompanyChanged ? "" : ((!prev.ep_cp_plan || prev.ep_cp_plan === '') && fPlans.length === 1 ? fPlans[0] : prev.ep_cp_plan),
      print_bill_checkbox: isCompanyChanged ? shouldBeChecked : (isFirstRun ? (prev.print_bill_checkbox !== undefined ? prev.print_bill_checkbox : shouldBeChecked) : prev.print_bill_checkbox)
    }));
  }, [formData.company_name, formData.booking_type, formData.room_type, formData.ep_cp_plan, fullCompanies, allPrimaryCompanies]);

  const fetchOptions = async () => {
    try {
      const [resPurposes, resCitizens, resCountries, resStates, resDistricts, resComps, resRooms, resBookings, resFood, resPrimaryComps] = await Promise.all([
        fetchCachedMaster("api/visiting-purposes"),
        fetchCachedMaster("api/citizenships"),
        fetchCachedMaster("api/countries"),
        fetchCachedMaster("api/states", true),
        fetchCachedMaster("api/districts", true),
        // always fresh: a company setting added in the master must show at once
          fetchCachedMaster("api/company-masters", true),
        fetchCachedMaster("api/room-types", true),
        fetchCachedMaster("api/booking-types", true),
        fetchCachedMaster("api/food-plans"),
        fetchCachedMaster("api/companies")
      ]);
      setAllPrimaryCompanies(resPrimaryComps || []);
      setRawStatesData(resStates || []);
      setRawDistrictsData(resDistricts || []);
      setVisitingPurposes((resPurposes || []).map(p => p.visiting_purpose || p.name || p).filter(Boolean));
      setCitizenshipList((resCitizens || []).map(c => c.citizenship || c.name || c).filter(Boolean));
      setCountryList((resCountries || []).map(c => c.name || c.country_name || c).filter(Boolean));
      setStateList((resStates || []).map(s => s.name || s.state_name || s).filter(Boolean));
      setDistrictList((resDistricts || []).map(d => d.name || d.district_name || d).filter(Boolean));
      const comps = resComps || [];
      setFullCompanies(comps);
      // Deduplicate company names (API returns multiple rows per company for each booking_type combo)
      const compNames = [...new Set(comps.map(c => c.company_name || c.name).filter(Boolean).map(n => n.toUpperCase()))];
      if (!compNames.includes('WALKIN')) compNames.unshift('WALKIN');
      setCompanies(compNames);
      setRoomTypes([...new Set((resRooms || []).map(r => (r.room_type || r.name || r).toUpperCase()).filter(Boolean))]);
      setBookingTypes([...new Set((resBookings || []).map(b => (b.booking_type || b.name || b).toUpperCase()).filter(Boolean))]);
      setFoodPlans([...new Set((resFood || []).map(f => (f.food_plan || f.name || f).toUpperCase()).filter(Boolean))]);
      try {
        const invRes = await api.get("api/reports/next-invoice-number");
        if (invRes?.data?.next_invoice_no) setFormData(prev => ({ ...prev, next_invoice_no: invRes.data.next_invoice_no }));
      } catch (err) { }
    } catch (e) { }
  };

  const fetchCreditCompanies = async () => {
    try {
      const res = await api.get("api/credit-companies");
      setCreditCompanies(res?.data?.data || res?.data || []);
    } catch (e) { }
  };

  const fetchCheckinDetails = async (targetId) => {
    if (!targetId) return;
    // a freshly loaded check-in is not a company change
    prevCompany.current = "";
    setCompanyChanged(false);
    setLoading(true);
    try {
      let data = null;
      const targetRoomNum = location.state?.room_number;
      const targetCheckinId = location.state?.check_in_id;
      const targetBookingId = location.state?.booking_id;
      const targetGuestName = location.state?.guest_name;

      const matchesRoom = (d) => {
        if (!d) return false;
        if (!targetRoomNum) return true;
        const rooms = String(d.room_number || "").split(',').map(r => r.trim());
        return rooms.includes(String(targetRoomNum).trim());
      };

      // 1. If check_in_id was explicitly passed in state, try fetching directly
      if (targetCheckinId) {
        try {
          const directRes = await api.get(`api/check-ins/${targetCheckinId}`);
          let d = directRes?.data?.data || directRes?.data;
          if (Array.isArray(d) && d.length > 0) d = d[0];
          if (d && d.id && matchesRoom(d)) {
            data = d;
          }
        } catch (e) { }
      }

      // 2. Try current-guest API for the target room (guarantees active guest for room)
      if (!data && targetRoomNum) {
        try {
          const cgRes = await api.get(`api/room-masters/current-guest?room_number=${targetRoomNum}`);
          let cgData = cgRes?.data?.data || cgRes?.data;
          if (Array.isArray(cgData) && cgData.length > 0) cgData = cgData[0];
          if (cgData && (cgData.id || cgData.reservation_id)) {
            data = cgData;
          }
        } catch (e) { }
      }

      // 3. Try direct fetch with targetId
      if (!data) {
        try {
          const directRes = await api.get(`api/check-ins/${targetId}`);
          let d = directRes?.data?.data || directRes?.data;
          if (Array.isArray(d) && d.length > 0) d = d[0];
          if (d && d.id && matchesRoom(d)) {
            data = d;
          }
        } catch (e) { }
      }

      // 4. Fetch list of all check-ins and search with room_number filter
      if (!data) {
        try {
          const allRes = await api.get("api/check-ins");
          const list = allRes?.data?.data || allRes?.data || [];

          let pool = targetRoomNum
            ? list.filter(c => matchesRoom(c))
            : list;

          const searchPool = pool.length > 0 ? pool : list;

          const found = searchPool.find(c => String(c.id) === String(targetCheckinId)) ||
            searchPool.find(c => String(c.id) === String(targetId)) ||
            searchPool.find(c => String(c.reservation_id) === String(targetId)) ||
            searchPool.find(c => String(c.booking_id) === String(targetId)) ||
            (targetRoomNum && pool.length > 0 ? pool[0] : null);

          if (found) {
            data = found;
            try {
              const singleRes = await api.get(`api/check-ins/${found.id}`);
              let singleData = singleRes?.data?.data || singleRes?.data;
              if (Array.isArray(singleData) && singleData.length > 0) singleData = singleData[0];
              if (singleData) data = { ...data, ...singleData };
            } catch (e) { }
          }
        } catch (err) { }
      }

      // 5. Fallback to reservation API
      if (!data) {
        try {
          const res2 = await api.get(`api/reservations/${targetId}`);
          data = res2?.data?.data || res2?.data;
          if (Array.isArray(data) && data.length > 0) data = data[0];
        } catch (e) { }
      }
      if (data) {
        setCheckinId(data.id || targetId);
        if (data.guest_images) setGuestImages(data.guest_images);
        const origCheckout = data.original_check_out_date || data.check_out_date || "";

        const childVal = data.child !== undefined && data.child !== null ? data.child : (data.childs !== undefined && data.childs !== null ? data.childs : 0);
        const remarkVal = data.remarks !== undefined && data.remarks !== null ? data.remarks : (data.remark !== undefined && data.remark !== null ? data.remark : "");

        setFormData(prev => ({
          ...prev,
          ...data,
          child: childVal,
          childs: childVal,
          remark: remarkVal,
          remarks: remarkVal,
          original_check_out_date: prev.original_check_out_date || origCheckout,
          room_charges: data.room_charges || (data.rent || "0"),
          no_of_nights: data.no_of_nights || "1",
          print_bill_checkbox: data.print_bill === true || data.print_bill === 1 || String(data.print_bill).toUpperCase() === 'YES' || String(data.print_bill).toUpperCase() === 'TRUE'
        }));
        // Reservation date earlier than the check-in date (guest reserved for the 5th, came on the 6th):
        // the Check In Date stays the actual one, the reservation date is shown above it, and the
        // nights / amounts are counted from the reservation date
        let nightsVal = data.no_of_nights || 1;
        setResStartDate("");
        if (data.reservation_id) {
          try {
            const resRes = await api.get(`api/reservations/${data.reservation_id}`, {}, true);
            let resv = resRes?.data?.data || resRes?.data;
            if (Array.isArray(resv)) resv = resv[0];
            // Reference / Remark entered on the reservation show here when the check-in has none
            const blank = (v) => v === undefined || v === null || String(v).trim() === "";
            const resRef = resv?.reference;
            const resRemark = !blank(resv?.remark) ? resv.remark : resv?.remarks;
            if ((blank(data.reference) && !blank(resRef)) || (blank(remarkVal) && !blank(resRemark))) {
              setFormData(prev => ({
                ...prev,
                ...(blank(prev.reference) && !blank(resRef) ? { reference: resRef } : {}),
                ...(blank(prev.remark) && blank(prev.remarks) && !blank(resRemark) ? { remark: resRemark, remarks: resRemark } : {}),
              }));
            }
            if (!data.check_in_date) throw new Error("no check-in date");
            const resDate = resv?.check_in_date ? dayjs(resv.check_in_date).format("YYYY-MM-DD") : "";
            if (resDate && dayjs(resDate).isBefore(dayjs(data.check_in_date), 'day')) {
              setResStartDate(resDate);
              const outDate = data.check_out_date ? dayjs(data.check_out_date) : null;
              const diff = outDate && outDate.isValid() ? outDate.diff(dayjs(resDate), 'day') : 0;
              nightsVal = diff > 0 ? diff : 1;
              setFormData(prev => ({ ...prev, no_of_nights: nightsVal }));
            }
          } catch (e) { }
        }
        calculateBilling(data.include_tax, data.room_charges || data.rent, nightsVal);
      }
    } catch (err) { } finally { setLoading(false); }
  };

  const calculateBilling = async (isTaxIncluded, charges, nights) => {
    try {
      const res = await api.post("api/calculate-checkin-financials", {
        room_charges_per_night: charges,
        no_of_nights: nights,
        include_tax: !!isTaxIncluded
      });
      const data = res.data;
      setFormData(prev => ({
        ...prev,
        include_tax: !!isTaxIncluded,
        total_charges: data.total_charges,
        total_tax: data.total_tax,
        total_gross: data.total_gross,
        balance_amt: (Math.abs((parseFloat(data.total_gross) || 0) - (parseFloat(prev.advance_amt) || 0)) < 0.005 ? 0 : ((parseFloat(data.total_gross) || 0) - (parseFloat(prev.advance_amt) || 0))).toFixed(2).replace(/^-0\.00$/, '0.00')
      }));
    } catch (e) { }
  };

  const handleAutoCalc = (tax, charges, nights) => calculateBilling(tax, charges, nights);

  const handleCompanyChange = useCallback((val) => {
    const newCompany = val.toUpperCase();
    setFormData(prev => ({
      ...prev,
      company_name: newCompany,
      booking_id: "",
      booking_type: "",
      room_type: "",
      ep_cp_plan: ""
    }));
  }, []);

  const getFilteredDistricts = useCallback((selectedStateName) => {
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

  // Check In Time box shows the guest's actual arrival time (original_check_in_time, e.g. 03:14 PM) instead of
  // the standard 12:00 PM slot time; the saved check_in_time only changes when the user picks a new time
  const [checkInTimeTouched, setCheckInTimeTouched] = useState(false);
  const actualCheckInTime = (() => {
    const t = String(formData.original_check_in_time || "").slice(0, 8);
    if (!/^\d{2}:\d{2}/.test(t)) return "";
    const sameDay = !formData.original_check_in_date || !formData.check_in_date
      || dayjs(formData.original_check_in_date).format("YYYY-MM-DD") === dayjs(formData.check_in_date).format("YYYY-MM-DD");
    return sameDay ? (t.length === 5 ? `${t}:00` : t) : "";
  })();
  const shownCheckInTime = (!checkInTimeTouched && actualCheckInTime) ? actualCheckInTime : (formData.check_in_time || "12:00:00");
  const timeLabel = (v) => {
    const [hh, mm] = String(v).split(":").map(Number);
    if (Number.isNaN(hh)) return v;
    const h = hh === 0 ? 12 : (hh > 12 ? hh - 12 : hh);
    return `${String(h).padStart(2, "0")}:${String(mm || 0).padStart(2, "0")} ${hh >= 12 ? "PM" : "AM"}`;
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'company_name') {
      handleCompanyChange(value);
      return;
    }
    let rawVal = value;
    if (['guest_name', 'check_in_guest_name', 'booking_guest_name'].includes(name)) {
      rawVal = rawVal.replace(/[0-9]/g, '');
    }
    const finalVal = type === 'checkbox' ? checked : rawVal.toUpperCase();
    setFormData(prev => {
      const next = { ...prev, [name]: finalVal };
      if (name === 'state') {
        next.country_name = prev.country_name || "INDIA";
        const filteredCities = getFilteredDistricts(finalVal);
        if (prev.district_name && !filteredCities.includes(prev.district_name.toUpperCase())) {
          next.district_name = "";
        }
      }
      // Guest GST Company Name + GST No both typed: tick Print Bill (GST bill is needed)
      // only one of them filled: Print Bill stays unticked
      if (name === 'cust_gst_company' || name === 'customer_gst_no') {
        next.print_bill_checkbox = Boolean(String(next.cust_gst_company || '').trim() && String(next.customer_gst_no || '').trim());
      }
      if (name === 'child' || name === 'childs') {
        next.child = finalVal;
        next.childs = finalVal;
      }
      if (name === 'remark' || name === 'remarks') {
        next.remark = finalVal;
        next.remarks = finalVal;
      }
      if (name === 'no_of_nights' || name === 'room_charges') {
        setTimeout(() => {
          calculateBilling(next.include_tax, next.room_charges, next.no_of_nights);
        }, 0);
      }
      return next;
    });
  };

  const handleDateChange = (field, dateVal) => {
    if (!dateVal) return;
    const formatted = dayjs(dateVal).format("YYYY-MM-DD");
    setFormData(prev => {
      if (field === 'check_out_date' && isShortStayType(prev) && prev.check_in_date && formatted !== prev.check_in_date) {
        toast.error(`Day use / hourly booking: check-out date must be ${dayjs(prev.check_in_date).format("DD-MM-YYYY")}. Change the booking type to stay longer.`);
        return prev;
      }
      if (field === 'check_out_date') {
        const minAllowedDate = (isUserRole && (prev.original_check_out_date || prev.check_out_date))
          ? (prev.original_check_out_date || prev.check_out_date)
          : prev.check_in_date;
        if (minAllowedDate && dayjs(formatted).isBefore(dayjs(minAllowedDate), 'day')) {
          toast.error(`Check-out date cannot be before ${dayjs(minAllowedDate).format("DD-MM-YYYY")}`);
          return prev;
        }
      }
      const next = { ...prev, [field]: formatted };
      if (field === 'check_in_date' && isShortStayType(prev)) next.check_out_date = formatted;
      // nights are counted from the reservation date when it is earlier than the check-in date
      const inDate = (resStartDate && dayjs(resStartDate).isBefore(dayjs(next.check_in_date), 'day'))
        ? dayjs(resStartDate) : dayjs(next.check_in_date);
      const outDate = dayjs(next.check_out_date);
      if (inDate.isValid() && outDate.isValid()) {
        let diff = outDate.diff(inDate, 'day');
        if (diff <= 0) diff = 1; // Minimum 1 night

        if (diff !== Number(prev.no_of_nights)) {
          next.no_of_nights = diff;
          setTimeout(() => {
            calculateBilling(next.include_tax, next.room_charges, diff);
          }, 0);
        }
      }
      return next;
    });
  };

  // Image upload handler
  const handleImageUpload = async (index, file) => {
    if (!file || !checkinId) return;
    // User role cannot upload / change ID proof images here (view only)
    if ((localStorage.getItem('role') || '').toLowerCase() === 'user') return;
    setUploadingImg(prev => { const a = [...prev]; a[index] = true; return a; });
    try {
      const fd = new FormData();
      fd.append('guest_image', file);
      fd.append('check_in_id', checkinId);
      fd.append('image_index', index);
      const res = await api.post('api/check-in-images', fd);
      const newImgs = res?.data?.guest_images || res?.data?.data?.guest_images;
      if (newImgs) setGuestImages(newImgs);
      else {
        // Re-fetch to get updated images
        const refetch = await api.get(`api/check-ins/${checkinId}`);
        const d = refetch?.data?.data || refetch?.data;
        const imgs = (Array.isArray(d) ? d[0] : d)?.guest_images;
        if (imgs) setGuestImages(imgs);
      }
      toast.success('Image uploaded');
    } catch (e) {
      toast.error('Image upload failed');
    } finally {
      setUploadingImg(prev => { const a = [...prev]; a[index] = false; return a; });
    }
  };

  const handleUpdate = async () => {
    if (missingAfterCompanyChange.length > 0) {
      toast.error(`Company changed: enter ${missingAfterCompanyChange.join(", ")}`);
      return;
    }
    // Guest GST: Company Name and GST No go together - one filled means both are required
    const gstName = String(formData.cust_gst_company || '').trim();
    const gstNo = String(formData.customer_gst_no || '').trim();
    if ((gstName && !gstNo) || (!gstName && gstNo)) {
      toast.error(`Enter both Guest GST Company Name and Guest GST Company No (${gstName ? 'GST Company No' : 'GST Company Name'} is empty)`);
      return;
    }
    if (!await appConfirm("Update Check-In?")) return;
    try {
      const childVal = formData.child !== undefined && formData.child !== "" ? (parseInt(formData.child) || 0) : (formData.childs !== undefined && formData.childs !== "" ? (parseInt(formData.childs) || 0) : 0);
      const remarkVal = formData.remarks !== undefined && formData.remarks !== null && formData.remarks !== "" ? formData.remarks : (formData.remark !== undefined && formData.remark !== null ? formData.remark : "");

      const payload = {
        ...formData,
        child: childVal,
        childs: childVal,
        remarks: remarkVal,
        remark: remarkVal,
        print_bill: formData.print_bill_checkbox
      };
      await api.put(`api/check-ins/${checkinId}`, payload);
      toast.success("Updated Successfully");
      if (onClose) onClose(); else navigate(-1);
    } catch (e) { toast.error("Update failed"); }
  };

  // Print Bill ticked on a stay without an invoice no yet: fetch the next invoice no to show under it
  useEffect(() => {
    if (!formData.print_bill_checkbox || formData.invoice_no) return;
    let alive = true;
    api.get("api/reports/next-invoice-number", null, true)
      .then((res) => {
        const nxt = res?.data?.next_invoice_no;
        if (alive && nxt) setFormData(prev => ({ ...prev, next_invoice_no: nxt }));
      })
      .catch(() => { });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.print_bill_checkbox, formData.invoice_no]);

  const handleAddCreditCompany = async () => {
    const name = newCompanyName.trim().toUpperCase();
    if (!name) { toast.error("Please enter a company name"); return; }
    try {
      await api.post("api/credit-companies", { company_name: name });
      toast.success("Credit Company added successfully!");
      setNewCompanyName("");
      await fetchCreditCompanies();
      // Auto-select the newly added company in the form
      setFormData(prev => ({ ...prev, credit_company: name }));
      setIsCreditMasterOpen(false);
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to add credit company");
    }
  };

  const handleUpdateCreditCompany = async () => {
    if (!editingCompany) return;
    const name = newCompanyName.trim().toUpperCase();
    if (!name) { toast.error("Please enter a company name"); return; }
    try {
      const oldName = editingCompany.company_name;
      await api.put(`api/credit-companies/${editingCompany.id}`, { company_name: name }, true);
      toast.success("Credit Company updated successfully!");
      setNewCompanyName("");
      setEditingCompany(null);
      await fetchCreditCompanies();
      // this form had the old name selected: show the new one
      setFormData(prev => ((prev.credit_company || '').toUpperCase() === (oldName || '').toUpperCase() ? { ...prev, credit_company: name } : prev));
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to update credit company");
    }
  };

  // Removes it from the Credit Company list only; stays already saved with this name keep it
  const handleDeleteCreditCompany = async (cid, cname = "") => {
    if (!await appConfirm(`Delete credit company "${cname}"?\n\nIt will not be shown for new entries. Old records saved with it are not changed.`)) return;
    try {
      await api.delete(`api/credit-companies/${cid}`, null, true);
      toast.success("Deleted successfully!");
      if (editingCompany?.id === cid) { setEditingCompany(null); setNewCompanyName(""); }
      await fetchCreditCompanies();
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to delete credit company");
    }
  };

  const userRole = (localStorage.getItem('role') || '').toLowerCase();
  const isUserRole = userRole === 'user';

  // only one of Guest GST Company Name / GST No filled: Update stays disabled
  const gstHalfFilled = Boolean(String(formData.cust_gst_company || '').trim()) !== Boolean(String(formData.customer_gst_no || '').trim());

  const isFieldDisabled = (name) => {
    // Room Number & Room Rates locked for ALL roles (User, Admin, Super Admin)
    if (['room_number', 'room_charges', 'total_charges', 'total_gross'].includes(name)) {
      return true;
    }
    // User role: every field is locked (Check In Guest Name, Phone No, No of Persons, ID Proof upload too)
    // except Guest GST Company Name / No; filling both ticks Print Bill. Admin / Super Admin: open
    if (isUserRole) {
      if (['cust_gst_company', 'customer_gst_no',
        // guest details the User can correct
        'id_proof_no', 'id_proof_type', 'state', 'district_name', 'address', 'visiting_purpose',
        'reference', 'remark', 'child'].includes(name)) return false;
      // walk-in kinds (WALKIN, TREEBO-WALKIN, ... any name with WALKIN): User can move the Check Out Date
      // forward only (the date picker's min date is the saved check-out date for User)
      const compKey = String(formData.company_name || '').toUpperCase().replace(/[^A-Z]/g, '');
      if (name === 'check_out_date' && compKey.includes('WALKIN')) return false;
      return true;
    }
    return false;
  };

  const renderField = (name, label, type = "text", options = [], isSelect = false, extraBtn = null) => {
    let rawVal = formData[name];
    if ((rawVal === undefined || rawVal === null || rawVal === "") && name === 'remark') rawVal = formData.remarks;
    if ((rawVal === undefined || rawVal === null || rawVal === "") && name === 'child') rawVal = formData.childs;
    const val = (rawVal !== undefined && rawVal !== null) ? String(rawVal) : "";
    const upperVal = String(val).toUpperCase();
    const isDisabled = isFieldDisabled(name);
    const mergedOptions = isSelect && upperVal && !options.map(o => String(o).toUpperCase()).includes(upperVal)
      ? [upperVal, ...options]
      : options;
    return (
      <Box sx={{ mb: 0.8 }}>
        <Typography sx={getDarkLabel()}>{label}</Typography>
        <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
          {isSelect ? (
            <Select
              fullWidth
              size="small"
              name={name}
              value={upperVal}
              disabled={isDisabled}
              onChange={handleInputChange}
              sx={{ flex: 1, minWidth: 0, ...darkField }}
              MenuProps={darkMenuProps}
            >
              <MenuItem value=""><em>-- Select --</em></MenuItem>
              {mergedOptions.map((o, i) => <MenuItem key={i} value={String(o).toUpperCase()}>{String(o).toUpperCase()}</MenuItem>)}
            </Select>
          ) : (
            <TextField
              fullWidth
              size="small"
              name={name}
              value={val}
              disabled={isDisabled}
              InputProps={{ readOnly: isDisabled }}
              onChange={handleInputChange}
              type={type}
              sx={{ flex: 1, minWidth: 0, ...darkField }}
              autoComplete="off"
            />
          )}
          {extraBtn && (
            <Button
              size="small"
              disabled={isDisabled}
              sx={{ ...glassBtn('#00be0d', '32px'), fontSize: '9px', minWidth: '40px', px: 1, flexShrink: 0 }}
              onClick={extraBtn.onClick}
            >
              {extraBtn.label}
            </Button>
          )}
        </Box>
      </Box>
    );
  };

  const openNewCreditCompany = () => { setNewCompanyName(''); setEditingCompany(null); setIsCreditMasterOpen(true); };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: isMobile ? 0 : { xs: 0.5, sm: 1 }, px: isMobile ? 0 : { xs: 0.5, sm: 2 }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>
      <Backdrop
        sx={{
          color: '#fff',
          zIndex: 99999,
          bgcolor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh'
        }}
        open={loading}
      >
        <CircularProgress size={60} sx={{ color: '#2C8D8D' }} />
        <Typography sx={{ color: '#ffffff', fontSize: '18px', fontWeight: '500', letterSpacing: '0.5px' }}>Loading update data...</Typography>
      </Backdrop>

      {isMobile ? (
        <MobileCheckinUpdate
          formData={formData}
          setFormData={setFormData}
          handleInputChange={handleInputChange}
          handleDateChange={handleDateChange}
          isFieldDisabled={isFieldDisabled}
          isUserRole={isUserRole}
          lists={{
            states: stateList, districts: getFilteredDistricts(formData.state), visitingPurposes, companies,
            roomTypes, bookingTypes, foodPlans, citizenships: citizenshipList, countries: countryList,
            creditCompanies: creditCompanies.map(c => c.company_name).filter(Boolean),
          }}
          TIME_OPTIONS={TIME_OPTIONS}
          shownCheckInTime={shownCheckInTime}
          timeLabel={timeLabel}
          onCheckInTimeChange={(e) => { setCheckInTimeTouched(true); handleInputChange(e); }}
          isShortStay={isShortStayType(formData)}
          onShortStayDateClick={() => setShowShortStayPopup(true)}
          guestImages={guestImages}
          imageInputRefs={imageInputRefs}
          uploadingImg={uploadingImg}
          handleImageUpload={handleImageUpload}
          onImageOpen={setLightboxImage}
          onNewCreditCompany={openNewCreditCompany}
          isInvoiceGenAllowed={isInvoiceGenAllowed}
          missingAfterCompanyChange={missingAfterCompanyChange}
          handleUpdate={handleUpdate}
          onClose={() => onClose ? onClose() : navigate(-1)}
        />
      ) : (
      <Grid container spacing={1.5} sx={{ width: '100%', maxWidth: '1600px' }}>
        <Grid item xs={12}>
          <Box sx={{ bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden' }}>
            <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Check-In Update Page</Typography>
              {onClose && <Box onClick={onClose} sx={{ cursor: 'pointer', color: '#ffffff', fontSize: '18px', lineHeight: 1, '&:hover': { color: '#ff5555' } }}>✕</Box>}
            </Box>

            <Box sx={{ px: 1.5, py: 1.5 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 237px)', gap: 1.5 }}>
                {/* COLUMN 1 */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ border: PANEL_BORDER, p: '10px', borderRadius: '0px', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                    {renderField('room_number', 'Room No')}
                    {renderField('booking_guest_name', 'Booking Guest Name')}
                    {renderField('booking_phone_no', 'Booking Guest Phone No')}
                    {renderField('check_in_guest_name', 'Check In Guest Name')}
                    {renderField('guest_phone_no', 'Check In Guest Ph No', 'text', [], false, { label: 'History', onClick: () => { } })}
                    {renderField('id_proof_no', 'ID Proof No')}
                    {renderField('id_proof_type', 'ID Proof Type', 'text', ['AADHAR', 'VOTER ID', 'PASSPORT', 'DL'], true)}
                    {renderField('state', 'State', 'text', stateList, true)}
                    {renderField('district_name', 'City', 'text', getFilteredDistricts(formData.state), true)}
                    {renderField('address', 'Address')}
                    {renderField('visiting_purpose', 'Visiting Purpose', 'text', visitingPurposes, true)}
                  </Box>
                </Box>

                {/* COLUMN 2 */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ border: PANEL_BORDER, p: '10px', borderRadius: '0px', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                    {renderField('company_name', 'Company Name', 'text', companies, true)}
                    {renderField('booking_id', 'Booking ID')}
                    {renderField('room_type', 'Booking Type', 'text', roomTypes, true)}
                    {renderField('booking_type', 'Room Type', 'text', bookingTypes, true)}

                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('ep_cp_plan', 'Food Plan', 'text', foodPlans, true)}</Box>
                      <Box sx={{ width: '90px', flexShrink: 0, mb: 0.8 }}>
                        <Typography sx={getDarkLabel()}>Shifted to Today</Typography>
                        <Select
                          fullWidth
                          size="small"
                          disabled={isUserRole}
                          value={formData.breakfast_shifted_to_today ? "YES" : "NO"}
                          onChange={(e) => setFormData(p => ({ ...p, breakfast_shifted_to_today: e.target.value === "YES" }))}
                          sx={darkField}
                          MenuProps={darkMenuProps}
                        >
                          <MenuItem value="NO">NO</MenuItem>
                          <MenuItem value="YES">YES</MenuItem>
                        </Select>
                      </Box>
                    </Box>

                    {renderField('citizenship', 'Citizen Ship', 'text', citizenshipList, true)}
                    {renderField('country_name', 'Country Name', 'text', countryList, true)}

                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Box sx={{ flex: 1, minWidth: 0, '& .react-datepicker-wrapper': { display: 'block', width: '100%' } }}>
                        <Typography sx={getDarkLabel()}>Check In Date</Typography>
                        <DatePicker
                          disabled={isUserRole}
                          selected={formData.check_in_date ? new Date(formData.check_in_date) : null}
                          onChange={(d) => handleDateChange('check_in_date', d)}
                          customInput={<Box sx={{ ...darkField, width: '100%', height: '32px', boxSizing: 'border-box', px: 1, display: 'flex', alignItems: 'center', fontSize: '12px', color: '#ffffff', ...(isUserRole ? { pointerEvents: 'none', opacity: 0.7 } : {}) }}>{formData.check_in_date ? dayjs(formData.check_in_date).format("DD-MM-YYYY") : ""}</Box>}
                        />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={getDarkLabel()}>Time</Typography>
                        <Select fullWidth size="small" disabled={isUserRole} name="check_in_time" value={shownCheckInTime} onChange={(e) => { setCheckInTimeTouched(true); handleInputChange(e); }} sx={darkField} MenuProps={darkMenuProps}>
                          {!TIME_OPTIONS.some(o => o.value === shownCheckInTime) && (
                            <MenuItem value={shownCheckInTime}>{timeLabel(shownCheckInTime)}</MenuItem>
                          )}
                          {TIME_OPTIONS.map((o, i) => <MenuItem key={i} value={o.value}>{o.label}</MenuItem>)}
                        </Select>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mt: 0.8 }}>
                      <Box sx={{ flex: 1, minWidth: 0, '& .react-datepicker-wrapper': { display: 'block', width: '100%' } }}>
                        <Typography sx={getDarkLabel()}>Check Out Date</Typography>
                        {/* Day use / hourly bookings: no calendar, clicking shows a popup; Multiple Day bookings get the full calendar */}
                        {isShortStayType(formData) ? (
                          <Box
                            onClick={() => { if (!isFieldDisabled('check_out_date')) setShowShortStayPopup(true); }}
                            sx={{ ...darkField, width: '100%', height: '32px', boxSizing: 'border-box', px: 1, display: 'flex', alignItems: 'center', fontSize: '12px', color: '#ffffff', cursor: 'pointer', ...(isFieldDisabled('check_out_date') ? { pointerEvents: 'none', opacity: 0.7 } : {}) }}
                          >
                            {formData.check_out_date ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""}
                          </Box>
                        ) : (
                          <DatePicker
                            disabled={isFieldDisabled('check_out_date')}
                            selected={formData.check_out_date ? new Date(formData.check_out_date) : null}
                            onChange={(d) => handleDateChange('check_out_date', d)}
                            minDate={
                              (isUserRole && (formData.original_check_out_date || formData.check_out_date))
                                ? dayjs(formData.original_check_out_date || formData.check_out_date).toDate()
                                : (formData.check_in_date ? dayjs(formData.check_in_date).toDate() : dayjs().toDate())
                            }
                            dateFormat="dd-MM-yyyy"
                            customInput={<Box sx={{ ...darkField, width: '100%', height: '32px', boxSizing: 'border-box', px: 1, display: 'flex', alignItems: 'center', fontSize: '12px', color: '#ffffff', ...(isFieldDisabled('check_out_date') ? { pointerEvents: 'none', opacity: 0.7 } : {}) }}>{formData.check_out_date ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""}</Box>}
                          />
                        )}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={getDarkLabel()}>Time</Typography>
                        <Select fullWidth size="small" disabled={isFieldDisabled('check_out_time')} name="check_out_time" value={formData.check_out_time || "11:00:00"} onChange={handleInputChange} sx={darkField} MenuProps={darkMenuProps}>
                          {TIME_OPTIONS.map((o, i) => <MenuItem key={i} value={o.value}>{o.label}</MenuItem>)}
                        </Select>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mt: 0.8, alignItems: 'flex-end' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('no_of_nights', 'No of Nights')}</Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('no_of_guests', 'No of Adults')}</Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>{renderField('child', 'Childs')}</Box>
                    </Box>
                  </Box>
                </Box>

                {/* COLUMN 3 */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ border: PANEL_BORDER, p: '10px', borderRadius: '0px', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                    {renderField('cust_gst_company', 'Guest GST Company Name')}
                    {renderField('customer_gst_no', 'Guest GST Company No')}
                    {renderField('credit_company', 'Credit Company', 'text',
                      // a company deleted from the master still shows on the stays saved with it
                      (() => {
                        const names = creditCompanies.map(c => c.company_name);
                        const cur = (formData.credit_company || '').trim();
                        return cur && !names.some(n => (n || '').toUpperCase() === cur.toUpperCase()) ? [cur, ...names] : names;
                      })(),
                      true, { label: 'New Add', onClick: openNewCreditCompany })}
                    {renderField('reference', 'Reference Name')}
                    {renderField('remark', 'Remark')}
                    {/* Guest ID Proof 1 (showing images index 0 & 1) */}
                    <Box sx={{ mt: 0.8 }}>
                      <Typography sx={getDarkLabel()}>Guest ID Proof 1</Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                        {[0, 1].map(idx => {
                          const imgs = Array.isArray(guestImages) ? guestImages : [];
                          const imgPath = imgs[idx];
                          const imgUrl = imgPath ? getImageUrl(imgPath) : null;
                          return (
                            <Box key={idx} sx={{ minWidth: 0 }}>
                              <Box sx={{ mb: 0.2 }}>
                                <Typography sx={{ fontSize: '9px', color: '#8faac8' }}>{idx === 0 ? 'Front/Page 1' : 'Back/Page 2'}</Typography>
                              </Box>
                              <input
                                type="file"
                                accept="image/*"
                                ref={imageInputRefs[idx]}
                                style={{ display: 'none' }}
                                onChange={(e) => e.target.files[0] && handleImageUpload(idx, e.target.files[0])}
                              />
                              <Box
                                onClick={() => imgUrl ? setLightboxImage(imgUrl) : (!isUserRole && imageInputRefs[idx].current?.click())}
                                sx={{
                                  height: '56px', border: FIELD_BORDER, boxSizing: 'border-box',
                                  bgcolor: imgUrl ? 'transparent' : 'rgba(255,255,255,0.02)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  textAlign: 'center', cursor: 'pointer',
                                  overflow: 'hidden', position: 'relative'
                                }}
                              >
                                {imgUrl ? (
                                  <img src={imgUrl} alt={`Guest ID ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.1 }}>
                                    <Typography sx={{ color: '#ff9800', fontSize: '13px', lineHeight: 1 }}>📷</Typography>
                                    <Typography sx={{ color: '#8faac8', fontSize: '7.5px', lineHeight: 1 }}>{uploadingImg[idx] ? 'Uploading...' : 'No image'}</Typography>
                                  </Box>
                                )}
                              </Box>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>

                    {/* Guest ID Proof 2 (showing images index 2 & 3) */}
                    <Box sx={{ mt: 0.8 }}>
                      <Typography sx={getDarkLabel()}>Guest ID Proof 2</Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                        {[2, 3].map(idx => {
                          const imgs = Array.isArray(guestImages) ? guestImages : [];
                          const imgPath = imgs[idx];
                          const imgUrl = imgPath ? getImageUrl(imgPath) : null;
                          return (
                            <Box key={idx} sx={{ minWidth: 0 }}>
                              <Box sx={{ mb: 0.2 }}>
                                <Typography sx={{ fontSize: '9px', color: '#8faac8' }}>{idx === 2 ? 'Front/Page 1' : 'Back/Page 2'}</Typography>
                              </Box>
                              <input
                                type="file"
                                accept="image/*"
                                ref={imageInputRefs[idx]}
                                style={{ display: 'none' }}
                                onChange={(e) => e.target.files[0] && handleImageUpload(idx, e.target.files[0])}
                              />
                              <Box
                                onClick={() => imgUrl ? setLightboxImage(imgUrl) : (!isUserRole && imageInputRefs[idx].current?.click())}
                                sx={{
                                  height: '56px', border: FIELD_BORDER, boxSizing: 'border-box',
                                  bgcolor: imgUrl ? 'transparent' : 'rgba(255,255,255,0.02)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  textAlign: 'center', cursor: 'pointer',
                                  overflow: 'hidden', position: 'relative'
                                }}
                              >
                                {imgUrl ? (
                                  <img src={imgUrl} alt={`Guest ID ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.1 }}>
                                    <Typography sx={{ color: '#ff9800', fontSize: '13px', lineHeight: 1 }}>📷</Typography>
                                    <Typography sx={{ color: '#8faac8', fontSize: '7.5px', lineHeight: 1 }}>{uploadingImg[idx] ? 'Uploading...' : 'No image'}</Typography>
                                  </Box>
                                )}
                              </Box>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>

                    {/* Guest ID Proof 3 (showing images index 4 & 5) */}
                    <Box sx={{ mt: 0.8 }}>
                      <Typography sx={getDarkLabel()}>Guest ID Proof 3</Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                        {[4, 5].map(idx => {
                          const imgs = Array.isArray(guestImages) ? guestImages : [];
                          const imgPath = imgs[idx];
                          const imgUrl = imgPath ? getImageUrl(imgPath) : null;
                          return (
                            <Box key={idx} sx={{ minWidth: 0 }}>
                              <Box sx={{ mb: 0.2 }}>
                                <Typography sx={{ fontSize: '9px', color: '#8faac8' }}>{idx === 4 ? 'Front/Page 1' : 'Back/Page 2'}</Typography>
                              </Box>
                              <input
                                type="file"
                                accept="image/*"
                                ref={imageInputRefs[idx]}
                                style={{ display: 'none' }}
                                onChange={(e) => e.target.files[0] && handleImageUpload(idx, e.target.files[0])}
                              />
                              <Box
                                onClick={() => imgUrl ? setLightboxImage(imgUrl) : (!isUserRole && imageInputRefs[idx].current?.click())}
                                sx={{
                                  height: '56px', border: FIELD_BORDER, boxSizing: 'border-box',
                                  bgcolor: imgUrl ? 'transparent' : 'rgba(255,255,255,0.02)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  textAlign: 'center', cursor: 'pointer',
                                  overflow: 'hidden', position: 'relative'
                                }}
                              >
                                {imgUrl ? (
                                  <img src={imgUrl} alt={`Guest ID ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.1 }}>
                                    <Typography sx={{ color: '#ff9800', fontSize: '13px', lineHeight: 1 }}>📷</Typography>
                                    <Typography sx={{ color: '#8faac8', fontSize: '7.5px', lineHeight: 1 }}>{uploadingImg[idx] ? 'Uploading...' : 'No image'}</Typography>
                                  </Box>
                                )}
                              </Box>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>
                  </Box>
                </Box>

                {/* COLUMN 4 */}
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ border: PANEL_BORDER, p: '10px', borderRadius: '0px', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                    {renderField('room_charges', 'Room Charge')}
                    {renderField('no_of_nights', 'Net Nights')}
                    {renderField('total_charges', 'Total Room Charges')}
                    {renderField('total_tax', 'Tax')}
                    {renderField('total_gross', 'Gross Amount')}
                    {renderField('advance_amt', 'Advance', 'text', [], false, { label: 'Pay History', onClick: () => { } })}
                    {renderField('balance_amt', 'Balance Amount')}

                    <Box sx={{ mt: 2 }}>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Button
                            fullWidth
                            onClick={() => onClose ? onClose() : navigate(-1)}
                            sx={{ ...glassBtn('#ff0000', '34px'), width: '100%' }}
                          >
                            Close
                          </Button>
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Button
                            fullWidth
                            onClick={handleUpdate}
                            disabled={missingAfterCompanyChange.length > 0 || gstHalfFilled} // GST: Company Name and GST No both, or neither
                            title={missingAfterCompanyChange.length > 0 ? `Company changed: enter ${missingAfterCompanyChange.join(", ")}` : (gstHalfFilled ? "Enter both Guest GST Company Name and GST Company No" : "")}
                            sx={{ ...glassBtn('#00be0d', '34px'), width: '100%', '&.Mui-disabled': { opacity: 0.45, color: '#ffffff' } }}
                          >
                            Update
                          </Button>
                        </Box>
                      </Box>
                    </Box>

                    {isInvoiceGenAllowed && (
                      <>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mt: 1 }}>
                          <Checkbox
                            size="small"
                            disabled={isUserRole}
                            checked={formData.print_bill_checkbox}
                            onChange={(e) => setFormData(p => ({ ...p, print_bill_checkbox: e.target.checked }))}
                            sx={{ color: '#FF9800', '&.Mui-checked': { color: '#FF9800' }, '&.Mui-disabled': { color: '#FF9800', opacity: 0.5 }, p: 0 }}
                          />
                          <Typography sx={{ fontSize: '11px', color: '#FF9800', fontWeight: 'bold' }}>Print Bill</Typography>
                        </Box>

                        {/* Print Bill ticked: the stay's invoice no (already given) or the next one it will get */}
                        {formData.print_bill_checkbox && (formData.invoice_no || formData.next_invoice_no) && (
                          <Typography sx={{ fontSize: '12px', color: '#8bc34a', fontWeight: 'bold', textAlign: 'center', mt: 0.5 }}>
                            {formData.invoice_no ? `Invoice No: ${formData.invoice_no}` : `Next Invoice No: ${formData.next_invoice_no}`}
                          </Typography>
                        )}
                      </>
                    )}
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </Grid>
      </Grid>
      )}

      {/* CREDIT MASTER MODAL */}
      {isCreditMasterOpen && (
        <Box sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', bgcolor: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
          <Box sx={{ width: '450px', bgcolor: '#0e1729', borderRadius: '4px', border: '2px solid #3a4a6b', overflow: 'hidden' }}>
            <Box sx={{ p: 2, bgcolor: '#1a2a4a', display: 'flex', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '14px' }}>CREDIT COMPANY MASTER</Typography>
              <Typography onClick={() => setIsCreditMasterOpen(false)} sx={{ color: '#8899bb', cursor: 'pointer' }}>✕</Typography>
            </Box>
            <Box sx={{ p: 2 }}>
              {/* Add a new one, or edit the one picked from the list below */}
              <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                <TextField fullWidth size="small" value={newCompanyName} placeholder={editingCompany ? "Edit company name" : "New company name"}
                  onChange={(e) => setNewCompanyName(e.target.value.toUpperCase())}
                  onKeyDown={(e) => { if (e.key === 'Enter') (editingCompany ? handleUpdateCreditCompany() : handleAddCreditCompany()); }}
                  sx={darkField} />
                {editingCompany ? (
                  <>
                    <Button onClick={handleUpdateCreditCompany} sx={popRowBtn('#00be0d', { bgcolor: '#1976d2', color: '#fff', '&:hover': { bgcolor: '#1565c0' } })}>Save</Button>
                    <Button onClick={() => { setEditingCompany(null); setNewCompanyName(''); }} sx={popRowBtn('#6b7f8c', { color: '#8899bb', minWidth: 0 })}>Cancel</Button>
                  </>
                ) : (
                  <Button onClick={handleAddCreditCompany} sx={popRowBtn('#00be0d', { bgcolor: '#28a745', color: '#fff', '&:hover': { bgcolor: '#1e7e34' } })}>Add</Button>
                )}
              </Box>

              {/* All created credit companies: Edit / Delete */}
              <Box sx={{ border: '1px solid #3a4a6b', borderRadius: '4px', maxHeight: '300px', overflowY: 'auto', mb: 2 }}>
                {creditCompanies.length === 0 ? (
                  <Typography sx={{ color: '#8899bb', fontSize: '12px', p: 1.5, textAlign: 'center' }}>No credit companies yet</Typography>
                ) : [...creditCompanies]
                  .sort((a, b) => String(a.company_name || '').localeCompare(String(b.company_name || '')))
                  .map((c, i) => (
                    <Box key={c.id} sx={{
                      display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6,
                      borderBottom: '1px solid #1c2b4d',
                      bgcolor: editingCompany?.id === c.id ? 'rgba(25,118,210,0.25)' : (i % 2 ? 'rgba(255,255,255,0.02)' : 'transparent'),
                    }}>
                      <Typography sx={{ color: '#fff', fontSize: '13px', fontWeight: 500, flex: 1 }}>{c.company_name}</Typography>
                      <Button size="small" onClick={() => { setEditingCompany(c); setNewCompanyName(c.company_name || ''); }}
                        sx={popRowBtn('#0eceff', { minWidth: 0, px: 1, py: 0, height: 24, fontSize: '11px', fontWeight: 'bold', color: '#fff', bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } })}>
                        Edit
                      </Button>
                      <Button size="small" onClick={() => handleDeleteCreditCompany(c.id, c.company_name)}
                        sx={popRowBtn('#ff0000', { minWidth: 0, px: 1, py: 0, height: 24, fontSize: '11px', fontWeight: 'bold', color: '#fff', bgcolor: '#d32f2f', '&:hover': { bgcolor: '#b71c1c' } })}>
                        Delete
                      </Button>
                    </Box>
                  ))}
              </Box>
              <Button onClick={() => setIsCreditMasterOpen(false)} sx={popBtn('#ff0000', { bgcolor: '#d32f2f', color: '#fff' })}>Close</Button>
            </Box>
          </Box>
        </Box>
      )}

      {/* DAY USE / HOURLY CHECK-OUT DATE POPUP */}
      {showShortStayPopup && (
        <Box onClick={() => setShowShortStayPopup(false)} sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', bgcolor: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
          <Box onClick={(e) => e.stopPropagation()} sx={{ width: '420px', maxWidth: '100%', bgcolor: '#0e1729', borderRadius: '4px', border: '2px solid #3a4a6b', overflow: 'hidden' }}>
            <Box sx={{ p: 2, bgcolor: '#1a2a4a', display: 'flex', justifyContent: 'space-between' }}>
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '14px' }}>CHECK-OUT DATE</Typography>
              <Typography onClick={() => setShowShortStayPopup(false)} sx={{ color: '#8899bb', cursor: 'pointer' }}>✕</Typography>
            </Box>
            <Box sx={{ p: 2 }}>
              <Typography sx={{ color: '#fff', fontSize: '13px', mb: 2 }}>
                This is a {String(formData.room_type || formData.booking_type || 'day use / hourly').toUpperCase()} booking. The check-out date must be the same as the check-in date
                {formData.check_in_date ? ` (${dayjs(formData.check_in_date).format("DD-MM-YYYY")})` : ''}.
                To change the check-out date, change the Booking Type to MULTIPLE DAY first.
              </Typography>
              <Button onClick={() => setShowShortStayPopup(false)} sx={popBtn('#00be0d', { bgcolor: '#2a8a87', color: '#fff', '&:hover': { bgcolor: '#23736f' } })}>OK</Button>
            </Box>
          </Box>
        </Box>
      )}

      {/* LIGHTBOX MODAL for image preview */}
      {lightboxImage && (
        <Box
          onClick={() => setLightboxImage(null)}
          sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', bgcolor: 'rgba(0,0,0,0.92)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}
        >
          <Box sx={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
            <img src={lightboxImage} alt="Guest ID" style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: '4px', border: '2px solid #4D5E69' }} />
            <Box onClick={() => setLightboxImage(null)} sx={{ position: 'absolute', top: -16, right: -16, bgcolor: '#d32f2f', color: '#fff', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>✕</Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}
