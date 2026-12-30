import { useState, useEffect } from "react";
import { 
  Box, Typography, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Paper, 
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  FormControlLabel, Checkbox, MenuItem, Select, FormControl, InputLabel
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

export default function SimpleCompaniesMaster() {
  const [companies, setCompanies] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    company_name: "",
    invoice_generate: false,
    account_name: ""
  });
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchCompanies();
    fetchAccounts();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await api.get("api/companies");
      const data = res?.data?.data || res?.data || [];
      setCompanies(data);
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

  const handleOpen = (comp = null) => {
    if (comp) {
      setEditId(comp.id);
      setFormData({
        company_name: comp.company_name || "",
        invoice_generate: comp.invoice_generate === true || comp.invoice_generate === 1 || comp.invoice_generate === "true",
        account_name: comp.account_name || ""
      });
    } else {
      setEditId(null);
      setFormData({
        company_name: "",
        invoice_generate: false,
        account_name: ""
      });
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!formData.company_name.trim()) {
      toast.error("Company Name is required");
      return;
    }

    if (!formData.account_name) {
      toast.error("select account name");
      return;
    }

    try {
      if (editId) {
        await api.put(`api/companies/${editId}`, formData);
        toast.success("Company updated successfully");
      } else {
        await api.post("api/companies", formData);
        toast.success("Company added successfully");
      }
      handleClose();
      fetchCompanies();
    } catch (error) {
      console.error(error);
      toast.error("Action failed");
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this company?")) {
      try {
        await api.delete(`api/companies/${id}`);
        toast.success("Company deleted successfully");
        fetchCompanies();
      } catch (error) {
        console.error(error);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Company Names Master</Typography>
        <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
          + Add New Company
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: '1px solid #3a4a6b' }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Company Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Invoice Gen</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Account Name</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {companies.length > 0 ? (
              companies.map((row) => (
                <TableRow key={row.id} hover sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}>
                  <TableCell sx={{ color: "white" }}>{row.id}</TableCell>
                  <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.company_name}</TableCell>
                  <TableCell sx={{ color: row.invoice_generate ? "#4caf50" : "#f44336" }}>
                    {row.invoice_generate ? "YES" : "NO"}
                  </TableCell>
                  <TableCell sx={{ color: "white" }}>{row.account_name || "---"}</TableCell>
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
                <TableCell colSpan={5} align="center" sx={{ py: 3, color: "#8faac8" }}>No Companies Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 2, bgcolor: "#0e1729", color: "white", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ borderBottom: "1px solid #3a4a6b" }}>{editId ? "Edit Company" : "Add Company"}</DialogTitle>
        <DialogContent dividers sx={{ borderColor: "#3a4a6b" }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
            <TextField
              label="Company Name"
              fullWidth
              variant="outlined"
              placeholder="e.g. GOIBIBO, OYO"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              sx={{ 
                input: { color: 'white' },
                label: { color: '#8faac8' },
                '& .MuiOutlinedInput-root': {
                  '& fieldset': { borderColor: '#3a4a6b' },
                  '&:hover fieldset': { borderColor: '#4B90FC' },
                }
              }}
            />

            <FormControlLabel
              control={
                <Checkbox 
                  checked={formData.invoice_generate} 
                  onChange={(e) => setFormData({ ...formData, invoice_generate: e.target.checked })} 
                  sx={{ color: '#3a4a6b', '&.Mui-checked': { color: '#4B90FC' } }}
                />
              }
              label={<Typography sx={{ color: '#8faac8' }}>Generate Invoice</Typography>}
            />

            <FormControl fullWidth variant="outlined" sx={{ 
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#3a4a6b' },
                '&:hover fieldset': { borderColor: '#4B90FC' },
                color: 'white'
              },
              '& .MuiInputLabel-root': { color: '#8faac8' },
              '& .MuiSelect-icon': { color: 'white' }
            }}>
              <InputLabel>Account Name</InputLabel>
              <Select
                label="Account Name"
                value={formData.account_name}
                onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                MenuProps={{ PaperProps: { sx: { bgcolor: '#0e1729', color: 'white' } } }}
              >
                <MenuItem value=""><em>None</em></MenuItem>
                {accounts.map(acc => (
                  <MenuItem key={acc.id} value={acc.account_name}>{acc.account_name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: "1px solid #3a4a6b" }}>
          <Button onClick={handleClose} sx={{ color: "#8faac8" }}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary" sx={{ px: 4, borderRadius: 2 }}>
            {editId ? "Update" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

