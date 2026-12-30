import React, { useState, useEffect } from "react";
import { Box, Typography, TextField, Button, Select, MenuItem, CircularProgress, Divider } from "@mui/material";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../API/API";
import dayjs from "dayjs";
import { FIELD_BG, FIELD_BORDER, FIELD_SHADOW, FIELD_ICON, LABEL_COLOR, PANEL_BG, PANEL_BORDER, headBar, glassBtn } from "../components/common/formTheme";

const api = new API();

// same boxes as the Reservation / Check In pages: 32px box, 12px text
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
  '& .MuiInputBase-input.Mui-disabled': { color: '#8faac8 !important', WebkitTextFillColor: '#8faac8 !important', fontSize: '12px' },
  '& .MuiSelect-select': { padding: '2px 8px !important', fontSize: '12px !important', fontWeight: 400, display: 'flex', alignItems: 'center', color: '#ffffff !important' },
  '& .MuiSvgIcon-root': { color: FIELD_ICON },
  '& input[type="date"]::-webkit-calendar-picker-indicator': { filter: 'brightness(0) invert(1)', cursor: 'pointer' },
};

const labelStyle = { color: LABEL_COLOR, fontSize: '11px', height: '20px', lineHeight: '20px', mb: 0, whiteSpace: 'nowrap', display: 'block' };

