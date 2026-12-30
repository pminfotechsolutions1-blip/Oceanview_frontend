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
import { appConfirm } from "../components/common/ConfirmDialog";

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

const INITIAL_UPDATE = {
  id: null,
  room_number: "",
  date: dayjs().format("YYYY-MM-DD"),
  department_name: "",
  category: "",
  issue_type: "",
  remark: "",
  status: "IN PROGRESS",
  amount: "",
  payment_mode: "",
  payment_remarks: "",
  shift_to: "",
  current_condition: "",
  user_name: "",
  issue_time: ""
};

export default function UpdateRoomMaintenance() {
  const navigate = useNavigate();
  const location = useLocation();
  const [updLoading, setUpdLoading] = useState(false);
  const [delLoading, setDelLoading] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [categoriesUpd, setCategoriesUpd] = useState([]);
  const [issueTypesUpd, setIssueTypesUpd] = useState([]);
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [updateData, setUpdateData] = useState(INITIAL_UPDATE);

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
      setUpdateData(prev => ({ ...prev, room_number: num }));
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

  useEffect(() => {
    if (updateData.department_name) {
      const dept = departments.find(d => d.department_name === updateData.department_name);
      setCategoriesUpd(dept ? allCategories.filter(c => c.department_id === dept.id) : []);
    }
  }, [updateData.department_name, departments, allCategories]);

  useEffect(() => {
    const fetchIssueTypes = async () => {
      const deptId = departments.find(d => d.department_name === updateData.department_name)?.id;
      const catId = categoriesUpd.find(c => c.category_name === updateData.category)?.id;
      if (deptId && catId) {
        try {
          const res = await api.get(`api/issue-types/filter?department_id=${deptId}&category_id=${catId}`);
          setIssueTypesUpd(res?.data?.data || res?.data || []);
        } catch (e) { setIssueTypesUpd([]); }
      } else { setIssueTypesUpd([]); }
    };
    fetchIssueTypes();
  }, [updateData.department_name, updateData.category, departments, categoriesUpd]);

  const handleUpdateSubmit = async () => {
    if (!updateData.id) { toast.warning("Select a record from the table below"); return; }
    setUpdLoading(true);
    try {
      await api.put(`api/maintenances/${updateData.id}`, updateData);
      toast.success("Maintenance Updated Successfully");
      fetchMaintenanceList(updateData.room_number);
      setUpdateData(prev => ({ ...INITIAL_UPDATE, room_number: prev.room_number }));
    } catch (e) { toast.error("Failed to update"); }
    finally { setUpdLoading(false); }
  };

  const handleDeleteSubmit = async () => {
    if (!updateData.id) return;
    if (await appConfirm("Are you sure you want to delete this maintenance record?")) {
      setDelLoading(true);
      try {
        await api.delete(`api/maintenances/${updateData.id}`);
        toast.success("Maintenance Record Deleted Successfully");
        fetchMaintenanceList(updateData.room_number);
        setUpdateData(prev => ({ ...INITIAL_UPDATE, room_number: prev.room_number }));
      } catch (e) {
        toast.error(e.response?.data?.message || "Failed to delete record");
      } finally { setDelLoading(false); }
    }
  };

  const handleEditClick = (record) => {
    setUpdateData({
      id: record.id,
      room_number: record.room_number || "",
      date: record.date || dayjs().format("YYYY-MM-DD"),
      department_name: record.department_name || "",
      category: record.category || "",
      issue_type: record.issue_type || "",
      remark: record.remark || "",
      status: record.status || "IN PROGRESS",
      amount: record.amount || "",
      payment_mode: record.payment_mode || "",
      payment_remarks: record.payment_remarks || "",
      shift_to: record.shift_to || "",
      current_condition: record.current_condition || "",
      user_name: record.user_name || "",
      issue_time: record.issue_time || ""
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'center', gap: 1, py: 1, px: { xs: 1, sm: 2, lg: 'max(16px, calc((100% - 1600px) / 2))' }, bgcolor: '#0E1729', minHeight: 'calc(100vh - 50px)', alignItems: { xs: 'stretch', md: 'flex-start' } }}>

      {/* LEFT SECTION - FORM */}
      <Box sx={{ width: { xs: '100%', md: '480px' }, maxWidth: '100%', flexShrink: 0, bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Update Room Maintenance</Typography>
        </Box>

        <Box sx={{ px: 2, pt: 1, pb: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>

            {/* Form Left Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Room No</Typography>
                <TextField fullWidth size="small" value={updateData.room_number || "---"} disabled
                  sx={{ ...darkField, '& .MuiInputBase-input.Mui-disabled': { color: '#ffffff !important', WebkitTextFillColor: '#ffffff !important', fontWeight: '500' } }} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Trans. Date</Typography>
                <TextField fullWidth size="small" type="date" value={updateData.date}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, date: e.target.value }))} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Department</Typography>
                <Select fullWidth size="small" value={updateData.department_name}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, department_name: e.target.value.toUpperCase(), category: "", issue_type: "" }))}
                  displayEmpty sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {departments.map(d => <MenuItem key={d.id} value={d.department_name} sx={{ fontSize: '13px' }}>{d.department_name}</MenuItem>)}
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Category</Typography>
                <Select fullWidth size="small" value={updateData.category || ""}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, category: e.target.value.toUpperCase(), issue_type: "" }))}
                  displayEmpty sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" disabled sx={{ fontSize: '13px' }}><em>-- Select --</em></MenuItem>
                  {categoriesUpd.map(c => <MenuItem key={c.id} value={c.category_name} sx={{ fontSize: '13px' }}>{c.category_name}</MenuItem>)}
                </Select>
              </Box>

              {isSuperAdmin && (
                <Box>
                  <Typography sx={labelStyle}>Issue Type</Typography>
                  <Select fullWidth size="small" value={updateData.issue_type || ""}
                    onChange={(e) => setUpdateData(prev => ({ ...prev, issue_type: e.target.value.toUpperCase() }))}
                    displayEmpty sx={darkField}
                    MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                    <MenuItem value="" sx={{ fontSize: '13px' }}><em>SELECT</em></MenuItem>
                    {issueTypesUpd.map(it => <MenuItem key={it.id} value={it.name} sx={{ fontSize: '13px' }}>{it.name}</MenuItem>)}
                  </Select>
                </Box>
              )}

              <Box>
                <Typography sx={labelStyle}>Issue Remarks</Typography>
                <TextField fullWidth size="small" multiline rows={3} value={updateData.remark}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, remark: e.target.value }))}
                  sx={{ ...darkField, height: 'auto', '& .MuiOutlinedInput-root': { ...darkField['& .MuiOutlinedInput-root'], height: 'auto', py: 0.5 } }} />
              </Box>
            </Box>

            {/* Form Right Column */}
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.8, width: '100%' }}>
              <Box>
                <Typography sx={labelStyle}>Status</Typography>
                <Select fullWidth size="small" value={updateData.status}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, status: e.target.value.toUpperCase() }))}
                  sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="MAINTENANCE" sx={{ fontSize: '13px' }}>MAINTENANCE</MenuItem>
                  <MenuItem value="BLOCK" sx={{ fontSize: '13px' }}>BLOCK</MenuItem>
                  <MenuItem value="IN PROGRESS AVAILABLE" sx={{ fontSize: '13px' }}>IN PROGRESS AVAILABLE</MenuItem>
                  <MenuItem value="CLEARED" sx={{ fontSize: '13px' }}>CLEARED</MenuItem>
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Amount</Typography>
                <TextField fullWidth size="small" type="number" value={updateData.amount}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, amount: e.target.value }))} sx={darkField} />
              </Box>

              <Box>
                <Typography sx={labelStyle}>Payment Mode</Typography>
                <Select fullWidth size="small" value={updateData.payment_mode}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, payment_mode: e.target.value.toUpperCase() }))}
                  displayEmpty sx={darkField}
                  MenuProps={{ PaperProps: { sx: { bgcolor: '#223344', color: '#fff', borderRadius: '0px' } } }}>
                  <MenuItem value="" sx={{ fontSize: '13px' }}><em>SELECT</em></MenuItem>
                  <MenuItem value="CASH" sx={{ fontSize: '13px' }}>CASH</MenuItem>
                  <MenuItem value="UPI" sx={{ fontSize: '13px' }}>UPI</MenuItem>
                  <MenuItem value="CARD" sx={{ fontSize: '13px' }}>CARD</MenuItem>
                </Select>
              </Box>

              <Box>
                <Typography sx={labelStyle}>Pay Remarks</Typography>
                <TextField fullWidth size="small" multiline rows={3} value={updateData.payment_remarks}
                  onChange={(e) => setUpdateData(prev => ({ ...prev, payment_remarks: e.target.value }))}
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
            {updateData.id && (
              <Button onClick={handleDeleteSubmit} disabled={delLoading}
                sx={{ ...glassBtn('#b23b3b', '34px'), minWidth: '120px' }}>
                {delLoading ? <CircularProgress size={20} color="inherit" /> : "Delete"}
              </Button>
            )}
            <Button onClick={handleUpdateSubmit} disabled={updLoading}
              sx={{ ...glassBtn('#00be0d', '34px'), minWidth: '120px' }}>
              {updLoading ? <CircularProgress size={20} color="inherit" /> : "Update"}
            </Button>
          </Box>
        </Box>
      </Box>

      {/* RIGHT SECTION - MAINTENANCE LIST TABLE */}
      <Box sx={{ flexGrow: 1, width: { xs: '100%', md: 'auto' }, minWidth: { xs: '100%', md: '400px' }, maxWidth: '100%', bgcolor: PANEL_BG, color: '#e0e6f0', border: PANEL_BORDER, borderRadius: '0px', overflow: 'hidden', boxSizing: 'border-box' }}>
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#ffffff', fontSize: '15px', fontWeight: '500' }}>Maintenance Records</Typography>
        </Box>

        <Box sx={{ p: 0 }}>
          <TableContainer sx={{ minHeight: '300px', bgcolor: 'transparent', maxHeight: '500px' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {['Room', 'Dept', 'Category', ...(isSuperAdmin ? ['Issue'] : []), 'Status', 'Amount', 'Date', 'Action'].map(h => (
                    <TableCell key={h} sx={{ bgcolor: '#0f2133', color: '#b5d3e3', fontWeight: 'normal', fontSize: '12px', py: 0, height: '32px', boxSizing: 'border-box', borderBottom: '1px solid #2a5566', whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {maintenanceList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuperAdmin ? 8 : 7} align="center" sx={{ color: '#8899bb', py: 4, fontSize: '12px', borderBottom: 'none' }}>
                      No Maintenance Records Found
                    </TableCell>
                  </TableRow>
                ) : (
                  maintenanceList.map((row) => (
                    <TableRow key={row.id}
                      onClick={() => handleEditClick(row)}
                      sx={{ cursor: 'pointer', bgcolor: updateData.id === row.id ? 'rgba(44,141,141,0.15)' : 'transparent', '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}>
                      <TableCell sx={{ color: '#ffffff', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.room_number}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.department_name}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.category}</TableCell>
                      {isSuperAdmin && (
                        <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.issue_type || "-"}</TableCell>
                      )}
                      <TableCell sx={{ color: '#f5a623', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>{row.status}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '12px', borderBottom: '1px solid #1c3346', py: 1 }}>₹{row.amount || "0"}</TableCell>
                      <TableCell sx={{ color: '#8faac8', fontSize: '11px', borderBottom: '1px solid #1c3346', py: 1, whiteSpace: 'nowrap' }}>
                        {row.date ? dayjs(row.date).format("DD-MM-YYYY") : "-"}
                      </TableCell>
                      <TableCell sx={{ borderBottom: '1px solid #1c3346', py: 1, textAlign: 'center' }}>
                        <Button size="small"
                          sx={{ color: '#4B90FC', fontSize: '10px', minWidth: 'auto', p: '2px 8px', border: '1px solid #4B90FC', borderRadius: '2px', '&:hover': { bgcolor: 'rgba(75,144,252,0.1)' } }}>
                          Select
                        </Button>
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
