import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow
} from "@mui/material";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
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
  '& .MuiOutlinedInput-root': { color: '#ffffff !important', height: '30px', fontSize: '12px', borderRadius: '0px' },
  '& .MuiInputBase-input': { padding: '2px 8px', color: '#ffffff !important', WebkitTextFillColor: '#ffffff !important', fontSize: '12px', fontWeight: 400 },
  '& .MuiInputBase-input.Mui-disabled': { color: '#8faac8 !important', WebkitTextFillColor: '#8faac8 !important', fontSize: '12px', cursor: 'not-allowed !important', userSelect: 'none !important', pointerEvents: 'none !important' },
  '& .MuiOutlinedInput-root.Mui-disabled': { cursor: 'not-allowed !important', pointerEvents: 'none !important' },
  '& .MuiSelect-select': { padding: '2px 8px !important', fontSize: '12px !important', fontWeight: 400, display: 'flex', alignItems: 'center', color: '#ffffff !important' },
  '& .MuiSvgIcon-root': { color: FIELD_ICON },
  '& input[type="date"]::-webkit-calendar-picker-indicator': {
    filter: 'brightness(0) invert(1)',
    cursor: 'pointer',
  },
};

const formatUserName = (name) => {
  if (!name) return "";
  const lower = name.toLowerCase().trim();
  if (lower === "ramesh admin") {
    return "ramesh Admin";
  }
  return name.replace(/ramesh/gi, "ramesh");
};

const labelStyle = { color: LABEL_COLOR, fontSize: '11px', height: '20px', lineHeight: '20px', mb: 0, whiteSpace: 'nowrap', display: 'block' };

const getInitialForm = () => ({
  reservation_id: "",
  check_in_id: "",
  room_number: "",
  guest_name: "",
  phone_number: "",
  company_name: "",
  room_type: "",
  booking_type: "",
  check_in_date: "",
  check_out_date: "",
  total_nights: 0,
  persons: "",

  service_id: "",
  service_name: "",
  price_per_day: 0,
  no_of_days: 1,
  total_charges: 0,
  present_paid: 0,
  remaining_balance: 0,
  transaction_date: dayjs().format("YYYY-MM-DD"),
  transaction_time: dayjs().format("HH:mm:ss"),
  payment_mode: "",
  user_name: "Srinu Admin"
});

