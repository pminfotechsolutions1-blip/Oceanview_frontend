import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem, CircularProgress
} from "@mui/material";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, glassBtn, headBar, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from "../components/common/formTheme";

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

const labelStyle = { color: LABEL_COLOR, fontSize: '11px', height: '20px', lineHeight: '20px', mb: 0, whiteSpace: 'nowrap', display: 'block' };

const formatUserName = (name) => {
  if (!name) return "";
  return name.replace(/ramesh/gi, "ramesh");
};

const INITIAL_FORM = () => ({
  check_in_id: "",
  reservation_id: "",
  room_number: "",
  guest_name: "",
  phone_number: "",
  booking_type: "",
  company_name: "",
  room_type: "",
  food_plan: "",
  service_name: "Early Check-In Charges",
  start_time: "10:00",
  end_time: "13:00",
  total_charges: 0,
  present_paid: "",
  remaining_balance: 0,
  payment_mode: "",
  payment_status: "",
  transaction_date: dayjs().format("YYYY-MM-DD"),
  transaction_time: dayjs().format("HH:mm:ss"),
  tariff_by: "SELF",
  user_name: "Admin"
});

export default function EarlyCheckinCharges() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [paymentModes, setPaymentModes] = useState([]);

  useEffect(() => {
    fetchPaymentModes();

    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        const rawName = u.username || u.name || localStorage.getItem("user_name") || "Admin";
        setFormData(prev => ({ ...prev, user_name: formatUserName(rawName).toUpperCase() }));
      } catch (e) { }
    } else {
      const storedName = localStorage.getItem("user_name");
      if (storedName) {
        setFormData(prev => ({ ...prev, user_name: formatUserName(storedName).toUpperCase() }));
      }
    }

    if (location.state) {
      // Booking type (stored in room_type: the two columns are swapped) and food plan come from the
      // reservation / check-in form data; when they are not passed, they are read from the reservation
      const st = location.state;
      const rd = st.resume_reservation_data || {};
      const stRoomType = st.room_type || rd.room_type || "";
      const stFoodPlan = st.food_plan || st.ep_cp_plan || rd.food_plan || rd.ep_cp_plan || "";
      setFormData(prev => ({
        ...prev,
        room_type: stRoomType || prev.room_type,
        food_plan: stFoodPlan || prev.food_plan,
        room_number: location.state.room_number || prev.room_number,
        check_in_id: location.state.check_in_id || prev.check_in_id,
        reservation_id: location.state.reservation_id || prev.reservation_id,
        start_time: location.state.start_time || prev.start_time,
        end_time: location.state.end_time || prev.end_time,
        total_charges: location.state.total_charges || prev.total_charges,
        present_paid: "",
        guest_name: location.state.guest_name || prev.guest_name,
        company_name: location.state.company_name || prev.company_name,
        booking_type: location.state.booking_type || prev.booking_type
      }));

      if (location.state.room_number && !location.state.guest_name) {
        handleRoomSearch(location.state.room_number);
      } else if ((!stRoomType || !stFoodPlan) && st.reservation_id) {
        api.get(`api/reservations/${st.reservation_id}`, null, true).then(r => {
          let resv = r?.data?.data || r?.data;
          if (Array.isArray(resv)) resv = resv[0];
          if (!resv) return;
          setFormData(prev => ({
            ...prev,
            room_type: prev.room_type || resv.room_type || "",
            food_plan: prev.food_plan || resv.food_plan || resv.ep_cp_plan || "",
            booking_type: prev.booking_type || resv.booking_type || ""
          }));
        }).catch(() => { });
      }
    }
  }, [location.state]);

  const fetchPaymentModes = async () => {
    try {
      const res = await api.get("api/payment-modes");
      setPaymentModes(res?.data?.data || res?.data || []);
    } catch (e) { console.error(e); }
  };



  const handleRoomSearch = async (num) => {
    if (!num) return;
    setFetching(true);
    try {
      const res = await api.get(`api/room-masters/current-guest?room_number=${num}`);
      const guestData = res?.data?.data || res?.data;

      let finData = null;
      try {
        const finRes = await api.get(`api/advances/get-advance-details?room_number=${num}&date=${formData.transaction_date}`, null, true);
        finData = finRes?.data?.data || finRes?.data;
      } catch (err) { }

      const combined = { ...(guestData || {}), ...(finData || {}) };

      if (combined.guest_name || combined.check_in_guest_name || combined.id || combined.reservation_id || combined.check_in_id) {
        const companyName = combined.company_name || combined.corporate_name || "WALKIN";

        let timings = { start: "10:00", end: "13:00" };
        try {
          const companiesRes = await api.get(`api/company-masters`);
          const companies = companiesRes?.data?.data || companiesRes?.data || [];
          const match = companies.find(c => (c.company_name || "").toUpperCase() === companyName.toUpperCase());
          if (match && match.early_checkin_start) {
            timings.start = match.early_checkin_start;
            timings.end = match.early_checkin_end || "13:00";
          }
        } catch (err) { }

        const currentUser = localStorage.getItem("user_name") || localStorage.getItem("user") || "ADMIN";

        setFormData(prev => ({
          ...prev,
          room_number: num,
          check_in_id: combined.check_in_id || combined.id || combined.booking_id || combined.reservation_id || prev.check_in_id || "",
          reservation_id: combined.reservation_id || combined.id || combined.booking_id || combined.check_in_id || prev.reservation_id || "",
          guest_name: combined.guest_name || combined.check_in_guest_name || "",
          phone_number: combined.phone_no || combined.mobile_no || combined.phone_number || "",
          company_name: companyName,
          room_type: combined.room_type || combined.category || "",
          food_plan: combined.food_plan || combined.plan_type || "",
          booking_type: combined.booking_type || combined.room_type || "SINGLE",
          start_time: timings.start,
          end_time: timings.end,
          present_paid: prev.present_paid || "",
          tariff_by: currentUser.toUpperCase()
        }));

      } else {
        toast.info("No active guest in Room " + num);
        setFormData({ ...INITIAL_FORM(), room_number: num });
      }
    } catch (e) {
      toast.error("Failed to find occupant");
    } finally {
      setFetching(false);
    }
  };

  const handleSave = async (status) => {
    if (!formData.room_number || !formData.guest_name) {
      toast.error("Please search and select a valid guest."); return;
    }

    // Payment Pending: nothing is paid now, so the paid amount is saved as 0 (no pay mode)
    // and the whole charge stays as the balance
    const isPending = status === "PAYMENT PENDING";
    // amount typed without a pay mode: kept as pending_paid, shown in Present Paid when it is paid later
    const typedPaid = parseFloat(formData.present_paid || 0) || 0;
    if (isPending) {
      setFormData(p => ({ ...p, present_paid: "0", payment_mode: "" }));
    }

    const pp = isPending ? 0 : parseFloat(formData.present_paid || 0);
    if (pp > 0 && !formData.payment_mode) {
      toast.error("Please select a Transaction Mode.");
      return;
    }

    // Amount typed in Adjustment & Paid is the final early check-in charge (no remaining balance
    // later): 350 typed on an 800 charge -> the charge becomes 350
    const tc = typedPaid > 0 ? typedPaid : parseFloat(formData.total_charges || 0);
    const payload = {
      ...formData,
      total_charges: tc,
      ...(isPending ? { present_paid: 0, payment_mode: "", pending_paid: typedPaid > 0 ? typedPaid : null } : {}),
      payment_status: status || formData.payment_status,
      remaining_balance: tc - pp,
      // date + time together: the backend saves only transaction_date, so a date alone became 12:00 AM
      transaction_date: formData.transaction_date && formData.transaction_time
        ? `${formData.transaction_date} ${String(formData.transaction_time).length === 5 ? formData.transaction_time + ':00' : formData.transaction_time}`
        : formData.transaction_date,
      transaction_time: formData.transaction_time
    };

    if (location.state?.post_early_checkin_redirect) {
      toast.info("Early Check-In details saved for Check-In.");
      navigate(location.state.post_early_checkin_redirect, {
        state: {
          room_number: formData.room_number,
          room_id: location.state.room_id || "",
          resume_reservation_data: location.state.resume_reservation_data,
          reservation_id_to_resume: location.state.reservation_id_to_resume,
          isSameGuest: location.state.isSameGuest,
          pendingEarlyCheckinData: payload,
          hasCompletedEarlyCheckin: true
        }
      });
      return;
    }

    setLoading(true);
    try {
      await api.post("api/guest-additional-services", payload);
      toast.success("Early Check-In Charges recorded successfully");
      navigate("/room-master");
    } catch (e) {
      toast.error(e.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  // Time picker helper
  const TimeSelect = ({ field }) => {
    const timeVal = formData[field] || "00:00:00";
    const safeTime = timeVal.length === 5 ? timeVal + ":00" : timeVal;
    const parsed = dayjs(`2024-01-01T${safeTime}`);
    const hh = parsed.format("hh");
    const mm = parsed.format("mm");
    const ampm = parsed.format("A");

    const updateTime = (h, m, ap) => {
      const h24 = ap === "PM" ? (h === "12" ? 12 : parseInt(h) + 12) : (h === "12" ? 0 : parseInt(h));
      const newTime = `${String(h24).padStart(2, '0')}:${m}:00`;
      setFormData(p => ({ ...p, [field]: newTime }));
    };

    return (
      <Box sx={{ display: 'flex', gap: 0, alignItems: 'center', justifyContent: 'flex-end', width: '130px', flexShrink: 0 }}>
        <Select size="small" disabled value={hh}
          onChange={(e) => updateTime(e.target.value, mm, ampm)}
          IconComponent={() => null}
          sx={{ ...darkField, width: '32px', '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' } }}
          MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
        >
          {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
            <MenuItem key={h} value={h} sx={{ fontSize: '12px' }}>{h}</MenuItem>
          ))}
        </Select>
        <Typography sx={{ color: '#ffffff', fontSize: '13px', px: 0.5 }}>:</Typography>
        <Select size="small" disabled value={mm}
          onChange={(e) => updateTime(hh, e.target.value, ampm)}
          IconComponent={() => null}
          sx={{ ...darkField, width: '32px', '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' } }}
          MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200 } } }}
        >
          {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
            <MenuItem key={m} value={m} sx={{ fontSize: '12px' }}>{m}</MenuItem>
          ))}
        </Select>
        <Select size="small" disabled value={ampm}
          onChange={(e) => updateTime(hh, mm, e.target.value)}
          IconComponent={() => null}
          sx={{ ...darkField, ml: 0.5, width: '55px', '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', pr: '0px !important' } }}
          MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff' } } }}
        >
          <MenuItem value="AM" sx={{ fontSize: '12px' }}>AM</MenuItem>
          <MenuItem value="PM" sx={{ fontSize: '12px' }}>PM</MenuItem>
        </Select>
      </Box>
    );
  };

  const pp = parseFloat(formData.present_paid || 0);

  // Show "07:00" as "07:00 AM", "13:30" as "01:30 PM" (display only)
  const fmt12 = (t) => {
    const m = String(t || '').match(/^(\d{1,2}):(\d{2})/);
    if (!m) return t || '';
    const h = parseInt(m[1], 10);
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(h12).padStart(2, '0')}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, justifyContent: 'center', alignItems: 'flex-start', gap: 1, py: 1, px: { xs: 1, sm: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: '100%', width: '100%', boxSizing: 'border-box' }}>

      {/* FORM */}
      <Box sx={{ width: { xs: '100%', lg: '560px' }, maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Early Check In Page</Typography>
        </Box>

        <Box sx={{ px: { xs: 1.5, sm: 3 }, pt: 1, pb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 3 } }}>

            {/* Form Left Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={formData.room_number}
                  disabled={!!location.state?.room_number}
                  onChange={(e) => setFormData(prev => ({ ...prev, room_number: e.target.value.toUpperCase() }))}
                  onBlur={() => handleRoomSearch(formData.room_number)}
                  placeholder="Type Room No"
                  sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], color: '#ffffff !important', fontWeight: '500' } }} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Guest Name</Typography>
                <TextField fullWidth size="small" value={formData.guest_name} disabled sx={darkField} />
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
                <Typography sx={labelStyle}>Food Plan</Typography>
                <TextField fullWidth size="small" value={formData.food_plan || ""} disabled sx={darkField} />
              </Box>
            </Box>

            {/* Form Right Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>

              {/* Early Check-In Timing */}
              <Box>
                <Typography sx={labelStyle}>Early Check In Timing</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField fullWidth size="small" value={fmt12(formData.start_time)} disabled
                    onChange={(e) => setFormData(p => ({ ...p, start_time: e.target.value }))}
                    sx={darkField} />
                  <TextField fullWidth size="small" value={fmt12(formData.end_time)} disabled
                    onChange={(e) => setFormData(p => ({ ...p, end_time: e.target.value }))}
                    sx={darkField} />
                </Box>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Early Check In Charges</Typography>
                <TextField fullWidth size="small" type="number" value={formData.total_charges} disabled
                  onChange={(e) => {
                    const tc = parseFloat(e.target.value || 0);
                    const paid = parseFloat(formData.present_paid || 0);
                    setFormData(p => ({ ...p, total_charges: e.target.value, remaining_balance: tc - paid }));
                  }}
                  sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Receipt Date &nbsp; Time</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1, alignItems: 'center', width: '100%' }}>
                  <TextField fullWidth size="small" type="date" disabled
                    value={formData.transaction_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, transaction_date: e.target.value }))}
                    sx={{ ...darkField, flex: 1 }} />
                  <TimeSelect field="transaction_time" />
                </Box>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Adjustment & Paid</Typography>
                <TextField fullWidth size="small" type="number" value={formData.present_paid}
                  onChange={(e) => {
                    const paid = parseFloat(e.target.value || 0);
                    const tc = parseFloat(formData.total_charges || 0);
                    // paid 0 / empty: no pay mode (dropdown is disabled and cleared)
                    setFormData(p => ({ ...p, present_paid: e.target.value, remaining_balance: tc - paid, ...(paid > 0 ? {} : { payment_mode: "" }) }));
                  }}
                  sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Payment Mode</Typography>
                <Select fullWidth size="small" value={formData.payment_mode || ""}
                  disabled={!(pp > 0)}
                  onChange={(e) => setFormData(p => ({ ...p, payment_mode: e.target.value }))}
                  displayEmpty sx={darkField}
                  renderValue={(v) => v ? v : <em style={{ color: '#8faac8' }}>Select Mode</em>}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#ffffff' } } }}
                >
                  <MenuItem value="" sx={{ fontSize: '13px' }}><em>None</em></MenuItem>
                  {paymentModes.length > 0
                    ? paymentModes.map((m, idx) => {
                      const val = m.mode_name || m.name || m.option_name || (typeof m === 'string' ? m : "");
                      if (["CARD", "CHEQUE"].includes(String(val).trim().toUpperCase())) return null; // not used on this page
                      return <MenuItem key={idx} value={val?.toUpperCase()} sx={{ fontSize: '13px' }}>{val}</MenuItem>;
                    })
                    : ["CASH", "UPI"].map(v => (
                      <MenuItem key={v} value={v} sx={{ fontSize: '13px' }}>{v}</MenuItem>
                    ))
                  }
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
            {pp > 0 ? (
              <Button
                onClick={() => handleSave("PAID")}
                disabled={loading || fetching || !formData.payment_mode} // PAY works only after a pay mode is chosen
                sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px', '&.Mui-disabled': { opacity: 0.45, color: '#ffffff' } }}
              >
                {loading ? <CircularProgress size={20} color="inherit" /> : "PAY"}
              </Button>
            ) : (
              <Button
                onClick={() => handleSave("PAYMENT PENDING")}
                disabled={loading || fetching}
                sx={{ ...glassBtn('#0eceff', '34px'), minWidth: '140px' }}
              >
                {loading ? <CircularProgress size={20} color="inherit" /> : "CONTINUE"}
              </Button>
            )}
          </Box>
        </Box>
      </Box>

    </Box>
  );
}
