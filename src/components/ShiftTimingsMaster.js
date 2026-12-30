import { useState, useEffect } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  MenuItem
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

// Attendance master: shifts (A / B / C ... typed by the admin) per employee type.
// Timings are not kept here; they are set per employee in Employee Details.

const emptyForm = { employee_type_id: "", shift_name: "" };

export default function ShiftTimingsMaster() {
  const role = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");
  const isAdmin = role === "admin" || role === "superadmin";

  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [types, setTypes] = useState([]);

  useEffect(() => {
    fetchRows();
    api.get("api/employee-types")
      .then((res) => setTypes(res?.data?.data || res?.data || []))
      .catch(() => {});
  }, []);

  const fetchRows = async () => {
    try {
      const res = await api.get("api/shift-timings");
      setRows(res?.data?.data || res?.data || []);
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (row = null) => {
    setEditId(row ? row.id : null);
    setForm(row ? {
      employee_type_id: row.employee_type_id || "",
      shift_name: row.shift_name || "",
    } : emptyForm);
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setForm(emptyForm);
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!form.employee_type_id) {
      toast.error("Please select employee type!");
      return;
    }
    if (!form.shift_name.trim()) {
      toast.error("Please enter shift name!");
      return;
    }
    const payload = {
      employee_type_id: form.employee_type_id,
      shift_name: form.shift_name.trim().toUpperCase(),
    };
    try {
      if (editId) {
        const res = await api.put(`api/shift-timings/${editId}`, payload);
        if (!res) return;
        toast.success("Shift updated successfully");
      } else {
        const res = await api.post("api/shift-timings", payload);
        if (!res) return;
        toast.success("Shift added successfully");
      }
      handleClose();
      fetchRows();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    if (!await appConfirm("Are you sure you want to delete this shift?")) return;
    try {
      const res = await api.delete(`api/shift-timings/${id}`);
      if (!res) return;
      toast.success("Shift deleted successfully");
      fetchRows();
    } catch (error) {
      console.error(error);
    }
  };

  const head = { color: "#8faac8", fontWeight: "bold" };
  const cell = { color: "white" };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Shifts (timings are set in Employee Details)</Typography>
        {isAdmin && (
          <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
            + Add New Shift
          </Button>
        )}
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={head}>S.NO</TableCell>
              <TableCell sx={head}>Employee Type</TableCell>
              <TableCell sx={head}>Shift Name</TableCell>
              {isAdmin && <TableCell align="right" sx={head}>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <TableRow key={row.id} hover>
                  <TableCell sx={cell}>{idx + 1}</TableCell>
                  <TableCell sx={{ ...cell, color: row.employee_type_name ? "#00d7d7" : "#ff8a80" }}>
                    {row.employee_type_name || "NOT SET (Edit)"}
                  </TableCell>
                  <TableCell sx={{ ...cell, fontWeight: "bold" }}>{row.shift_name}</TableCell>
                  {isAdmin && (
                    <TableCell align="right">
                      <Button size="small" variant="text" sx={{ color: "#4B90FC", mr: 1 }} onClick={() => handleOpen(row)}>
                        Edit
                      </Button>
                      <Button size="small" variant="text" sx={{ color: "#ff4d4d" }} onClick={() => handleDelete(row.id)}>
                        Delete
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={isAdmin ? 4 : 3} align="center" sx={{ py: 3, color: "#8faac8" }}>No Shifts Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>{editId ? "Edit Shift" : "Add Shift"}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "flex", gap: 2, mt: 1, mb: 2 }}>
            <TextField
              select
              label="Employee Type"
              value={form.employee_type_id}
              onChange={(e) => setForm((f) => ({ ...f, employee_type_id: e.target.value }))}
              sx={{ flex: 3 }}
              helperText={types.length ? "" : "Add types in EMPLOYEE TYPES master first"}
            >
              {types.map((t) => <MenuItem key={t.id} value={t.id}>{t.type_name}</MenuItem>)}
            </TextField>
            <TextField
              label="Shift Name (A / B / C)"
              variant="outlined"
              value={form.shift_name}
              onChange={(e) => setForm((f) => ({ ...f, shift_name: e.target.value.toUpperCase() }))}
              sx={{ flex: 2 }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} color="inherit">Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            {editId ? "Update" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