export default function AdditionalServices() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [fetchingGuest, setFetchingGuest] = useState(false);
  const [services, setServices] = useState([]);
  const [history, setHistory] = useState([]);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(getInitialForm);
  const [paymentModes, setPaymentModes] = useState([]);
  // Per Day Price: Super Admin only. Present Paid: anyone on a new charge; on a saved charge opened again
  // (e.g. a PENDING one) the amount on it is fixed for other users — they only select the pay mode and SAVE
  const isSuperAdmin = (localStorage.getItem("role") || "").toLowerCase() === "superadmin";
  // amount already paid on the charge opened for update (0 for a new or a PENDING one)
  const [savedPaid, setSavedPaid] = useState(0);
  // PENDING charge saved with a "To Pay" amount: paying it now cannot be less than that
  const [savedToPay, setSavedToPay] = useState(0);
  // Present Paid can be typed by every user: new charge, PENDING one (pay part, ex: 200 of 800 -> 600 remaining)
  // and a part-paid one (raise only, never lower - checked on save)
  const canEditPaid = true;

  useEffect(() => {
    fetchServices();

    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        const rawName = u.username || u.name || localStorage.getItem("user_name") || "Srinu Admin";
        setFormData(prev => ({ ...prev, user_name: formatUserName(rawName).toUpperCase() }));
      } catch (e) { }
    } else {
      const storedName = localStorage.getItem("user_name");
      if (storedName) {
        setFormData(prev => ({ ...prev, user_name: formatUserName(storedName).toUpperCase() }));
      }
    }

    if (location.state?.roomData) {
      const rd = location.state.roomData;
      setFormData(prev => ({
        ...prev,
        reservation_id: rd.reservation_id || rd.id || "",
        check_in_id: rd.check_in_id || rd.id || "",
        room_number: rd.room_number || prev.room_number,
        guest_name: rd.check_in_guest_name || rd.guest_name || "",
        phone_number: rd.guest_phone_no || rd.phone_number || rd.phone_no || rd.mobile_no || "",
        company_name: rd.company_name || "WALKIN",
        room_type: rd.room_type || "",
        booking_type: rd.booking_type || "Multiple Day",
        check_in_date: rd.check_in_date || "",
        check_out_date: rd.check_out_date || "",
        persons: rd.no_of_adults ? `${rd.no_of_adults} Adults` + (rd.no_of_children ? ` ${rd.no_of_children} Children` : '') : ""
      }));
      const bookingDate = rd.check_in_date || rd.date || dayjs().format("YYYY-MM-DD");
      handleRoomSearch(rd.room_number || rd.room_no, bookingDate, true);
    } else if (location.state?.room_number) {
      handleRoomSearch(location.state.room_number);
    }
  }, [location.state]);

  useEffect(() => {
    fetchPaymentModes(formData.company_name);
  }, [formData.company_name]);

  const fetchPaymentModes = async (companyName) => {
    try {
      const url = companyName ? `api/payment-modes?company_name=${companyName}` : "api/payment-modes";
      const res = await api.get(url);
      setPaymentModes(res?.data?.data || res?.data || []);
    } catch (e) { console.error(e); }
  };

  const fetchServices = async () => {
    try {
      const res = await api.get("api/additional-services");
      setServices(res?.data?.data || res?.data || []);
    } catch (e) { console.error(e); }
  };

  const fetchHistory = async (cid, rid, roomNum) => {
    try {
      let url = `api/guest-additional-services`;
      if (roomNum) {
        url += `?room_number=${roomNum}`;
      }
      const res = await api.get(url);
      let list = res?.data?.data || res?.data || [];
      if (!Array.isArray(list)) list = [];

      const filtered = list.filter(item =>
        (roomNum && String(item.room_number) === String(roomNum)) ||
        (cid && String(item.check_in_id) === String(cid)) ||
        (rid && String(item.reservation_id) === String(rid))
      );
      setHistory(filtered);
    } catch (e) { }
  };

  const handleRoomSearch = async (num, searchDate = null, keepTodayDate = false) => {
    if (!num) return;
    const targetDate = searchDate || formData.transaction_date;
    const todayDate = dayjs().format("YYYY-MM-DD");
    setFetchingGuest(true);
    setFormData(prev => ({ ...prev, room_number: num, transaction_date: keepTodayDate ? todayDate : (prev.transaction_date || todayDate) }));
    try {
      const guestRes = await api.get(`api/room-masters/current-guest?room_number=${num}&date=${targetDate}`);
      const guestData = guestRes?.data?.data || guestRes?.data;

      let finData = null;
      try {
        const finRes = await api.get(`api/advances/get-advance-details?room_number=${num}&date=${targetDate}`, null, true);
        finData = finRes?.data?.data || finRes?.data;
      } catch (err) { }

      const combined = { ...(guestData || {}), ...(finData || {}) };

      if (combined.guest_name || combined.check_in_guest_name || combined.id || combined.reservation_id) {
        const nights = calculateNights(combined.check_in_date || combined.arrival_date, combined.check_out_date || combined.departure_date);

        let personsStr = "";
        if (combined.no_of_adults || combined.adults) {
          personsStr = `${combined.no_of_adults || combined.adults} Adults`;
        }
        if (combined.no_of_children || combined.children) {
          personsStr += ` ${combined.no_of_children || combined.children} Children`;
        }

        setFormData(prev => ({
          ...prev,
          reservation_id: combined.reservation_id || combined.id || combined.booking_id || combined.check_in_id || combined.reservation_details?.id || "",
          check_in_id: combined.check_in_id || combined.id || combined.booking_id || combined.reservation_id || "",
          guest_name: combined.check_in_guest_name || combined.guest_name || "",
          phone_number: combined.guest_phone_no || combined.phone_number || combined.phone_no || combined.mobile_no || "",
          company_name: combined.company_name || combined.corporate_name || "WALKIN",
          room_type: combined.room_type || combined.room_type_name || "",
          booking_type: combined.booking_type || "Multiple Day",
          check_in_date: combined.check_in_date || combined.arrival_date || "",
          check_out_date: combined.check_out_date || combined.departure_date || "",
          total_nights: nights,
          persons: personsStr,
        }));
        fetchHistory(combined.check_in_id || combined.id, combined.reservation_id || combined.id, num);
      } else {
        toast.info("No active guest in Room " + num);
        setFormData({ ...getInitialForm(), room_number: num });
        setHistory([]);
      }
    } catch (e) {
      toast.error("Failed to find occupant");
    } finally {
      setFetchingGuest(false);
    }
  };

  const calculateNights = (start, end) => {
    if (!start || !end) return 0;
    const diff = dayjs(end).diff(dayjs(start), 'day');
    return diff > 0 ? diff : 1;
  };

  const handleServiceChange = (serviceId) => {
    const service = services.find(s => String(s.id) === String(serviceId));
    if (service) {
      const perDay = parseFloat(service.amount || 0);
      const calcMethod = (service.calculation_type || service.type || "").toUpperCase();
      const finalDays = (calcMethod === "NONE" || calcMethod === "ONE TIME") ? 1 : (formData.total_nights || 1);

      const listTotal = perDay * finalDays;
      // non super admin: always the full amount
      const paid = isSuperAdmin ? parseFloat(formData.present_paid || 0) : listTotal;
      const total = Math.max(listTotal, paid); // paid more than the price: the charge becomes the paid amount
      setFormData(prev => ({
        ...prev,
        service_id: serviceId,
        service_name: service.service_name,
        price_per_day: perDay,
        no_of_days: finalDays,
        total_charges: total,
        present_paid: paid,
        remaining_balance: total - paid
      }));
    }
  };

  const handleCalculation = (name, value) => {
    const perDay = parseFloat(name === 'price_per_day' ? value : formData.price_per_day || 0);
    const days = parseInt(name === 'no_of_days' ? (value || 0) : formData.no_of_days || 0);
    // Present Paid is never changed by typing the price
    const paid = canEditPaid
      ? parseFloat(name === 'present_paid' ? (value || 0) : formData.present_paid || 0)
      : parseFloat(formData.present_paid || 0); // fixed amount of a saved charge
    // Paid more than the price: Total Charges becomes the paid amount (balance 0, never minus)
    const total = Math.max((perDay || 0) * days, paid);
    const balance = total - paid;
    setFormData(prev => ({ ...prev, [name]: value, present_paid: name === 'present_paid' ? value : paid, total_charges: total, remaining_balance: balance }));
  };

  const handleEdit = (row) => {
    // A PENDING charge (nothing received yet) is paid now: today's date / time, and the Present Paid typed when
    // it was saved as pending comes back (other users always pay the full amount)
    const isPendingRow = parseFloat(row.present_paid || 0) <= 0;
    const tDate = !isPendingRow && row.transaction_date ? row.transaction_date.split(" ")[0] : dayjs().format("YYYY-MM-DD");
    const tTime = !isPendingRow && row.transaction_date ? row.transaction_date.split(" ")[1]?.substring(0, 8) : dayjs().format("HH:mm:ss");
    const total = parseFloat(row.total_charges || 0);
    const pendingAmt = parseFloat(row.pending_paid || 0);
    const paid = isPendingRow
      ? (isSuperAdmin ? pendingAmt : (pendingAmt > 0 ? pendingAmt : total)) // fixed for other users
      : parseFloat(row.present_paid || 0);

    const matchedServiceId = row.service_id || services.find(s => s.service_name === row.service_name)?.id || "";

    setEditId(row.id);
    setSavedPaid(parseFloat(row.present_paid || 0) || 0);
    setSavedToPay(parseFloat(row.present_paid || 0) > 0 ? 0 : (parseFloat(row.pending_paid || 0) || 0));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setFormData(prev => ({
      ...prev,
      service_id: matchedServiceId,
      service_name: row.service_name,
      price_per_day: row.price_per_day,
      no_of_days: row.no_of_days,
      total_charges: row.total_charges,
      present_paid: paid,
      remaining_balance: Math.round((total - paid) * 100) / 100,
      payment_mode: row.payment_mode || "",
      transaction_date: tDate,
      transaction_time: tTime
    }));
  };

  // asPending: save the charge unpaid (no pay mode) — the whole amount stays as the room's pending balance
  const handleSave = async (asPending = false) => {
    // UPDATE with no pay mode on a saved charge = change its amount only; it stays PENDING (pay it later by
    // opening it again, selecting the pay mode and UPDATE)
    if (editId && !asPending && !formData.payment_mode) {
      asPending = true;
    }
    if (!formData.check_in_id) {
      toast.error("Valid Check-In ID required. Search Room No."); return;
    }
    if (!formData.service_name) {
      toast.error("Please select a valid service."); return;
    }
    const total = parseFloat(formData.total_charges || 0);
    // A part-paid charge (ex: 300 of 800) can be opened and the rest added (300 -> 800), but the amount already
    // paid can never go down (that would be a refund) - Super Admin is not limited
    const typedPaid = parseFloat(formData.present_paid || 0) || 0;
    if (editId && !isSuperAdmin && savedPaid > 0 && (asPending || typedPaid + 0.009 < savedPaid)) {
      toast.error(`Present Paid cannot be less than the amount already paid (₹${savedPaid.toFixed(2)})`); return;
    }
    if (editId && !isSuperAdmin && savedToPay > 0 && typedPaid + 0.009 < savedToPay) {
      toast.error(`Present Paid cannot be less than the To Pay amount (₹${savedToPay.toFixed(2)})`); return;
    }
    if (!asPending && !formData.payment_mode && parseFloat(formData.present_paid) > 0) {
      toast.error("Select payment mode"); return;
    }
    const question = asPending
      ? (editId
        ? `Update ${formData.service_name} to ₹${total.toFixed(2)} and keep it PENDING (no pay mode selected)?`
        : `Save ${formData.service_name} (₹${total.toFixed(2)}) as PENDING? It will be collected later.`)
      : `Are you sure you want to ${editId ? 'update' : 'save'} this service charge?`;
    if (!await appConfirm(question)) return;

    setLoading(true);
    try {
      const payload = {
        ...formData,
        // pending_paid: the Present Paid typed now, shown again when the record is opened to be paid
        ...(asPending ? { present_paid: 0, pending_paid: parseFloat(formData.present_paid || 0), remaining_balance: total, payment_mode: "", payment_status: "PENDING" } : {}),
        source: "ADDITIONAL_SERVICES",
        transaction_date: `${formData.transaction_date} ${formData.transaction_time}`
      };
      if (editId) {
        await api.put(`api/guest-additional-services/${editId}`, payload, true);
        toast.success(asPending ? "Service Charge kept as Pending" : "Service Charge Updated");
      } else {
        await api.post("api/guest-additional-services", payload);
        toast.success(asPending ? "Service Charge saved as Pending" : "Service Charge Added");
      }
      setEditId(null); setSavedPaid(0); setSavedToPay(0);
      setTimeout(() => navigate("/room-master"), 1000);
    } catch (e) {
      toast.error(e.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (rowId, serviceName) => {
    if (!await appConfirm(`Are you sure you want to delete ${serviceName}?`)) return;

    setLoading(true);
    try {
      await api.delete(`api/guest-additional-services/${rowId}`);
      toast.success("Service Charge Deleted");

      fetchHistory(formData.check_in_id, formData.reservation_id, formData.room_number);

      if (editId === rowId) {
        setFormData(prev => ({
          ...prev,
          service_id: "",
          service_name: "",
          price_per_day: 0,
          no_of_days: 1,
          total_charges: 0,
          present_paid: 0,
          remaining_balance: 0,
          payment_mode: "",
          transaction_date: dayjs().format("YYYY-MM-DD"),
          transaction_time: dayjs().format("HH:mm:ss")
        }));
        setEditId(null); setSavedPaid(0); setSavedToPay(0);
      }
    } catch (e) {
      toast.error(e.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, justifyContent: 'center', alignItems: 'flex-start', gap: 1, py: 1, px: { xs: 1, sm: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', width: '100%', boxSizing: 'border-box' }}>

      {/* LEFT SECTION - FORM */}
      <Box sx={{ width: { xs: '100%', lg: '490px' }, maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Additional Services Page</Typography>
        </Box>

        <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 1, pb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 2.5 } }}>
            {/* Form Left Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={formData.room_number}
                  disabled={Boolean(formData.check_in_id || location.state?.roomData || location.state?.room_number)}
                  InputProps={{ readOnly: Boolean(formData.check_in_id || location.state?.roomData || location.state?.room_number) }}
                  onChange={(e) => setFormData(prev => ({ ...prev, room_number: e.target.value.toUpperCase() }))}
                  onBlur={() => handleRoomSearch(formData.room_number)}
                  sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], color: '#ffffff !important', fontWeight: '500' } }} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Guest Name</Typography>
                <TextField fullWidth size="small" value={formData.guest_name} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Guest Phone No</Typography>
                <TextField fullWidth size="small" value={formData.phone_number} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Company Name</Typography>
                <TextField fullWidth size="small" value={formData.company_name} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Type</Typography>
                <TextField fullWidth size="small" value={formData.room_type || ""} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Room Type</Typography>
                <TextField fullWidth size="small" value={formData.booking_type} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Persons</Typography>
                <TextField fullWidth size="small" value={formData.persons || ""} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Check In &amp; Check Out Date</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField fullWidth size="small" value={formData.check_in_date ? dayjs(formData.check_in_date).format("DD-MM-YYYY") : ""} disabled sx={{ ...darkField, flex: 1 }} />
                  <TextField fullWidth size="small" value={formData.check_out_date ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""} disabled sx={{ ...darkField, flex: 1 }} />
                </Box>
              </Box>
            </Box>

            {/* Form Right Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Box>
                <Typography sx={labelStyle}>Service Type</Typography>
                <Select
                  fullWidth size="small"
                  value={formData.service_id || ""}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  displayEmpty
                  // records like EARLY CHECK-IN CHARGES are not in the services master: show their saved name
                  renderValue={(v) => {
                    const s = services.find(x => String(x.id) === String(v));
                    if (s) return s.service_name;
                    if (formData.service_name) return formData.service_name;
                    return <em>Select Service</em>;
                  }}
                  sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#ffffff' } } }}
                >
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>Select Service</em></MenuItem>
                  {services
                    .filter(s => {
                      const bType = (formData.booking_type || "").toUpperCase();
                      const isAlreadyAc = bType.includes("AC") && !bType.includes("NON");
                      if (isAlreadyAc && (s.service_name || "").toUpperCase().includes("EXTRA AC")) return false;
                      return true;
                    })
                    .map(s => <MenuItem key={s.id} value={s.id} sx={{ fontSize: '13px' }}>{s.service_name}</MenuItem>)
                  }
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Per Day Price</Typography>
                <TextField fullWidth size="small" type="number" value={formData.price_per_day}
                  disabled={!isSuperAdmin || !formData.service_id} InputProps={{ readOnly: !isSuperAdmin }}
                  onChange={(e) => handleCalculation('price_per_day', e.target.value)} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>No of Nights</Typography>
                <TextField fullWidth size="small" type="number" value={formData.no_of_days} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Total Charges</Typography>
                <TextField fullWidth size="small" value={formData.total_charges} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Present Paid</Typography>
                <TextField fullWidth size="small" type="number" value={formData.present_paid}
                  disabled={!canEditPaid} InputProps={{ readOnly: !canEditPaid }}
                  onChange={(e) => handleCalculation('present_paid', e.target.value)} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Remaining Balance</Typography>
                <TextField fullWidth size="small" value={formData.remaining_balance} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Transaction Date &nbsp; Time</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 0.5, alignItems: 'center', width: '100%' }}>
                  <TextField fullWidth size="small" type="date" value={formData.transaction_date} onChange={(e) => setFormData(prev => ({ ...prev, transaction_date: e.target.value }))} sx={{ ...darkField, flex: 1, minWidth: 0, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], padding: '2px 4px' } }} />

                  {/* Custom Time Select (Matches CheckoutForm & RoomAdvance) */}
                  <Box sx={{ display: 'flex', gap: 0, alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 }}>
                    {/* Hour Select */}
                    <Select
                      size="small"
                      value={formData.transaction_time ? dayjs(`2024-01-01T${formData.transaction_time}`).format("hh") : "12"}
                      onChange={(e) => {
                        const h = e.target.value;
                        const m = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("mm");
                        const ampm = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("A");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, transaction_time: newTime }));
                      }}
                      IconComponent={() => null}
                      sx={{
                        ...darkField,
                        width: '32px',
                        '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' }
                      }}
                      MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
                    >
                      {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
                        <MenuItem key={h} value={h} sx={{ fontSize: '12px' }}>{h}</MenuItem>
                      ))}
                    </Select>
                    <Typography sx={{ color: '#ffffff', fontSize: '13px', px: 0.5 }}>:</Typography>
                    {/* Minute Select */}
                    <Select
                      size="small"
                      value={formData.transaction_time ? dayjs(`2024-01-01T${formData.transaction_time}`).format("mm") : "00"}
                      onChange={(e) => {
                        const m = e.target.value;
                        const h = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("hh");
                        const ampm = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("A");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, transaction_time: newTime }));
                      }}
                      IconComponent={() => null}
                      sx={{
                        ...darkField,
                        width: '32px',
                        '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' }
                      }}
                      MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
                    >
                      {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
                        <MenuItem key={m} value={m} sx={{ fontSize: '12px' }}>{m}</MenuItem>
                      ))}
                    </Select>
                    {/* AM/PM Select */}
                    <Select
                      size="small"
                      value={formData.transaction_time ? dayjs(`2024-01-01T${formData.transaction_time}`).format("A") : "AM"}
                      onChange={(e) => {
                        const ampm = e.target.value;
                        const h = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("hh");
                        const m = dayjs(`2024-01-01T${formData.transaction_time || "00:00:00"}`).format("mm");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, transaction_time: newTime }));
                      }}
                      IconComponent={() => null}
                      sx={{
                        ...darkField,
                        ml: 0.5,
                        width: '42px',
                        '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' }
                      }}
                      MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff' } } }}
                    >
                      <MenuItem value="AM" sx={{ fontSize: '12px' }}>AM</MenuItem>
                      <MenuItem value="PM" sx={{ fontSize: '12px' }}>PM</MenuItem>
                    </Select>
                  </Box>
                </Box>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Payment Mode</Typography>
                <Select fullWidth size="small" value={formData.payment_mode || ""} onChange={(e) => setFormData(prev => ({ ...prev, payment_mode: e.target.value }))} displayEmpty sx={darkField} MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#ffffff' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>Select Mode</em></MenuItem>
                  {paymentModes.map((m, idx) => {
                    const val = m.mode_name || m.name || m.option_name || (typeof m === 'string' ? m : "");
                    if (["CARD", "CHEQUE"].includes(String(val).trim().toUpperCase())) return null; // not used on this page
                    return (
                      <MenuItem key={idx} value={val?.toUpperCase()} sx={{ fontSize: '13px' }}>
                        {val || "Select Mode"}
                      </MenuItem>
                    );
                  })}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>User Name</Typography>
                <TextField fullWidth size="small" value={formData.user_name} disabled sx={darkField} />
              </Box>
            </Box>
          </Box>

          {/* Buttons Section */}
          <Box sx={{ mt: 3, mb: 1, display: 'flex', justifyContent: 'center', gap: 2 }}>
            <Button
              onClick={() => navigate("/room-master")}
              sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}
            >
              Close
            </Button>
            {editId && isSuperAdmin && (
              <Button
                onClick={() => handleDelete(editId, formData.service_name || "this service")}
                disabled={loading || fetchingGuest}
                sx={{ ...glassBtn('#ff5e06', '34px'), minWidth: '120px' }}
              >
                Delete
              </Button>
            )}
            {/* a saved record opened from the list: no Pending button, it is paid with Update */}
            {!editId && (
              <Button
                onClick={() => handleSave(true)}
                disabled={loading || fetchingGuest}
                sx={{ ...glassBtn('#ffc400', '34px'), minWidth: '120px', '&.Mui-disabled': { opacity: 0.45, color: '#ffffff' } }}
              >
                Pending
              </Button>
            )}
            <Button
              onClick={() => handleSave(false)}
              // Present Paid below the To Pay amount / the amount already paid: Save stays disabled
              disabled={loading || fetchingGuest || (editId && !isSuperAdmin && (
                (savedToPay > 0 && (parseFloat(formData.present_paid || 0) || 0) + 0.009 < savedToPay)
                || (savedPaid > 0 && (parseFloat(formData.present_paid || 0) || 0) + 0.009 < savedPaid)))}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px', '&.Mui-disabled': { opacity: 0.45, color: '#ffffff' } }}
            >
              {loading ? <CircularProgress size={20} color="inherit" /> : (editId ? "Update" : "Paid")}
            </Button>
          </Box>
        </Box>
      </Box>

      {/* RIGHT SECTION - PAYMENT DETAILS */}
      <Box sx={{ flexGrow: 1, width: { xs: '100%', lg: 'auto' }, minWidth: { xs: '100%', sm: '300px', lg: '400px' }, maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2, display: 'flex', justifyContent: 'space-between' }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Additional Services List</Typography>
        </Box>

        <Box sx={{ p: 0 }}>
          <TableContainer sx={{ minHeight: '300px', bgcolor: 'transparent', overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {["Service Type", "Per Day", "Total Charges", "Pay / Pending", "Pay Mode", "User Name", "Date / Time"].map((h) => (
                    <TableCell key={h} sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', textAlign: 'center', whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ color: '#8899bb', py: 4, fontSize: '12px', borderBottom: 'none' }}>
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((row, i) => {
                    const histCell = { color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1a2233', py: 1, textAlign: 'center', whiteSpace: 'nowrap' };
                    const paidAmt = parseFloat(row.present_paid || 0);
                    const pendingAmt = parseFloat(row.remaining_balance || 0);
                    const isSel = editId === row.id;
                    // User role: an Early Check-In charge opens in the form only while it is PENDING (nothing paid);
                    // once paid it cannot be opened / updated from here
                    const isEarlyRow = String(row.service_name || '').toUpperCase().replace(/[^A-Z]/g, '').includes('EARLYCHECKIN');
                    const rowLocked = isEarlyRow && paidAmt > 0 && (localStorage.getItem('role') || '').toLowerCase() === 'user';
                    return (
                      <TableRow
                        key={row.id || i}
                        onClick={() => { if (!rowLocked) handleEdit(row); }}
                        sx={{ cursor: rowLocked ? 'default' : 'pointer', '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' }, ...(isSel ? { bgcolor: 'rgba(44,141,141,0.25)' } : {}) }}
                      >
                        <TableCell sx={{ ...histCell, color: '#fff', fontWeight: 500 }}>{row.service_name}</TableCell>
                        <TableCell sx={histCell}>{parseFloat(row.price_per_day || 0).toFixed(2)}</TableCell>
                        <TableCell sx={{ ...histCell, color: '#fff' }}>{parseFloat(row.total_charges || 0).toFixed(2)}</TableCell>
                        {/* paid (green) / still pending (orange) */}
                        <TableCell sx={histCell}>
                          <span style={{ color: '#4caf50', fontWeight: 'bold' }}>{paidAmt.toFixed(2)}</span>
                          {" / "}
                          <span style={{ color: pendingAmt > 0.009 ? '#ff9800' : '#8faac8', fontWeight: 'bold' }}>{pendingAmt.toFixed(2)}</span>
                          {/* PENDING charge saved with a Present Paid typed: the amount to be collected later */}
                          {paidAmt <= 0 && parseFloat(row.pending_paid || 0) > 0 && (
                            <span style={{ color: '#ffc400', fontSize: '11px', marginLeft: 6 }}>(To Pay {parseFloat(row.pending_paid).toFixed(2)})</span>
                          )}
                        </TableCell>
                        <TableCell sx={histCell}>
                          {row.payment_mode
                            ? row.payment_mode
                            : (pendingAmt > 0.009 ? <span style={{ color: '#ff9800', fontWeight: 'bold' }}>PENDING</span> : "")}
                        </TableCell>
                        <TableCell sx={{ ...histCell, textTransform: 'uppercase' }}>
                          {formatUserName(row.tariff_by || row.user_name || "--")}
                        </TableCell>
                        <TableCell sx={histCell}>
                          {row.transaction_date ? dayjs(row.transaction_date).format("DD-MM-YYYY hh:mm A") : ""}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Box>

    </Box>
  );
}

