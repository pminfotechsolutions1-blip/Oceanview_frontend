import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem, CircularProgress,
  Grid, Table, TableBody, TableCell, TableContainer, TableHead, TableRow
} from "@mui/material";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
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
  booking_id: "",
  room_number: "",
  guest_name: "",
  phone_no: "",
  company_name: "WALKIN",
  booking_type: "Multiple Day",
  room_type: "",
  food_plan: "",
  total_gross_amt: 0,
  previous_advance_paid: 0,
  balance_amount: 0,
  present_paid: 0,
  remaining_amount: 0,
  date: dayjs().format("YYYY-MM-DD"),
  time: dayjs().format("HH:mm:ss"),
  advance_type: "ROOM ADVANCE",
  user_name: "Srinu Admin",
  pay_mode: "",
  bank: ""
});

export default function RoomAdvance() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [fetchingGuest, setFetchingGuest] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(getInitialForm);
  const [history, setHistory] = useState([]);
  const [paymentModes, setPaymentModes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  useEffect(() => {
    fetchPaymentModes(
      location.state?.roomData?.company_name || location.state?.company_name || formData.company_name,
      location.state?.roomData?.booking_type || location.state?.booking_type || formData.booking_type,
      location.state?.roomData?.room_type || location.state?.roomData?.category || location.state?.room_type || formData.room_type,
      location.state?.roomData?.food_plan || location.state?.roomData?.plan_type || location.state?.food_plan || formData.food_plan
    );
    fetchUsers();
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
      const gross = parseFloat(rd.total_gross_amt || rd.gross_amount || rd.total_amount || 0);
      const adv = parseFloat(rd.advance_amt || rd.advance || rd.previous_advance_paid || 0);
      setFormData(prev => ({
        ...prev,
        room_number: rd.room_number || prev.room_number,
        reservation_id: rd.reservation_id || rd.id || "",
        booking_id: rd.booking_id || "",
        guest_name: rd.check_in_guest_name || rd.guest_name || "",
        phone_no: rd.guest_phone_no || rd.phone_no || rd.mobile_no || "",
        company_name: rd.company_name || "WALKIN",
        booking_type: rd.booking_type || "Multiple Day",
        room_type: rd.room_type || rd.category || "",
        food_plan: rd.food_plan || rd.plan_type || "",
        total_gross_amt: gross,
        previous_advance_paid: adv,
        balance_amount: gross - adv || 0,
        remaining_amount: gross - adv || 0
      }));

      const bookingDate = rd.check_in_date || rd.date || dayjs().format("YYYY-MM-DD");
      if (rd.room_number) {
        handleRoomSearch(rd.room_number, bookingDate, true);
      } else if (rd.reservation_id || rd.id) {
        fetchHistory(rd.reservation_id || rd.id);
      }
    } else if (location.state?.room_number) {
      handleRoomSearch(location.state.room_number);
    }
  }, [location.state]);

  useEffect(() => {
    fetchPaymentModes(
      formData.company_name,
      formData.booking_type,
      formData.room_type,
      formData.food_plan
    );
  }, [formData.company_name, formData.booking_type, formData.room_type, formData.food_plan]);

  const fetchPaymentModes = async (companyName, bookingType, roomType, foodPlan) => {
    try {
      const params = new URLSearchParams();
      if (companyName) params.append("company_name", companyName);
      if (bookingType) params.append("booking_type", bookingType);
      if (roomType) params.append("room_type", roomType);
      if (foodPlan) params.append("food_plan", foodPlan);

      const queryString = params.toString();
      const url = queryString ? `api/payment-modes?${queryString}` : "api/payment-modes";
      const res = await api.get(url);
      setPaymentModes(res?.data?.data || res?.data || []);
    } catch (e) { console.error("Error fetching payment modes:", e); }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get("api/users");
      setUsersList(Array.isArray(res?.data) ? res.data : (res?.data?.data || []));
    } catch (e) { console.error("Error fetching users:", e); }
  };

  const handleRoomSearch = async (num, searchDate = null, keepTodayDate = false) => {
    if (!num) return;
    const targetDate = searchDate || formData.date;
    const todayDate = dayjs().format("YYYY-MM-DD");
    setFetchingGuest(true);
    setFormData(prev => ({ ...prev, room_number: num, date: keepTodayDate ? todayDate : (prev.date || todayDate) }));
    try {
      let data = null;
      try {
        const res = await api.get(`api/advances/get-advance-details?room_number=${num}&date=${targetDate}`, null, true);
        data = res?.data?.data || res?.data;
      } catch (err) { }

      const hasData = data && (data.guest_name || data.check_in_guest_name || data.reservation_id || data.check_in_id || data.room_number);

      if (hasData) {
        const gross = parseFloat(data.total_gross_amt || data.gross_amount || data.total_amount || data.amount || 0);
        const apiBalance = parseFloat(data.balance_amount || 0);
        let apiPrevAdv = parseFloat(data.previous_advance_paid || data.advance_amt || data.advance || 0);

        if (!data.previous_advance_paid && apiBalance > 0 && gross > 0) {
          apiPrevAdv = gross - apiBalance;
        }

        setFormData(prev => ({
          ...prev,
          reservation_id: data.reservation_id || data.check_in_id || data.id || "",
          booking_id: data.booking_id || prev.booking_id || "",
          guest_name: data.guest_name || data.check_in_guest_name || data.name || "",
          phone_no: data.phone_no || data.mobile_no || data.phone_number || "",
          company_name: data.company_name || data.corporate_name || "WALKIN",
          booking_type: data.booking_type || "Multiple Day",
          room_type: data.room_type || data.category || "",
          food_plan: data.food_plan || data.plan_type || "",
          total_gross_amt: gross,
          previous_advance_paid: apiPrevAdv,
          balance_amount: apiBalance || (gross - apiPrevAdv) || 0,
          present_paid: 0,
          remaining_amount: apiBalance || (gross - apiPrevAdv) || 0
        }));

        setHistory(data.history || data.advance_history || []);
      } else {
        const fallbackRes = await api.get(`api/room-masters/current-guest?room_number=${num}&date=${targetDate}`);
        const fbData = fallbackRes?.data?.data || fallbackRes?.data;
        if (fbData && (fbData.guest_name || fbData.check_in_id)) {
          const gross = parseFloat(fbData.total_gross_amt || fbData.gross_amount || fbData.total_amount || 0);
          const adv = parseFloat(fbData.advance_amt || fbData.advance || 0);
          setFormData(prev => ({
            ...prev,
            reservation_id: fbData.reservation_id || fbData.id || "",
            booking_id: fbData.booking_id || prev.booking_id || "",
            guest_name: fbData.guest_name || fbData.check_in_guest_name || "",
            phone_no: fbData.phone_no || fbData.mobile_no || "",
            company_name: fbData.company_name || fbData.corporate_name || "WALKIN",
            booking_type: fbData.booking_type || "Multiple Day",
            room_type: fbData.room_type || fbData.category || "",
            food_plan: fbData.food_plan || fbData.plan_type || "",
            total_gross_amt: gross,
            previous_advance_paid: adv,
            balance_amount: gross - adv || 0,
            remaining_amount: gross - adv || 0
          }));
          fetchHistory(fbData.reservation_id || fbData.id);
        } else {
          toast.info("No active guest data found for Room " + num);
          setFormData({ ...getInitialForm(), room_number: num });
          setHistory([]);
        }
      }
    } catch (e) {
      console.error("Search error", e);
    } finally {
      setFetchingGuest(false);
    }
  };

  const fetchHistory = async (resId) => {
    try {
      const res = await api.get(`api/advances?reservation_id=${resId}`);
      const list = res?.data?.data || res?.data || [];
      setHistory(Array.isArray(list) ? list : []);
    } catch (e) { }
  };

  const handleEdit = (row) => {
    setEditId(row.id);
    setFormData(prev => ({
      ...prev,
      present_paid: row.advance_amount,
      advance_type: row.advance_type,
      pay_mode: row.pay_mode || "CASH",
      bank: row.bank || "",
      date: row.date,
      time: row.time,
      remaining_amount: parseFloat(prev.balance_amount) - parseFloat(row.advance_amount) || 0
    }));
  };

  const handlePresentPaidChange = (val) => {
    const amount = parseFloat(val || 0);
    const balance = parseFloat(formData.balance_amount || 0);
    setFormData(prev => ({
      ...prev,
      present_paid: val,
      remaining_amount: balance - amount || 0
    }));
  };

  const handleSave = async () => {
    if (!formData.reservation_id) {
      toast.error("Valid Reservation required. Search Room No."); return;
    }
    if (!formData.present_paid || parseFloat(formData.present_paid) <= 0) {
      toast.error("Please enter a valid Present Paid amount."); return;
    }
    if (!formData.pay_mode) {
      toast.error("select payment mode"); return;
    }
    if (!await appConfirm(`Are you sure you want to ${editId ? 'update' : 'save'} this advance payment?`)) return;

    setLoading(true);
    try {
      const payload = {
        reservation_id: formData.reservation_id,
        room_number: formData.room_number,
        guest_name: formData.guest_name,
        phone_no: formData.phone_no,
        company_name: formData.company_name,
        booking_type: formData.booking_type,
        total_gross_amt: formData.total_gross_amt,
        advance_amount: formData.present_paid,
        advance_type: formData.advance_type,
        user_name: formatUserName(formData.user_name),
        pay_mode: formData.pay_mode,
        bank: formData.bank,
        date: formData.date,
        time: formData.time
      };
      if (editId) {
        await api.put(`api/advances/${editId}`, payload);
        toast.success("Advance Payment Updated");
      } else {
        await api.post("api/advances", payload);
        toast.success("Advance Payment Added");
      }
      setEditId(null);
      setTimeout(() => navigate("/room-master"), 1000);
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
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Room Advance Page</Typography>
        </Box>

        <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 1, pb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 2.5 } }}>
            {/* Form Left Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={formData.room_number}
                  disabled={Boolean(formData.reservation_id || location.state?.roomData || location.state?.room_number)}
                  InputProps={{ readOnly: Boolean(formData.reservation_id || location.state?.roomData || location.state?.room_number) }}
                  onChange={(e) => setFormData(prev => ({ ...prev, room_number: e.target.value.toUpperCase() }))}
                  onBlur={() => handleRoomSearch(formData.room_number)}
                  sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], color: '#ffffff !important', fontWeight: '500' } }} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Guest Name</Typography>
                <TextField fullWidth size="small" value={formData.guest_name} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Company Name</Typography>
                <TextField fullWidth size="small" value={formData.company_name} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking ID</Typography>
                <TextField fullWidth size="small" value={formData.booking_id || formData.reservation_id} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Type</Typography>
                <TextField fullWidth size="small" value={formData.room_type || ""} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Room Type</Typography>
                <TextField fullWidth size="small" value={formData.booking_type} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Food Plan</Typography>
                <TextField fullWidth size="small" value={formData.food_plan || ""} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>
            </Box>

            {/* Form Right Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Box>
                <Typography sx={labelStyle}>Total Groos Amount</Typography>
                <TextField fullWidth size="small" type="number" value={formData.total_gross_amt} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Previous Advance Paid</Typography>
                <TextField fullWidth size="small" value={formData.previous_advance_paid} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Balance Amount</Typography>
                <TextField fullWidth size="small" value={parseFloat(formData.balance_amount || 0).toFixed(2)} disabled InputProps={{ readOnly: true }} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Present Paid</Typography>
                <TextField fullWidth size="small" type="number" value={formData.present_paid}
                  onChange={(e) => handlePresentPaidChange(e.target.value)}
                  sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Payment Mode</Typography>
                <Select fullWidth size="small" value={formData.pay_mode || ""} onChange={(e) => setFormData(prev => ({ ...prev, pay_mode: e.target.value }))} displayEmpty sx={darkField}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>Select Mode</em></MenuItem>
                  {paymentModes.map((m, idx) => {
                    const val = m.mode_name || m.name || m.option_name || (typeof m === 'string' ? m : "");
                    return (
                      <MenuItem key={idx} value={val?.toUpperCase()} sx={{ fontSize: '13px' }}>
                        {val || "Select Mode"}
                      </MenuItem>
                    );
                  })}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Receipt Date &nbsp; Time</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 0.5, alignItems: 'center', width: '100%' }}>
                  <TextField fullWidth size="small" type="date" value={formData.date} onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))} sx={{ ...darkField, flex: 1, minWidth: 0, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], padding: '2px 4px' } }} />

                  {/* Custom Time Select (Matches CheckoutForm) */}
                  <Box sx={{ display: 'flex', gap: 0, alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 }}>
                    {/* Hour Select */}
                    <Select
                      size="small"
                      value={formData.time ? dayjs(`2024-01-01T${formData.time}`).format("hh") : "12"}
                      onChange={(e) => {
                        const h = e.target.value;
                        const m = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("mm");
                        const ampm = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("A");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, time: newTime }));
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
                      value={formData.time ? dayjs(`2024-01-01T${formData.time}`).format("mm") : "00"}
                      onChange={(e) => {
                        const m = e.target.value;
                        const h = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("hh");
                        const ampm = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("A");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, time: newTime }));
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
                      value={formData.time ? dayjs(`2024-01-01T${formData.time}`).format("A") : "AM"}
                      onChange={(e) => {
                        const ampm = e.target.value;
                        const h = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("hh");
                        const m = dayjs(`2024-01-01T${formData.time || "00:00:00"}`).format("mm");
                        const h24 = ampm === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
                        const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
                        setFormData(p => ({ ...p, time: newTime }));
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
                <Typography sx={labelStyle}>User Name</Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={(formData.user_name || "").toUpperCase()}
                  disabled
                  InputProps={{ readOnly: true }}
                  sx={{
                    ...darkField,
                    '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textTransform: 'uppercase' }
                  }}
                />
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
            <Button
              onClick={handleSave}
              disabled={loading || fetchingGuest}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}
            >
              {loading ? <CircularProgress size={20} color="inherit" /> : (editId ? "Update" : "Save")}
            </Button>
          </Box>
        </Box>
      </Box>

      {/* RIGHT SECTION - PAYMENT DETAILS */}
      <Box sx={{ flexGrow: 1, width: { xs: '100%', lg: 'auto' }, minWidth: { xs: '100%', sm: '300px', lg: '400px' }, maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Payment Details</Typography>
        </Box>

        <Box sx={{ p: 0 }}>
          <TableContainer sx={{ minHeight: '300px', bgcolor: 'transparent', overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>Receipt No</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>Payment Type</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>Paid Amount</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>Pay Mode</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>Payment Date / Time</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566' }}>User Name</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ color: '#8899bb', py: 4, fontSize: '12px', borderBottom: 'none' }}>
                      No Payment History Found
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((row, i) => (
                    <TableRow key={i}>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1 }}>
                        {row.receipt_no || `ADV-${String(row.id || i + 1).padStart(5, '0')}`}
                      </TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1 }}>
                        {row.advance_type || "Reservation Update Adv"}
                      </TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1 }}>
                        {parseFloat(row.advance_amount || 0).toFixed(2)}
                      </TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1 }}>
                        {row.pay_mode}
                      </TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1 }}>
                        {dayjs(row.date).format("DD-MM-YYYY")} {row.time ? dayjs(`2024-01-01T${row.time}`).format('hh:mm A') : ''}
                      </TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: 'none', py: 1, textTransform: 'uppercase' }}>
                        {formatUserName(row.user_name)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Box>

    </Box>
  );
}
