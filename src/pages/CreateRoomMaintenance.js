import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow
} from "@mui/material";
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

const INITIAL_CREATE = {
  room_number: "",
  room_id: "",
  date: dayjs().format("YYYY-MM-DD"),
  department_name: "",
  category: "",
  issue_type: "",
  remark: ""
};

export default function CreateRoomMaintenance() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [issueTypes, setIssueTypes] = useState([]);
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [roomDetails, setRoomDetails] = useState(null);
  const [createData, setCreateData] = useState(INITIAL_CREATE);

  const isSuperAdmin = (() => {
    const r = (localStorage.getItem("role") || "").toLowerCase().trim();
    if (r === "superadmin" || r === "super admin" || r === "super_admin") return true;
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      const ur = (u.role || u.user_role || "").toLowerCase().trim();
      if (ur === "superadmin" || ur === "super admin" || ur === "super_admin") return true;
    } catch (e) {}
    return false;
  })();

  useEffect(() => {
    fetchDeptsAndCats();
    if (location.state?.room_number) {
      const num = location.state.room_number;
      setCreateData(prev => ({ ...prev, room_number: num }));
      fetchRoomDetails(num);
      fetchMaintenanceList(num);
    }
  }, [location.state]);

  const fetchDeptsAndCats = async () => {
    try {
      const [deptRes, catRes] = await Promise.all([
        api.get("api/departments"),
        api.get("api/categories")
      ]);
      setDepartments(deptRes?.data?.data || deptRes?.data || []);
      setAllCategories(catRes?.data?.data || catRes?.data || []);
    } catch (e) { console.error(e); }
  };

  const fetchMaintenanceList = async (num) => {
    if (!num) return;
    try {
      const res = await api.get(`api/maintenances?room_number=${num}`);
      setMaintenanceList(res?.data?.data || res?.data || []);
    } catch (e) { setMaintenanceList([]); }
  };

  const fetchRoomDetails = async (num) => {
    if (!num) return null;
    try {
      const res = await api.get(`api/room-masters?room_number=${num}`);
      const arr = res?.data?.data || res?.data || [];
      let found = Array.isArray(arr) && arr.length > 0
        ? (arr.find(r => String(r.room_number) === String(num)) || arr[0])
        : (!Array.isArray(arr) ? arr : null);
      if (found) {
        setRoomDetails(found);
        const rId = found.id || found.room_id || found.room_master_id;
        setCreateData(prev => ({ ...prev, room_id: rId }));
        return rId;
      }
    } catch (e) { }
    return null;
  };

  useEffect(() => {
    if (createData.department_name) {
      const dept = departments.find(d => d.department_name === createData.department_name);
      setCategories(dept ? allCategories.filter(c => c.department_id === dept.id) : []);
    }
  }, [createData.department_name, departments, allCategories]);

  useEffect(() => {
    const fetchIssueTypes = async () => {
      const deptId = departments.find(d => d.department_name === createData.department_name)?.id;
      const catId = categories.find(c => c.category_name === createData.category)?.id;
      if (deptId && catId) {
        try {
          const res = await api.get(`api/issue-types/filter?department_id=${deptId}&category_id=${catId}`);
          setIssueTypes(res?.data?.data || res?.data || []);
        } catch (e) { setIssueTypes([]); }
      } else { setIssueTypes([]); }
    };
    fetchIssueTypes();
  }, [createData.department_name, createData.category, departments, categories]);

  const handleCreateSubmit = async () => {
    if (!createData.room_number || !createData.department_name) {
      toast.error("Enter Room No and Department"); return;
    }
    let finalRoomId = createData.room_id;
    if (!finalRoomId) finalRoomId = await fetchRoomDetails(createData.room_number);
    if (!finalRoomId) { toast.error("Room ID not found for " + createData.room_number); return; }

    setLoading(true);
    try {
      await api.post("api/maintenances", { ...createData, room_id: finalRoomId });
      toast.success("Maintenance Created Successfully");
      fetchMaintenanceList(createData.room_number);
      setCreateData({ ...INITIAL_CREATE, room_number: createData.room_number, room_id: finalRoomId });
    } catch (e) {
      toast.error(e.response?.data?.message || "Failed to create Record");
    } finally { setLoading(false); }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'center', gap: 1, py: 1, px: { xs: 1, sm: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: { xs: 'stretch', md: 'flex-start' } }}>

      {/* LEFT SECTION - FORM */}
      <Box sx={{ width: { xs: '100%', md: '480px' }, maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Create Room Maintenance</Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>

            {/* Form Left Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={createData.room_number}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase();
                    setCreateData(prev => ({ ...prev, room_number: v }));
                    if (v.length >= 3) { fetchRoomDetails(v); fetchMaintenanceList(v); }
                  }}
                  placeholder="Type Room No"
                  sx={{ ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], color: '#ffffff !important', fontWeight: '500' } }} />
                {roomDetails && (
                  <Typography sx={{ color: '#4caf50', fontSize: '10px', mt: 0.5 }}>
                    Type: {roomDetails.room_type || "---"} | Status: {roomDetails.status || "---"}
                  </Typography>
                )}
              </Box>

              <Box>
                <Typography sx={labelStyle}>Department</Typography>
                <Select fullWidth size="small" value={createData.department_name}
                  onChange={(e) => setCreateData(prev => ({ ...prev, department_name: e.target.value.toUpperCase(), category: "", issue_type: "" }))}
                  displayEmpty sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {departments.map(d => <MenuItem key={d.id} value={d.department_name} sx={{ fontSize: '13px' }}>{d.department_name}</MenuItem>)}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Category</Typography>
                <Select fullWidth size="small" value={createData.category || ""}
                  onChange={(e) => setCreateData(prev => ({ ...prev, category: e.target.value.toUpperCase(), issue_type: "" }))}
                  displayEmpty sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {categories.map(c => <MenuItem key={c.id} value={c.category_name} sx={{ fontSize: '13px' }}>{c.category_name}</MenuItem>)}
                </Select>
              </Box>

              {isSuperAdmin && (
                <Box>
                  <Typography sx={labelStyle}>Issue Type</Typography>
                  <Select fullWidth size="small" value={createData.issue_type || ""}
                    onChange={(e) => setCreateData(prev => ({ ...prev, issue_type: e.target.value.toUpperCase() }))}
                    displayEmpty sx={darkField}
                    MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                    <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                    {issueTypes.map(it => <MenuItem key={it.id} value={it.name} sx={{ fontSize: '13px' }}>{it.name}</MenuItem>)}
                  </Select>
                </Box>
              )}
            </Box>

            {/* Form Right Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Date</Typography>
                <TextField fullWidth size="small" type="date" value={createData.date}
                  onChange={(e) => setCreateData(prev => ({ ...prev, date: e.target.value }))}
                  sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Remarks</Typography>
                <TextField fullWidth size="small" multiline rows={5} value={createData.remark}
                  onChange={(e) => setCreateData(prev => ({ ...prev, remark: e.target.value }))}
                  sx={{ ...darkField, height: 'auto', '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: 'auto', py: 0.5 } }} />
              </Box>
            </Box>
          </Box>

          {/* Buttons */}
          <Box sx={{ mt: 2, mb: 0.5, display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Button onClick={() => navigate("/room-master")}
              sx={{ ...glassBtn('#ff0000', '34px'), minWidth: '120px' }}>
              Close
            </Button>
            <Button onClick={handleCreateSubmit} disabled={loading}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : "Save"}
            </Button>
          </Box>
        </Box>
      </Box>

      {/* RIGHT SECTION - MAINTENANCE LIST */}
      <Box sx={{ flexGrow: 1, width: { xs: '100%', md: 'auto' }, minWidth: { xs: '100%', md: '380px' }, maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Maintenance History</Typography>
        </Box>

        <Box sx={{ p: 0 }}>
          <TableContainer sx={{ minHeight: '300px', bgcolor: 'transparent', overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Room</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Dept</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Category</TableCell>
                  {isSuperAdmin && (
                    <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Issue</TableCell>
                  )}
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Status</TableCell>
                  <TableCell sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {maintenanceList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuperAdmin ? 6 : 5} align="center" sx={{ color: '#8899bb', py: 4, fontSize: '12px', borderBottom: 'none' }}>
                      No Maintenance Records Found
                    </TableCell>
                  </TableRow>
                ) : (
                  maintenanceList.map((row) => (
                    <TableRow key={row.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}>
                      <TableCell sx={{ color: '#ffffff', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.room_number}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.department_name}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.category}</TableCell>
                      {isSuperAdmin && (
                        <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.issue_type || "-"}</TableCell>
                      )}
                      <TableCell sx={{ color: '#f5a623', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.status}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '11px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.created_at ? dayjs(row.created_at).format("DD-MM-YYYY") : "-"}</TableCell>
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
