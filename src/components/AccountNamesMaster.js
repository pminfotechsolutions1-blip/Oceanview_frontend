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

export default function AccountNamesMaster() {
  const [accounts, setAccounts] = useState([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const res = await api.get("api/account-names");
      const data = res?.data?.data || res?.data || [];
      setAccounts(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (acc = null) => {
    if (acc) {
      setEditId(acc.id);
      setName(acc.account_name);
    } else {
      setEditId(null);
      setName("");
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setName("");
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Account Name is required");
      return;
    }

    try {
      if (editId) {
        await api.put(`api/account-names/${editId}`, { account_name: name });
        toast.success("Account updated successfully");
      } else {
        await api.post("api/account-names", { account_name: name });
        toast.success("Account added successfully");
      }
      handleClose();
      fetchAccounts();
    } catch (error) {
      console.error(error);
      toast.error("Action failed");
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this account?")) {
      try {
        await api.delete(`api/account-names/${id}`);
        toast.success("Account deleted successfully");
        fetchAccounts();
      } catch (error) {
        console.error(error);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Account Names Master</Typography>
        <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
          + Add New Account
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: '1px solid #3a4a6b' }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Account Name</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {accounts.length > 0 ? (
              accounts.map((row) => (
                <TableRow key={row.id} hover sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' } }}>
                  <TableCell sx={{ color: "white" }}>{row.id}</TableCell>
                  <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.account_name}</TableCell>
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
                <TableCell colSpan={3} align="center" sx={{ py: 3, color: "#8faac8" }}>No Accounts Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 2, bgcolor: "#0e1729", color: "white", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ borderBottom: "1px solid #3a4a6b" }}>{editId ? "Edit Account" : "Add Account"}</DialogTitle>
        <DialogContent dividers sx={{ borderColor: "#3a4a6b" }}>
          <TextField
            autoFocus
            margin="dense"
            label="Account Name"
            type="text"
            fullWidth
            variant="outlined"
            placeholder="e.g. OCEAN, LAKSHMI"
            value={name}
            onChange={(e) => setName(e.target.value)}
            sx={{ 
              input: { color: 'white' },
              label: { color: '#8faac8' },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#3a4a6b' },
                '&:hover fieldset': { borderColor: '#4B90FC' },
              }
            }}
          />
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
