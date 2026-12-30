import { useState, useEffect } from "react";
import { 
  Box, Typography, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Paper, 
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Grid,
  FormControl, InputLabel, Select, MenuItem
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

export default function AdditionalServicesMaster() {
  const [services, setServices] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [open, setOpen] = useState(false);
  const [serviceName, setServiceName] = useState("");
  const [amount, setAmount] = useState("");
  const [calculationType, setCalculationType] = useState("");
  const [accountName, setAccountName] = useState("");
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchServices();
    fetchAccounts();
  }, []);

  const fetchServices = async () => {
    try {
      const res = await api.get("api/additional-services");
      if (res && res.data) {
        setServices(res.data.data || res.data || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchAccounts = async () => {
    try {
      const res = await api.get("api/account-names");
      const data = res?.data?.data || res?.data || [];
      setAccounts(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (item = null) => {
    if (item) {
      setEditId(item.id);
      setServiceName(item.service_name || "");
      setAmount(item.amount || "");
      setCalculationType(item.calculation_type || "");
      setAccountName(item.account_name || "");
    } else {
      setEditId(null);
      setServiceName("");
      setAmount("");
      setCalculationType("");
      setAccountName("");
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setServiceName("");
    setAmount("");
    setCalculationType("");
    setAccountName("");
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (
      !serviceName.trim() || 
      amount === "" || 
      amount === null || 
      !calculationType || 
      !accountName
    ) {
      toast.error("Please fill and select all fields!");
      return;
    }

    const payload = { 
      service_name: serviceName,
      amount: Number(amount),
      calculation_type: calculationType,
      account_name: accountName
    };

    try {
      if (editId) {
        const resPut = await api.put(`api/additional-services/${editId}`, payload);
        if(!resPut) return;
        toast.success("Additional Service updated successfully");
      } else {
        const resPost = await api.post("api/additional-services", payload);
        if(!resPost) return;
        toast.success("Additional Service added successfully");
      }
      handleClose();
      fetchServices();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this service?")) {
      try {
        const resDel = await api.delete(`api/additional-services/${id}`);
        if(!resDel) return;
        toast.success("Service deleted successfully");
        fetchServices();
      } catch (error) {
        console.error(error);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Additional Services</Typography>
        <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
          + Add New Service
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: '1px solid #3a4a6b' }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Service Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Amount</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Calculation Type</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Account Name</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {services.length > 0 ? (
              services.map((row) => (
                <TableRow key={row.id} hover sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}>
                  <TableCell sx={{ color: "white" }}>{row.id}</TableCell>
                  <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.service_name}</TableCell>
                  <TableCell sx={{ color: "white" }}>{row.amount}</TableCell>
                  <TableCell sx={{ color: "white" }}>{row.calculation_type || "-"}</TableCell>
                  <TableCell sx={{ color: "white" }}>{row.account_name || "-"}</TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="text" sx={{ color: '#4B90FC', mr: 1 }} onClick={() => handleOpen(row)}>
                      Edit
                    </Button>
                    <Button size="small" variant="text" sx={{ color: '#ff4d4d' }} onClick={() => handleDelete(row.id)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 3, color: "#8faac8" }}>No Additional Services Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>{editId ? "Edit Additional Service" : "Add Additional Service"}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, mt: 1 }}>
            {/* Row 1: Service Name & Amount */}
            <Box sx={{ display: "flex", gap: 2 }}>
              <Box sx={{ flex: 1 }}>
                <TextField
                  autoFocus
                  label="Service Name (e.g., Extra AC)"
                  type="text"
                  fullWidth
                  variant="outlined"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                />
              </Box>
              <Box sx={{ flex: 1 }}>
                <TextField
                  label="Amount"
                  type="number"
                  fullWidth
                  variant="outlined"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Box>
            </Box>

            {/* Row 2: Calculation Type & Account Name */}
            <Box sx={{ display: "flex", gap: 2 }}>
              <Box sx={{ flex: 1 }}>
                <FormControl fullWidth variant="outlined">
                  <InputLabel>Calculation Type</InputLabel>
                  <Select
                    value={calculationType || ""}
                    onChange={(e) => setCalculationType(e.target.value)}
                    label="Calculation Type"
                  >
                    <MenuItem value="CALCULATE PER NIGHT">Calculate Per Night</MenuItem>
                    <MenuItem value="NONE">None</MenuItem>
                  </Select>
                </FormControl>
              </Box>
              <Box sx={{ flex: 1 }}>
                <FormControl fullWidth variant="outlined">
                  <InputLabel>Account Name</InputLabel>
                  <Select
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    label="Account Name"
                  >
                    <MenuItem value=""><em>None</em></MenuItem>
                    {accounts.map(acc => (
                      <MenuItem key={acc.id} value={acc.account_name}>{acc.account_name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            </Box>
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
