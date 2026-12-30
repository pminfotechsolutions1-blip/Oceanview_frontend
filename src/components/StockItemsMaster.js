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

export default function StockItemsMaster() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [editId, setEditId] = useState(null);

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const res = await api.get("api/stock-items");
      if (res && res.data) {
        setItems(res.data.data || res.data || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleOpen = (item = null) => {
    setEditId(item ? item.id : null);
    setItemName(item ? item.item_name || "" : "");
    setPrice(item ? item.price ?? "" : "");
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setItemName("");
    setPrice("");
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!itemName.trim() || price === "" || price === null) {
      toast.error("Please enter item name and price!");
      return;
    }
    if (Number(price) < 0 || isNaN(Number(price))) {
      toast.error("Please enter a valid price!");
      return;
    }

    const payload = { item_name: itemName.trim().toUpperCase(), price: Number(price) };

    try {
      if (editId) {
        const resPut = await api.put(`api/stock-items/${editId}`, payload);
        if (!resPut) return;
        toast.success("Stock item updated successfully");
      } else {
        const resPost = await api.post("api/stock-items", payload);
        if (!resPost) return;
        toast.success("Stock item added successfully");
      }
      handleClose();
      fetchItems();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this item?")) {
      try {
        const resDel = await api.delete(`api/stock-items/${id}`);
        if (!resDel) return;
        toast.success("Stock item deleted successfully");
        fetchItems();
      } catch (error) {
        console.error(error);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Stock Items</Typography>
        <Button variant="contained" onClick={() => handleOpen()} color="primary" sx={{ borderRadius: 2 }}>
          + Add New Item
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, bgcolor: "#0e1729", border: "1px solid #3a4a6b" }}>
        <Table size="small">
          <TableHead sx={{ bgcolor: "#1a253a" }}>
            <TableRow>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>S.NO</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Item Name</TableCell>
              <TableCell sx={{ color: "#8faac8", fontWeight: "bold" }}>Price</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length > 0 ? (
              items.map((row, idx) => (
                <TableRow key={row.id} hover>
                  <TableCell sx={{ color: "white" }}>{idx + 1}</TableCell>
                  <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.item_name}</TableCell>
                  <TableCell sx={{ color: "white" }}>{Number(row.price || 0).toFixed(2)}</TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="text" sx={{ color: "#4B90FC", mr: 1 }} onClick={() => handleOpen(row)}>
                      Edit
                    </Button>
                    <Button size="small" variant="text" sx={{ color: "#ff4d4d" }} onClick={() => handleDelete(row.id)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ py: 3, color: "#8faac8" }}>No Stock Items Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>{editId ? "Edit Stock Item" : "Add Stock Item"}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "flex", gap: 2, mt: 1 }}>
            <Box sx={{ flex: 2 }}>
              <TextField
                autoFocus
                label="Item Name (e.g., WATER BOTTLE 1L)"
                fullWidth
                variant="outlined"
                value={itemName}
                onChange={(e) => setItemName(e.target.value.toUpperCase())}
              />
            </Box>
            <Box sx={{ flex: 1 }}>
              <TextField
                label="Price"
                type="number"
                fullWidth
                variant="outlined"
                inputProps={{ min: 0, step: "0.01" }}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
              />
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
