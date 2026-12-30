import React, { useState, useEffect } from "react";
import { Box, Typography, TextField, Button, Select, MenuItem, CircularProgress } from "@mui/material";
import { useNavigate, useLocation } from "react-router-dom";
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

export default function RoomShift() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [issueTypes, setIssueTypes] = useState([]);
  const isUser = (localStorage.getItem("role") || "").toLowerCase() === "user";
  const [showMissing, setShowMissing] = useState(false);

  const [formData, setFormData] = useState({
    old_room_number: "",
    new_room_number: "",
    shift_date: dayjs().format("YYYY-MM-DD"),
    department_name: "",
    category: "",
    issue_type: "",
    remarks: "",
    guest_name: "",
    company_name: "",
    booking_type: "",
    room_type: "",
    check_in_date: "",
    check_out_date: "",
    reservation_id: null
  });

  useEffect(() => {
    if (location.state?.old_room_number) {
      setFormData(prev => ({ ...prev, old_room_number: location.state.old_room_number }));
    }
  }, [location.state]);

  useEffect(() => {
    if (location.state?.old_room_number) {
      handleOldRoomBlur(location.state.old_room_number);
    }
  }, [location.state?.old_room_number]);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const res = await api.get(`api/room-masters/available-rooms?date=${formData.shift_date}`);
        setAvailableRooms(res?.data?.data || res?.data || []);
      } catch (e) { console.error(e); }
    };
    fetchRooms();
  }, [formData.shift_date]);

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const res = await api.get("api/departments");
        setDepartments(res?.data?.data || res?.data || []);
      } catch (e) { console.error(e); }
    };
    const fetchCats = async () => {
      try {
        const res = await api.get("api/categories");
        setAllCategories(res?.data?.data || res?.data || []);
      } catch (e) { console.error(e); }
    };
    fetchDepts();
    fetchCats();
  }, []);

  useEffect(() => {
    if (formData.department_name) {
      const dept = departments.find(d => d.department_name === formData.department_name);
      setCategories(dept ? allCategories.filter(c => c.department_id === dept.id) : []);
    } else {
      setCategories([]);
    }
  }, [formData.department_name, departments, allCategories]);

  useEffect(() => {
    const fetchFilteredIssueTypes = async () => {
      const dept = departments.find(d => d.department_name === formData.department_name);
      const cat = categories.find(c => c.category_name === formData.category);
      if (dept && cat) {
        try {
          const res = await api.get(`api/issue-types/filter?department_id=${dept.id}&category_id=${cat.id}`);
          setIssueTypes(res?.data?.data || res?.data || []);
        } catch (e) { setIssueTypes([]); }
      } else {
        setIssueTypes([]);
      }
    };
    fetchFilteredIssueTypes();
  }, [formData.department_name, formData.category, departments, categories]);

  const handleOldRoomBlur = async (num) => {
    const targetRoom = num || formData.old_room_number;
    if (!targetRoom) return;
    setLoading(true);
    try {
      const res = await api.get(`api/room-masters/current-guest?room_number=${targetRoom}`);
      const data = res?.data?.data || res?.data;
      if (data) {
        setFormData(prev => ({
          ...prev,
          guest_name: data.guest_name || "",
          booking_type: data.booking_type || "",
          room_type: data.room_type || "",
          check_in_date: data.check_in_date || "",
          check_out_date: data.check_out_date || "",
          company_name: data.company_name || "",
          reservation_id: data.reservation_id || null
        }));
      } else {
        toast.warn("No active guest found in this room");
      }
    } catch (e) {
      toast.error("Error fetching guest details");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (name, value) => {
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === "department_name") { updated.category = ""; updated.issue_type = ""; }
      else if (name === "category") { updated.issue_type = ""; }
      return updated;
    });
  };

  // Every box must be filled before shifting (Issue Type only where it is shown and has options)
  const getMissingFields = () => [
    ['old_room_number', 'Room No'],
    ['new_room_number', 'New Room No'],
    ['shift_date', 'Shift Date'],
    ['department_name', 'Department'],
    ['category', 'Category', categories.length > 0 || !formData.department_name],
    ['issue_type', 'Issue Type', !isUser && (issueTypes.length > 0 || !formData.category)],
    ['remarks', 'Remarks'],
  ].filter(([key, , required = true]) => required && !String(formData[key] || '').trim());

  const missingKeys = showMissing ? getMissingFields().map(([key]) => key) : [];
  const fieldSx = (key, base = darkField) => missingKeys.includes(key)
    ? { ...base, border: '1px solid #ef4444', boxShadow: '0 0 4px rgba(239,68,68,0.6)' }
    : base;

  const handleSave = async () => {
    const missing = getMissingFields();
    if (missing.length > 0) {
      setShowMissing(true);
      toast.error(`Please select: ${missing.map(([, label]) => label).join(", ")}`, { autoClose: 6000 });
      return;
    }
    setShowMissing(false);
    setLoading(true);
    try {
      await api.post("api/room-masters/shift", formData);
      toast.success(`Room shifted from ${formData.old_room_number} to ${formData.new_room_number}`);
      navigate("/room-master");
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to shift room");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 1, px: { xs: 1, sm: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: 'flex-start' }}>
      <Box sx={{ width: { xs: '100%', sm: '480px' }, maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Room Shift Page</Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>

            {/* Left Column - Current Guest Info */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={formData.old_room_number}
                  onChange={(e) => handleChange('old_room_number', e.target.value.toUpperCase())}
                  onBlur={() => handleOldRoomBlur()}
                  placeholder="Type Room No"
                  sx={fieldSx('old_room_number', { ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], color: '#ffffff !important', fontWeight: '500' } })} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Guest Name</Typography>
                <TextField fullWidth size="small" value={formData.guest_name} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Company Name</Typography>
                <TextField fullWidth size="small" value={formData.company_name} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Booking Type</Typography>
                <TextField fullWidth size="small" value={formData.room_type} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Room Type</Typography>
                <TextField fullWidth size="small" value={formData.booking_type} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Check In Date</Typography>
                <TextField fullWidth size="small" value={formData.check_in_date ? dayjs(formData.check_in_date).format("DD-MM-YYYY") : ""} disabled sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Check Out Date</Typography>
                <TextField fullWidth size="small" value={formData.check_out_date ? dayjs(formData.check_out_date).format("DD-MM-YYYY") : ""} disabled sx={darkField} />
              </Box>
            </Box>

            {/* Right Column - Shift Details */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Select New Room No</Typography>
                <Select fullWidth size="small" value={formData.new_room_number}
                  onChange={(e) => handleChange('new_room_number', e.target.value)}
                  displayEmpty sx={fieldSx('new_room_number')}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select Room --</em></MenuItem>
                  {availableRooms.map((r, i) => (
                    <MenuItem key={i} value={r.room_number || r} sx={{ fontSize: '13px' }}>{r.room_number || r}</MenuItem>
                  ))}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Shift Date</Typography>
                <TextField fullWidth size="small" type="date" value={formData.shift_date}
                  onChange={(e) => handleChange('shift_date', e.target.value)} sx={fieldSx('shift_date')} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Department</Typography>
                <Select fullWidth size="small" value={formData.department_name}
                  onChange={(e) => handleChange('department_name', e.target.value)}
                  displayEmpty sx={fieldSx('department_name')}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {departments.map(d => <MenuItem key={d.id} value={d.department_name} sx={{ fontSize: '13px' }}>{d.department_name}</MenuItem>)}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Category</Typography>
                <Select fullWidth size="small" value={formData.category}
                  onChange={(e) => handleChange('category', e.target.value)}
                  displayEmpty sx={fieldSx('category')}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {categories.map(c => <MenuItem key={c.id} value={c.category_name} sx={{ fontSize: '13px' }}>{c.category_name}</MenuItem>)}
                </Select>
              </Box>

              {/* Issue Type is hidden for the User role */}
              {!isUser && (
                <Box>
                  <Typography sx={labelStyle}>Issue Type</Typography>
                  <Select fullWidth size="small" value={formData.issue_type}
                    onChange={(e) => handleChange('issue_type', e.target.value)}
                    displayEmpty sx={fieldSx('issue_type')}
                    MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                    <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                    {issueTypes.map(it => <MenuItem key={it.id} value={it.name} sx={{ fontSize: '13px' }}>{it.name}</MenuItem>)}
                  </Select>
                </Box>
              )}

              <Box>
                <Typography sx={labelStyle}>Remarks</Typography>
                <TextField fullWidth size="small" multiline rows={3} value={formData.remarks}
                  onChange={(e) => handleChange('remarks', e.target.value)}
                  sx={fieldSx('remarks', { ...darkField, height: 'auto', '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: 'auto', p: '4px 0' } })} />
              </Box>
            </Box>
          </Box>

          {/* Buttons */}
          <Box sx={{ mt: 2, mb: 0.5, display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Button onClick={() => navigate("/room-master")}
              sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}>
              Close
            </Button>
            <Button onClick={handleSave} disabled={loading}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : "Save"}
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
