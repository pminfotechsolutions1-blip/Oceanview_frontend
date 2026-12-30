import React, { useState, useEffect } from "react";
import {
  Box, Typography, TextField, Button, Select, MenuItem,
  Paper, Grid, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, CircularProgress
} from "@mui/material";
import { Edit, Delete, VpnKey, PersonAdd } from "@mui/icons-material";
import { toast } from "react-toastify";
import API from "../API/API";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

const fieldStyle = {
  bgcolor: "#0e1729",
  borderRadius: '4px',
  border: '1px solid #3a4a6b',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '& .MuiOutlinedInput-root': { color: '#e0e6f0', height: '36px', fontSize: '13px' },
  // show exactly what is typed (the app theme / index.css make every input uppercase)
  '& .MuiInputBase-input': { padding: '8px 12px', color: '#e0e6f0', textTransform: 'none !important' },
  '& .MuiSelect-select': { padding: '8px 12px !important' },
  '& .MuiSvgIcon-root': { color: '#8899bb' },
};

const labelStyle = {
  color: '#8faac8',
  fontSize: '12px',
  fontWeight: '600',
  mb: 0.5,
  display: 'block',
  textTransform: 'uppercase'
};

const INITIAL_FORM = {
  username: "",
  name: "",
  email: "",
  phone_number: "",
  password: "",
  password_confirmation: "",
  role: ""
};


const ROLES = ["superadmin", "admin", "user"];


