import { useState, useEffect } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

// Attendance master: employee types (FRONT OFFICE, HOUSE KEEPING, SERVICE BOY ...)
export default function EmployeeTypesMaster() {
  const role = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "");
  const isAdmin = role === "admin" || role === "superadmin";

  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [typeName, setTypeName] = useState("");
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchRows();
  }, []);

  const fetchRows = async () => {
    try {
      const res = await api.get("api/employee-types");
      setRows(res?.data?.data || res?.data || []);
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (row = null) => {
    setEditId(row ? row.id : null);
    setTypeName(row ? row.type_name || "" : "");
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setTypeName("");
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!typeName.trim()) {
      toast.error("Please enter employee type!");
      return;
    }
    const payload = { type_name: typeName.trim().toUpperCase() };
    try {
      if (editId) {
        const res = await api.put(`api/employee-types/${editId}`, payload);
        if (!res) return;
        toast.success("Employee type updated successfully");
      } else {
        const res = await api.post("api/employee-types", payload);
        if (!res) return;
        toast.success("Employee type added successfully");
      }
      handleClose();
      fetchRows();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    if (!await appConfirm("Are you sure you want to delete this employee type?")) return;
    try {
      const res = await api.delete(`api/employee-types/${id}`);
      if (!res) return;
      toast.success("Employee type deleted successfully");
      fetchRows();
    } catch (error) {
      console.error(error);
    }
  };

  const head = { color: "#8faac8", fontWeight: "bold" };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Employee Types</Typography>
        {isAdmin && (
          <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
            + Add Employee Type
          </Button>
        )}
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={head}>S.NO</TableCell>
              <TableCell sx={head}>Employee Type</TableCell>
              {isAdmin && <TableCell align="right" sx={head}>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <TableRow key={row.id} hover>
                  <TableCell sx={{ color: "white" }}>{idx + 1}</TableCell>
                  <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.type_name}</TableCell>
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
                <TableCell colSpan={isAdmin ? 3 : 2} align="center" sx={{ py: 3, color: "#8faac8" }}>No Employee Types Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
        <DialogTitle>{editId ? "Edit Employee Type" : "Add Employee Type"}</DialogTitle>
        <DialogContent dividers>
          <TextField
            autoFocus
            label="Employee Type (e.g., FRONT OFFICE)"
            fullWidth
            variant="outlined"
            value={typeName}
            onChange={(e) => setTypeName(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            sx={{ mt: 1 }}
          />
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
