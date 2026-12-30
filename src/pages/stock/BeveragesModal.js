import React, { useState, useEffect, useMemo } from "react";
import {
  Dialog, Box, Typography, Button, TextField, MenuItem, IconButton,
  Table, TableBody, TableCell, TableHead, TableRow, CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import API from "../../API/API";
import { darkField, headCell, bodyCell, fieldLabel, money, fmtDateTime } from "./stockShared";
import { phonePopBtn } from "../mobile/mobileButton";

const api = new API();
// PENDING: charged to the room, paid later
const PAY_MODES = ["CASH", "UPI", "PENDING"];
// on the phone the mobile pages' glass button, on the web the popup's own style
const popBtn = (color, webSx) => (window.innerWidth <= 900 ? phonePopBtn(color) : webSx);
const emptyForm = { stock_item_id: "", qty: "1", pay_mode: "", remarks: "" };

/**
 * Beverages (water bottle, cool drinks...) sold to the guest of one room, opened from the dashboard room panel.
 * The sale is saved with the room, guest and check-in, and the list shows this stay's beverages.
 */
export default function BeveragesModal({ open, onClose, roomNumber, guestName, checkInId, initialEdit = null }) {
  const [stock, setStock] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  // the sale opened with a row's edit icon (null = new sale)
  const [editSale, setEditSale] = useState(null);

  const startEdit = (s) => {
    setEditSale(s);
    setForm({
      stock_item_id: s.stock_item_id,
      qty: String(s.qty),
      pay_mode: [...PAY_MODES, "COMPLIMENTARY"].includes(s.pay_mode) ? s.pay_mode : "",
      remarks: s.remarks || "",
    });
  };

  const clearForm = () => {
    setForm(emptyForm);
    setEditSale(null);
  };

  const fetchStock = async () => {
    try {
      const res = await api.get("api/stock-balance");
      setStock(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSales = async () => {
    if (!checkInId) { setSales([]); return; }
    setLoading(true);
    try {
      const res = await api.get("api/stock-sales", { check_in_id: checkInId });
      setSales(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
      setSales([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    // opened from a row's edit (e.g. checkout Beverages History): start with that sale in the form
    if (initialEdit) startEdit(initialEdit); else clearForm();
    fetchStock();
    fetchSales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, checkInId]);

  const selected = useMemo(() => stock.find((s) => String(s.stock_item_id) === String(form.stock_item_id)), [stock, form.stock_item_id]);
  const rate = selected ? parseFloat(selected.price) || 0 : 0;
  const isFree = !!selected && rate <= 0;
  // while editing, this sale's own qty is still counted as sold
  const available = selected ? selected.balance + (editSale && String(editSale.stock_item_id) === String(selected.stock_item_id) ? (parseInt(editSale.qty, 10) || 0) : 0) : 0;
  const total = (parseInt(form.qty, 10) || 0) * rate;
  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const onItemChange = (id) => {
    const it = stock.find((s) => String(s.stock_item_id) === String(id));
    const free = it && (parseFloat(it.price) || 0) <= 0;
    setForm((p) => ({ ...p, stock_item_id: id, pay_mode: free ? "COMPLIMENTARY" : (p.pay_mode === "COMPLIMENTARY" ? "" : p.pay_mode) }));
  };

  const handleSave = async () => {
    if (!form.stock_item_id) return toast.error("Select the item");
    const qty = parseInt(form.qty, 10);
    if (!(qty > 0)) return toast.error("Enter qty");
    if (qty > available) return toast.error(`Only ${available} ${selected?.item_name || ""} in stock`);
    if (!isFree && !form.pay_mode) return toast.error("Select pay mode");

    const payload = {
      sale_date: editSale ? dayjs(editSale.sale_date).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
      stock_item_id: form.stock_item_id,
      qty,
      pay_mode: isFree ? "COMPLIMENTARY" : form.pay_mode,
      room_number: roomNumber ? String(roomNumber) : null,
      guest_name: guestName || null,
      check_in_id: checkInId || null,
      remarks: form.remarks.trim() || null,
    };

    setSaving(true);
    try {
      const res = editSale
        ? await api.put(`api/stock-sales/${editSale.id}`, payload)
        : await api.post("api/stock-sales", payload);
      if (!res) return;
      toast.success(editSale ? `Beverages updated for Room ${roomNumber}` : `Beverages saved for Room ${roomNumber}`);
      clearForm();
      // the form closes once saved
      onClose();
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to save beverages");
    } finally {
      setSaving(false);
    }
  };

  const stayTotal = sales.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { bgcolor: "#111C31", backgroundImage: "none", border: "1px solid #4D5E69", borderRadius: 0, color: "#fff" } }}>

      {/* header: room + guest */}
      <Box sx={{ px: 2.5, py: 1.2, borderBottom: "1px solid #4D5E69", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box>
          <Typography sx={{ fontSize: "15px", color: "#ffffff", fontWeight: 700 }}>
            BEVERAGES <span style={{ color: "#00d7d7" }}>- ROOM {roomNumber}</span>
          </Typography>
          {guestName && <Typography sx={{ fontSize: "12px", color: "#8faac8", fontWeight: 600 }}>{guestName}</Typography>}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {editSale && (
            <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#ffd700" }}>EDITING</Typography>
          )}
          {selected && (
            <Typography sx={{ fontSize: "12px", fontWeight: 700, color: available > 0 ? "#4caf50" : "#ff4d4d" }}>
              Available Stock: {available}
            </Typography>
          )}
          <IconButton size="small" onClick={onClose} sx={{ color: "#8faac8", "&:hover": { color: "#fff" } }}><CloseIcon fontSize="small" /></IconButton>
        </Box>
      </Box>

      {/* row 1: Item, row 2: Qty | Rate | Pay Mode, row 3: Remarks */}
      <Box sx={{ p: 2.5, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(6, 1fr)" }, gap: 2 }}>
        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <Typography sx={fieldLabel}>ITEM</Typography>
          <TextField select size="small" fullWidth value={form.stock_item_id} onChange={(e) => onItemChange(e.target.value)} sx={darkField} SelectProps={{ displayEmpty: true }}>
            <MenuItem value=""><em style={{ color: "#8899bb" }}>Select item</em></MenuItem>
            {stock.map((s) => (
              <MenuItem key={s.stock_item_id} value={s.stock_item_id} disabled={s.balance <= 0 && !(editSale && String(editSale.stock_item_id) === String(s.stock_item_id))}>
                {s.item_name} &nbsp;<span style={{ color: s.balance > 0 ? "#4caf50" : "#ff4d4d", fontSize: "11px" }}>(Stock: {s.balance})</span>
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <Box sx={{ gridColumn: { sm: "span 2" } }}>
          <Typography sx={fieldLabel}>QTY</Typography>
          <TextField type="number" size="small" fullWidth value={form.qty} onChange={(e) => setField("qty", e.target.value.replace(/[^0-9]/g, ""))}
            inputProps={{ min: 1, style: { textAlign: "center" } }} sx={darkField} />
        </Box>
        <Box sx={{ gridColumn: { sm: "span 2" } }}>
          <Typography sx={fieldLabel}>RATE</Typography>
          <TextField size="small" fullWidth value={selected ? money(rate) : ""} InputProps={{ readOnly: true }}
            inputProps={{ tabIndex: -1, style: { textAlign: "right", cursor: "not-allowed" } }}
            sx={{ ...darkField, "& .MuiOutlinedInput-root": { ...(darkField["& .MuiOutlinedInput-root"] || {}), opacity: 0.75 } }} />
        </Box>
        <Box sx={{ gridColumn: { sm: "span 2" } }}>
          <Typography sx={fieldLabel}>PAY MODE</Typography>
          {isFree ? (
            <TextField size="small" fullWidth value="COMPLIMENTARY" InputProps={{ readOnly: true }}
              inputProps={{ tabIndex: -1, style: { color: "#4caf50", fontWeight: 700, cursor: "not-allowed" } }} sx={darkField} />
          ) : (
            <TextField select size="small" fullWidth value={form.pay_mode} onChange={(e) => setField("pay_mode", e.target.value)} sx={darkField} SelectProps={{ displayEmpty: true }}>
              <MenuItem value=""><em style={{ color: "#8899bb" }}>Select pay mode</em></MenuItem>
              {PAY_MODES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          )}
        </Box>
        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <Typography sx={fieldLabel}>REMARKS</Typography>
          <TextField size="small" fullWidth value={form.remarks} onChange={(e) => setField("remarks", e.target.value)} placeholder="Optional" sx={darkField} />
        </Box>
      </Box>

      {/* total + buttons */}
      <Box sx={{ px: 2.5, py: 1.5, borderTop: "1px solid #4D5E69", display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, height: 38 }}>
          <Typography sx={{ fontSize: "13px", fontWeight: 700, color: "#8faac8", lineHeight: 1, letterSpacing: "0.5px" }}>TOTAL :</Typography>
          <Typography sx={{ fontSize: "20px", fontWeight: 800, color: "#00d7d7", lineHeight: 1 }}>₹ {money(total)}</Typography>
        </Box>
        <Box sx={{ ml: "auto", display: "flex", gap: 1.5 }}>
          <Button onClick={clearForm} disabled={saving}
            sx={popBtn("#6b7f8c", { color: "#D1D3D4", border: "1px solid #4D5E69", borderRadius: 0, textTransform: "none", minWidth: 90, height: 38 })}>
            {editSale ? "Cancel Edit" : "Clear"}
          </Button>
          <Button onClick={onClose} disabled={saving}
            sx={popBtn("#ff0000", { color: "#fff", bgcolor: "#cc0000", borderRadius: 0, textTransform: "none", fontWeight: 600, minWidth: 90, height: 38, "&:hover": { bgcolor: "#b30000" } })}>Close</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}
            sx={popBtn("#00be0d", { bgcolor: "#4caf50", color: "#fff", borderRadius: 0, textTransform: "none", fontWeight: 600, minWidth: 110, height: 38, boxShadow: "none", "&:hover": { bgcolor: "#43a047" } })}>
            {saving ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : editSale ? "Update" : "Save"}
          </Button>
        </Box>
      </Box>

      {/* this stay's beverages */}
      <Box sx={{ borderTop: "1px solid #4D5E69", px: 2.5, py: 1.5 }}>
        <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#8faac8", mb: 1, letterSpacing: "0.5px" }}>BEVERAGES OF THIS STAY</Typography>
        {loading ? (
          <Box sx={{ textAlign: "center", py: 1.5 }}><CircularProgress size={20} sx={{ color: "#00d7d7" }} /></Box>
        ) : sales.length === 0 ? (
          <Typography sx={{ fontSize: "12px", color: "#5f7390", py: 0.5 }}>No beverages yet.</Typography>
        ) : (
          <Box sx={{ border: "1px solid #4D5E69", maxHeight: 220, overflowY: "auto" }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {["DATE / TIME", "ITEM", "QTY", "AMOUNT", "PAY MODE", "USER", ""].map((h, i) => (
                    <TableCell key={h} align={i === 2 || i === 3 ? "right" : "left"} sx={{ ...headCell, bgcolor: "#0b1120" }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {sales.map((s) => (
                  <TableRow key={s.id} sx={{ bgcolor: editSale?.id === s.id ? "rgba(255,215,0,0.08)" : "transparent" }}>
                    <TableCell sx={{ ...bodyCell, color: "#D1D3D4", fontSize: "12px", whiteSpace: "nowrap" }}>{fmtDateTime(s.created_at || s.sale_date)}</TableCell>
                    <TableCell sx={{ ...bodyCell, color: "#fff", fontSize: "12px" }}>{s.item_name}</TableCell>
                    <TableCell align="right" sx={{ ...bodyCell, color: "#fff", fontSize: "12px" }}>{s.qty}</TableCell>
                    <TableCell align="right" sx={{ ...bodyCell, color: "#00d7d7", fontSize: "12px", fontWeight: 700 }}>{money(s.amount)}</TableCell>
                    <TableCell sx={{ ...bodyCell, color: s.pay_mode === "COMPLIMENTARY" ? "#4caf50" : s.pay_mode === "PENDING" ? "#ff6b6b" : "#D1D3D4", fontSize: "12px" }}>{s.pay_mode || "-"}</TableCell>
                    <TableCell sx={{ ...bodyCell, color: "#D1D3D4", fontSize: "12px" }}>{s.user_name || "-"}</TableCell>
                    <TableCell sx={{ ...bodyCell, width: 40 }}>
                      {/* only a PENDING record can be edited: it goes up into the form, updated there */}
                      {s.pay_mode === "PENDING" && (
                        <IconButton size="small" onClick={() => startEdit(s)} sx={{ color: "#00d7d7" }} title="Edit"><EditIcon fontSize="small" /></IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={3} sx={{ ...bodyCell, color: "#8faac8", fontSize: "12px", fontWeight: 700 }}>TOTAL</TableCell>
                  <TableCell align="right" sx={{ ...bodyCell, color: "#00d7d7", fontSize: "13px", fontWeight: 800 }}>{money(stayTotal)}</TableCell>
                  <TableCell colSpan={3} sx={bodyCell} />
                </TableRow>
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