export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [passData, setPassData] = useState({ password: "", password_confirmation: "" });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get("api/users");
      setUsers(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch users");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleOpen = (user = null) => {
    if (user) {
      setEditUser(user);
      setFormData({
        username: user.username,
        name: user.name,
        email: user.email,
        phone_number: user.phone_number,
        role: user.role,
        password: user.plain_password || user.password || "",
        password_confirmation: user.plain_password || user.password || ""
      });


    } else {
      setEditUser(null);
      setFormData(INITIAL_FORM);
    }
    setOpen(true);
  };

  const handleSave = async () => {
    if (!formData.username || !formData.name) {
      toast.error("Username and Name are required");
      return;
    }

    const targetRole = (formData.role || "").toLowerCase();
    const existingUserRoleCount = users.filter(
      (u) => u.role?.toLowerCase() === "user" && u.id !== editUser?.id
    ).length;

    if (targetRole === "user" && existingUserRoleCount >= 5) {
      toast.error("Maximum 5 'user' role users allowed. Please delete an existing user first.");
      return;
    }

    setLoading(true);
    try {
      if (editUser) {
        // Update user (role/name/etc.)
        await api.put(`api/users/${editUser.id}`, {
          username: formData.username,
          name: formData.name,
          email: formData.email,
          phone_number: formData.phone_number,
          role: formData.role.toLowerCase(),
          password: formData.password,
          password_confirmation: formData.password_confirmation
        });

        toast.success("User updated successfully");
      } else {
        // Create user
        if (!formData.password) {
          toast.error("Password is required for new user");
          setLoading(false);
          return;
        }
        await api.post("api/register", {
          ...formData,
          role: formData.role.toLowerCase()
        });

        toast.success("User created successfully");
      }
      setOpen(false);
      fetchUsers();
    } catch (e) {
      toast.error(e.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!await appConfirm("Are you sure you want to delete this user?")) return;
    setLoading(true);
    try {
      await api.delete(`api/users/${id}`);
      toast.success("User deleted successfully");
      fetchUsers();
    } catch (e) {
      toast.error("Failed to delete user");
    } finally {
      setLoading(false);
    }
  };

  const handlePassChange = async () => {
    if (!passData.password || passData.password !== passData.password_confirmation) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await api.put(`api/users/${editUser.id}`, passData);
      toast.success("Password changed successfully");
      setPassOpen(false);
    } catch (e) {
      toast.error("Failed to change password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 4, bgcolor: '#0b1120', minHeight: 'calc(100vh - 70px)' }}>
      <Paper sx={{ bgcolor: '#0e1729', p: 3, borderRadius: '8px', border: '1px solid #253050' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" sx={{ color: '#fff', fontWeight: 'bold' }}>User Management</Typography>
          <Button
            variant="contained"
            startIcon={<PersonAdd />}
            onClick={() => handleOpen()}
            sx={{ bgcolor: '#4B90FC', '&:hover': { bgcolor: '#3a7ae0' } }}
          >
            Add New User
          </Button>
        </Box>

        <TableContainer sx={{ maxHeight: '70vh' }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                {["Username", "Name", "Email", "Phone", "Role", "Actions"].map((h) => (
                  <TableCell key={h} sx={{ bgcolor: '#1a2639', color: '#8faac8', fontWeight: 'bold', borderBottom: '1px solid #253050', py: 1.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && users.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center" sx={{ py: 5 }}><CircularProgress /></TableCell></TableRow>
              ) : (
                users.filter(u => u.role).map((user) => (

                  <TableRow key={user.id} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                    <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1e2639' }}>{user.username}</TableCell>
                    <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1e2639' }}>{user.name}</TableCell>
                    <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1e2639' }}>{user.email}</TableCell>
                    <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1e2639' }}>{user.phone_number}</TableCell>
                    <TableCell sx={{ color: '#4B90FC', borderBottom: '1px solid #1e2639', fontWeight: 'bold' }}>{user.role?.toLowerCase()}</TableCell>

                    <TableCell sx={{ color: '#e0e6f0', borderBottom: '1px solid #1e2639' }}>
                      <IconButton size="small" onClick={() => handleOpen(user)} sx={{ color: '#4B90FC' }}><Edit fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => { setEditUser(user); setPassOpen(true); }} sx={{ color: '#f59e0b' }}><VpnKey fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handleDelete(user.id)} sx={{ color: '#ef4444' }}><Delete fontSize="small" /></IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* User Form Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} PaperProps={{ sx: { bgcolor: '#0e1729', color: '#fff', minWidth: '450px' } }}>
        <DialogTitle sx={{ borderBottom: '1px solid #253050' }}>{editUser ? "Edit User" : "Create New User"}</DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Username</Typography>
              <TextField fullWidth name="username" value={formData.username} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Full Name</Typography>
              <TextField fullWidth name="name" value={formData.name} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Email</Typography>
              <TextField fullWidth name="email" value={formData.email} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Phone Number</Typography>
              <TextField fullWidth name="phone_number" value={formData.phone_number} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Role</Typography>
              <Select fullWidth name="role" value={formData.role ? formData.role.toLowerCase() : ""} onChange={handleInputChange} sx={fieldStyle} displayEmpty>
                <MenuItem value="" disabled>Select Role</MenuItem>
                {ROLES.map(r => (
                  <MenuItem key={r} value={r}>{r}</MenuItem>
                ))}
              </Select>
              {formData.role?.toLowerCase() === "user" &&
                users.filter(u => u.role?.toLowerCase() === "user" && u.id !== editUser?.id).length >= 5 && (
                  <Typography sx={{ color: '#ef4444', fontSize: '11px', mt: 0.5, fontWeight: 'bold' }}>
                    * Maximum 5 users with 'user' role are allowed. Please delete an existing user first.
                  </Typography>
                )
              }
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Password</Typography>
              <TextField fullWidth name="password" value={formData.password} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>
            <Grid item xs={12}>
              <Typography sx={labelStyle}>Confirm Password</Typography>
              <TextField fullWidth name="password_confirmation" value={formData.password_confirmation} onChange={handleInputChange} sx={fieldStyle} />
            </Grid>


          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3, borderTop: '1px solid #253050' }}>
          <Button onClick={() => setOpen(false)} sx={{ color: '#8899bb' }}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={loading} sx={{ bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' } }}>
            {loading ? <CircularProgress size={24} /> : (editUser ? "Update" : "Create")}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Password Dialog */}
      <Dialog open={passOpen} onClose={() => setPassOpen(false)} PaperProps={{ sx: { bgcolor: '#0e1729', color: '#fff', minWidth: '400px' } }}>
        <DialogTitle sx={{ borderBottom: '1px solid #253050' }}>Change Password for {editUser?.username}</DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Box sx={{ mb: 2 }}>
            <Typography sx={labelStyle}>New Password</Typography>
            <TextField fullWidth value={passData.password} onChange={(e) => setPassData({ ...passData, password: e.target.value })} sx={fieldStyle} />
          </Box>
          <Box>
            <Typography sx={labelStyle}>Confirm New Password</Typography>
            <TextField fullWidth value={passData.password_confirmation} onChange={(e) => setPassData({ ...passData, password_confirmation: e.target.value })} sx={fieldStyle} />
          </Box>

        </DialogContent>
        <DialogActions sx={{ p: 3, borderTop: '1px solid #253050' }}>
          <Button onClick={() => setPassOpen(false)} sx={{ color: '#8899bb' }}>Cancel</Button>
          <Button onClick={handlePassChange} variant="contained" disabled={loading} sx={{ bgcolor: '#f59e0b', '&:hover': { bgcolor: '#d97706' } }}>
            {loading ? <CircularProgress size={24} /> : "Change Password"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