export default function MistakeGuest() {
  const navigate = useNavigate();
  const { id: paramId } = useParams();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [pendingReservations, setPendingReservations] = useState([]);

  const [checkinId, setCheckinId] = useState(null);
  const [currentGuest, setCurrentGuest] = useState({
    room_number: location.state?.room_number || "",
    guest_name: "",
    phone_no: "",
    check_in_date: ""
  });

  const [selectedResId, setSelectedResId] = useState("");
  const [newResDetails, setNewResDetails] = useState(null);

  const [serviceHistory, setServiceHistory] = useState([]);

  useEffect(() => {
    const cid = paramId || location.state?.checkin_id;
    if (cid) {
      setCheckinId(cid);
      fetchCheckinDetails(cid);
    }
    fetchPendingReservations();
  }, [paramId, location.state]);

  const fetchCheckinDetails = async (id) => {
    try {
      const res = await api.get(`api/check-ins/${id}`);
      const data = res?.data?.data || res?.data;
      if (data) {
        const roomNum = data.room_number || location.state?.room_number || "";
        const resId = data.reservation_id || data.id;
        const cDate = data.check_in_date || "";
        const bookingId = data.booking_id || "";
        setCurrentGuest({
          room_number: roomNum,
          guest_name: data.check_in_guest_name || data.guest_name || "",
          phone_no: data.guest_phone_no || data.phone_no || "",
          check_in_date: cDate,
          booking_id: bookingId
        });
        fetchServicesHistory(id, roomNum, resId, cDate, bookingId);
      }
    } catch (e) {
      toast.error("Failed to load current guest details");
    }
  };

  const fetchServicesHistory = async (cid, roomNum, resId, checkInDate, bookingId) => {
    try {
      const combinedItems = [];

      // 1. Fetch Guest Additional Services for THIS Check-In
      try {
        const resServices = await api.get(`api/guest-additional-services?check_in_id=${cid}`);
        let serviceList = resServices?.data?.data || resServices?.data || [];
        if (!Array.isArray(serviceList)) serviceList = [];

        serviceList.forEach(s => {
          const amt = parseFloat(s.total_charges || s.amount || 0);
          if (amt > 0) {
            combinedItems.push({
              name: (s.service_name || "SERVICE").toUpperCase(),
              amount: amt
            });
          }
        });
      } catch (e) { }

      // 2. Fetch ROOM ADVANCE strictly from Day Amount Transactions for this room & booking ID
      let roomAdvanceTotal = 0;
      if (roomNum) {
        try {
          const dayRes = await api.get(`api/day-amount-transactions/search?guest_name=${roomNum}`);
          const rawDay = dayRes?.data?.data || dayRes?.data || [];
          if (Array.isArray(rawDay)) {
            const roomAdvTrans = rawDay.filter(t => {
              const rMatch = String(t.room_number || t.room_no || "").trim() === String(roomNum).trim();
              const bMatch = bookingId ? String(t.booking_id || "").trim().toUpperCase() === String(bookingId).trim().toUpperCase() : true;
              const pTypeMatch = (t.payment_type || t.adv_type || "").toUpperCase().trim() === "ROOM ADVANCE";
              return rMatch && bMatch && pTypeMatch;
            });

            roomAdvTrans.forEach(t => {
              const cash = parseFloat(t.cash || 0);
              const upi = parseFloat(t.upi || 0);
              const card = parseFloat(t.card || 0);
              const credit = parseFloat(t.credit || 0);
              const bank = parseFloat(t.bank || 0);
              const cheque = parseFloat(t.cheque || 0);
              const paidSum = cash + upi + card + credit + bank + cheque;

              if (paidSum > 0) {
                roomAdvanceTotal += paidSum;
              }
            });
          }
        } catch (e) { }
      }

      if (roomAdvanceTotal > 0) {
        combinedItems.push({
          name: "ROOM ADVANCE",
          amount: roomAdvanceTotal
        });
      }

      setServiceHistory(combinedItems);
    } catch (e) {
      console.error("Failed to fetch attached services & advances", e);
    }
  };

  const fetchPendingReservations = async () => {
    try {
      const res = await api.get(`api/reservations?status=CONFIRMED&date=${dayjs().format("YYYY-MM-DD")}`);
      setPendingReservations(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error("Failed to fetch reservations");
    }
  };

  const handleResSelect = (resId) => {
    setSelectedResId(resId);
    const res = pendingReservations.find(r => String(r.id) === String(resId));
    setNewResDetails(res || null);
  };

  const handleSwitch = async () => {
    if (!checkinId) { toast.error("Check-In ID missing"); return; }
    if (!selectedResId) { toast.error("Please select the correct guest reservation"); return; }
    if (serviceHistory.length > 0) {
      toast.error("Please clear or delete attached services & advances before switching guest booking!");
      return;
    }

    setLoading(true);
    try {
      const payload = { new_reservation_id: selectedResId };
      await api.post(`api/check-ins/${checkinId}/switch-reservation`, payload);
      toast.success("Guest switched successfully!");
      navigate("/room-master");
    } catch (e) {
      toast.error(e.response?.data?.message || "Switch failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, py: 1, px: { xs: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>
      <Box sx={{ width: '480px', maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Mistake Guest Correction (Switch Reservation)</Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            {/* Left Column: Current (Mistake) Guest */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Typography sx={{ color: '#3ff0f0', fontSize: '12px', fontWeight: 500, height: '20px', lineHeight: '20px', whiteSpace: 'nowrap' }}>
                Current Occupant (Incorrect)
              </Typography>

              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={currentGuest.room_number} disabled sx={darkField} />
              </Box>
              <Box>
                <Typography sx={labelStyle}>Guest Name</Typography>
                <TextField fullWidth size="small" value={currentGuest.guest_name} disabled sx={darkField} />
              </Box>
              <Box>
                <Typography sx={labelStyle}>Phone No</Typography>
                <TextField fullWidth size="small" value={currentGuest.phone_no} disabled sx={darkField} />
              </Box>

              {serviceHistory.length > 0 && (
                <Box sx={{ mt: 1, p: 1.2, background: FIELD_BG, boxShadow: FIELD_SHADOW, borderRadius: '0px', border: FIELD_BORDER }}>
                  <Typography sx={{ color: LABEL_COLOR, fontSize: '11px', mb: 1 }}>Attached Services & Advances</Typography>
                  {serviceHistory.map((s, idx) => (
                    <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography sx={{ color: '#e0e6f0', fontSize: '12px' }}>{s.name || s.service_name}</Typography>
                      <Typography sx={{ color: '#ffffff', fontSize: '12px' }}>₹{parseFloat(s.amount || s.total_charges || 0).toFixed(2)}</Typography>
                    </Box>
                  ))}
                  <Divider sx={{ my: 1, borderColor: '#2c6f8e' }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography sx={{ color: LABEL_COLOR, fontSize: '11px' }}>Total Services & Advances</Typography>
                    <Typography sx={{ color: '#ffffff', fontSize: '12px' }}>
                      ₹{serviceHistory.reduce((sum, item) => sum + parseFloat(item.amount || item.total_charges || 0), 0).toFixed(2)}
                    </Typography>
                  </Box>
                </Box>
              )}
            </Box>

            {/* Right Column: Correct Guest Selection */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8 }}>
              <Typography sx={{ color: '#3ff0f0', fontSize: '12px', fontWeight: 500, height: '20px', lineHeight: '20px', whiteSpace: 'nowrap' }}>
                Switch To Correct Guest
              </Typography>

              <Box>
                <Typography sx={labelStyle}>Select Correct Reservation</Typography>
                <Select fullWidth size="small" value={selectedResId} onChange={(e) => handleResSelect(e.target.value)} displayEmpty sx={darkField}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Choose Correct Booking --</em></MenuItem>
                  {pendingReservations.map(res => (
                    <MenuItem key={res.id} value={res.id} sx={{ fontSize: '13px' }}>
                      #{res.id} - {res.guest_name} ({res.phone_no})
                    </MenuItem>
                  ))}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Guest Name</Typography>
                <TextField fullWidth size="small" value={newResDetails?.guest_name || ""} disabled sx={darkField} />
              </Box>
              <Box>
                <Typography sx={labelStyle}>Company Name</Typography>
                <TextField fullWidth size="small" value={newResDetails?.company_name || ""} disabled sx={darkField} />
              </Box>
              <Box>
                <Typography sx={labelStyle}>Booking Type</Typography>
                <TextField fullWidth size="small" value={newResDetails?.booking_type || ""} disabled sx={darkField} />
              </Box>
              <Box>
                <Typography sx={labelStyle}>Check-in Date</Typography>
                <TextField fullWidth size="small" value={newResDetails?.check_in_date || ""} disabled sx={darkField} />
              </Box>
            </Box>
          </Box>

          {/* Warning Message */}
          <Box sx={{ mt: 1.5, mb: 1, textAlign: 'center' }}>
            {serviceHistory.length > 0 ? (
              <Typography sx={{ color: '#ff4d4f', fontSize: '12px', fontWeight: 500 }}>
                ⚠️ Attached services / advances exist for this guest booking. Please clear or delete attached services & advances before switching guest!
              </Typography>
            ) : (
              <Typography sx={{ color: '#e0e6f0', fontSize: '12px' }}>
                Warning: This will swap the current check-in data with the selected reservation profile.
              </Typography>
            )}
          </Box>

          <Box sx={{ mt: 1, mb: 0.5, display: 'flex', justifyContent: 'center', gap: 1 }}>
            <Button
              onClick={() => navigate("/room-master")}
              sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}
            >
              Close
            </Button>
            <Button
              onClick={handleSwitch}
              disabled={loading || !selectedResId || serviceHistory.length > 0}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '140px', '&.Mui-disabled': { color: '#8899aa', opacity: 0.6 } }}
            >
              {loading ? <CircularProgress size={20} color="inherit" /> : "Confirm Switch"}
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
