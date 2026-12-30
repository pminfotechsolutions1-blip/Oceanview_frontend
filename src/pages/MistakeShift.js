import React, { useState, useEffect } from "react";
import { Box, Typography, TextField, Button, Select, MenuItem, CircularProgress } from "@mui/material";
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

export default function MistakeShift() {
  const navigate = useNavigate();
  const { id: paramId } = useParams();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [availableRooms, setAvailableRooms] = useState([]);

  const [checkinId, setCheckinId] = useState(null);
  const [formData, setFormData] = useState({
    old_room_number: location.state?.old_room_number || "",
    new_room_number: "",
    new_room_id: "",
    guest_name: "",
    check_in_date: "",
    check_out_date: "",
  });

  useEffect(() => {
    const initialId = paramId && paramId !== "undefined" ? paramId : (location.state?.checkin_id && location.state.checkin_id !== "undefined" ? location.state.checkin_id : null);

    if (initialId) {
      setCheckinId(initialId);
      fetchCheckinDetails(initialId);
    } else if (location.state?.old_room_number) {
      fetchIdByRoom(location.state.old_room_number);
    }
    fetchAvailableRooms();
  }, [paramId, location.state]);

  const fetchIdByRoom = async (num) => {
    try {
      const res = await api.get(`api/room-masters/current-guest?room_number=${num}`);
      const data = res?.data?.data || res?.data;
      if (data) {
        const foundId = data.check_in_id || data.id;
        if (foundId) {
          setCheckinId(foundId);
          fetchCheckinDetails(foundId);
        }
      }
    } catch (e) { }
  };

  const fetchCheckinDetails = async (targetId) => {
    if (!targetId || targetId === "undefined") return;
    try {
      const res = await api.get(`api/check-ins/${targetId}`);
      const data = res?.data?.data || res?.data;
      if (data) {
        setFormData(prev => ({
          ...prev,
          guest_name: data.check_in_guest_name || data.guest_name || "",
          check_in_date: data.check_in_date || "",
          check_out_date: data.check_out_date || "",
          old_room_number: data.room_number || prev.old_room_number || ""
        }));
      }
    } catch (e) {
      toast.error("Failed to load check-in details");
    }
  };

  const fetchAvailableRooms = async () => {
    try {
      const res = await api.get(`api/room-masters/available-rooms?date=${dayjs().format("YYYY-MM-DD")}`);
      setAvailableRooms(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error("Failed to fetch rooms");
    }
  };

  const handleRoomSelect = (roomNum) => {
    const room = availableRooms.find(r => String(r.room_number) === String(roomNum));
    if (room) {
      setFormData(prev => ({
        ...prev,
        new_room_number: roomNum,
        new_room_id: room.id || room.room_id || room.room_master_id
      }));
    } else {
      setFormData(prev => ({ ...prev, new_room_number: roomNum }));
    }
  };

  const handleSave = async () => {
    if (!checkinId) { toast.error("Check-In ID missing"); return; }
    if (!formData.new_room_id) { toast.error("Please select a new room"); return; }

    setLoading(true);
    try {
      const payload = {
        new_room_id: formData.new_room_id,
        new_room_number: formData.new_room_number
      };
      // suppressToast: this page shows the server's message itself (it appeared twice)
      const res = await api.post(`api/check-ins/${checkinId}/mistake-shift`, payload, true);
      toast.success(res?.data?.message || "Room corrected successfully!");
      navigate("/room-master");
    } catch (e) {
      toast.error(e.response?.data?.message || "Correction failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, py: 1, px: { xs: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>
      <Box sx={{ width: '480px', maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Mistake Correction (Room Shift)</Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
            <Box>
              <Typography sx={labelStyle}>Current Assignment (Room No)</Typography>
              <TextField fullWidth size="small" value={formData.old_room_number} disabled sx={darkField} />
            </Box>

            <Box>
              <Typography sx={labelStyle}>Guest Name</Typography>
              <TextField fullWidth size="small" value={formData.guest_name} disabled sx={darkField} />
            </Box>

            <Box>
              <Typography sx={labelStyle}>Select Correct Room</Typography>
              <Select
                fullWidth size="small" value={formData.new_room_number}
                onChange={(e) => handleRoomSelect(e.target.value)}
                displayEmpty
                sx={darkField}
              >
                <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select Available Room --</em></MenuItem>
                {availableRooms.map((r, idx) => (
                  <MenuItem key={idx} value={r.room_number} sx={{ fontSize: '13px' }}>{r.room_number} - {r.room_type}</MenuItem>
                ))}
              </Select>
            </Box>
          </Box>

          <Box sx={{ mt: 2, mb: 0.5, display: 'flex', justifyContent: 'center', gap: 1 }}>
            <Button
              onClick={() => navigate("/room-master")}
              sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}
            >
              Close
            </Button>
            <Button
              onClick={handleSave}
              disabled={loading}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}
            >
              {loading ? <CircularProgress size={20} color="inherit" /> : "Correct"}
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
