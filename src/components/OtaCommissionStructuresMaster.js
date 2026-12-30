import { useState, useEffect } from "react";
import { 
  Box, Typography, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Paper, 
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid, Checkbox
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

export default function OtaCommissionStructuresMaster() {
  const [structures, setStructures] = useState([]);
  const [open, setOpen] = useState(false);
  const [commissionName, setCommissionName] = useState("");
  const [commissionValue, setCommissionValue] = useState("");
  const [isTax, setIsTax] = useState(false);
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchStructures();
  }, []);

  const fetchStructures = async () => {
    try {
      const res = await api.get("api/ota-commission-structures");
      if (res && res.data) {
        setStructures(res.data.data || res.data || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (item = null) => {
    if (item) {
      setEditId(item.id);
      setCommissionName(item.name || "");
      setCommissionValue(item.value || "");
      setIsTax(item.is_tax === 1 || item.is_tax === true);
    } else {
      setEditId(null);
      setCommissionName("");
      setCommissionValue("");
      setIsTax(false);
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setCommissionName("");
    setCommissionValue("");
    setIsTax(false);
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!commissionName.trim()) {
      toast.error("Commission Name is required");
      return;
    }

    const payload = { 
      name: commissionName,
      value: commissionValue,
      is_tax: isTax ? 1 : 0
    };

    try {
      if (editId) {
        const resPut = await api.put(`api/ota-commission-structures/${editId}`, payload);
        if(!resPut) return;
        toast.success("OTA Commission Structure updated successfully");
      } else {
        const resPost = await api.post("api/ota-commission-structures", payload);
        if(!resPost) return;
        toast.success("OTA Commission Structure added successfully");
      }
      handleClose();
      fetchStructures();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this OTA commission structure?")) {
      try {
        const resDel = await api.delete(`api/ota-commission-structures/${id}`);
        if(!resDel) return;
        toast.success("Structure deleted successfully");
        fetchStructures();
      } catch (error) {
        console.error(error);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6">OTA Commission Structures</Typography>
        {structures.length < 4 && (
          <Button variant="contained" onClick={() => handleOpen()} color="primary">
            + Add New
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead sx={{ bgcolor: "#f5f5f5" }}>
            <TableRow>
              <TableCell><b>ID</b></TableCell>
              <TableCell><b>Commission Name</b></TableCell>
              <TableCell align="right"><b>Actions</b></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {structures.length > 0 ? (
              structures.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.id}</TableCell>
                  <TableCell>{row.name || "-"}</TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="outlined" color="primary" sx={{ mr: 1 }} onClick={() => handleOpen(row)}>
                      Edit
                    </Button>
                    <Button size="small" variant="outlined" color="error" onClick={() => handleDelete(row.id)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} align="center">No OTA Commission Structures Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>{editId ? "Edit Structure" : "Add Structure"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                autoFocus
                label="Commission Name"
                type="text"
                fullWidth
                variant="outlined"
                value={commissionName}
                onChange={(e) => setCommissionName(e.target.value)}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Default Value (%)"
                type="number"
                fullWidth
                variant="outlined"
                value={commissionValue}
                onChange={(e) => setCommissionValue(e.target.value)}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Checkbox 
                  checked={isTax} 
                  onChange={(e) => setIsTax(e.target.checked)} 
                />
                <Typography>Mark as Tax (Used for calculations)</Typography>
              </Box>
            </Grid>
          </Grid>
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
