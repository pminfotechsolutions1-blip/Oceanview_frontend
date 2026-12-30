import { useState, useEffect } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, MenuItem,
} from "@mui/material";
import API from "../API/API";
import { toast } from "react-toastify";

const api = new API();

// Masters -> Beverages: which UPI account receives the beverages UPI money.
// A change applies only to beverages sold from now on; older sales stay in their own account.
export default function BeveragesMaster() {
  const [accounts, setAccounts] = useState([]);
  const [current, setCurrent] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [accRes, bevRes] = await Promise.all([api.get("api/account-names"), api.get("api/beverage-upi-account")]);
      const acc = accRes?.data?.data || accRes?.data || [];
      setAccounts(Array.isArray(acc) ? acc : []);
      setCurrent(bevRes?.data?.current || "");
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => { load(); }, []);

  const userName = () => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u.name || u.username || u.user_name || "";
    } catch (e) {
      return "";
    }
  };

  const handleOpen = () => {
    const match = accounts.find((a) => (a.account_name || "").trim().toUpperCase() === (current || "").trim().toUpperCase());
    setSelected(match ? match.account_name : "");
    setOpen(true);
  };

  const handleSubmit = async () => {
    if (!selected) {
      toast.error("Select an account");
      return;
    }
    if (selected.trim().toUpperCase() === (current || "").trim().toUpperCase()) {
      setOpen(false);
      return;
    }
    setSaving(true);
    try {
      await api.post("api/beverage-upi-account", { account_name: selected, user_name: userName() });
      toast.success("Beverages UPI account updated");
      setOpen(false);
      load();
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Action failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Beverages Master</Typography>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>ID</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Payment</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Account Name</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow hover sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.05)" } }}>
              <TableCell sx={{ color: "white" }}>1</TableCell>
              <TableCell sx={{ color: "white", fontWeight: "bold" }}>BEVERAGES UPI</TableCell>
              <TableCell sx={{ color: "white", fontWeight: "bold" }}>{current ? `${current} UPI` : "-"}</TableCell>
              <TableCell align="right">
                <Button size="small" variant="text" sx={{ color: "#4B90FC" }} onClick={handleOpen}>
                  Edit
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>

      {/* Edit Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 2, bgcolor: "#0e1729", color: "white", border: "1px solid #3a4a6b" } }}>
        <DialogTitle sx={{ borderBottom: "1px solid #3a4a6b" }}>Edit Beverages UPI Account</DialogTitle>
        <DialogContent dividers sx={{ borderColor: "#3a4a6b" }}>
          <TextField
            select
            margin="dense"
            label="Account Name"
            fullWidth
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            sx={{
              label: { color: "#8faac8" },
              "& .MuiSelect-select": { color: "white" },
              "& .MuiSvgIcon-root": { color: "#8faac8" },
              "& .MuiOutlinedInput-root": {
                "& fieldset": { borderColor: "#3a4a6b" },
                "&:hover fieldset": { borderColor: "#4B90FC" },
              },
            }}
          >
            {accounts.map((a) => (
              <MenuItem key={a.id} value={a.account_name}>{a.account_name} UPI</MenuItem>
            ))}
          </TextField>
          <Typography sx={{ color: "#8faac8", fontSize: "12px", mt: 1 }}>
            Applies to beverages sold from now on. Older beverages stay in their account.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: "1px solid #3a4a6b" }}>
          <Button onClick={() => setOpen(false)} sx={{ color: "#8faac8" }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving} variant="contained" color="primary" sx={{ px: 4, borderRadius: 2 }}>
            Update
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
