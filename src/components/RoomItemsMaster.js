import { useState, useEffect } from "react";
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Select, MenuItem
} from "@mui/material";
import dayjs from "dayjs";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";
import RoomItemPopup from "./RoomItemPopup";

const api = new API();
const COUNT_OPTIONS = Array.from({ length: 40 }, (_, i) => i + 1);

const toAmPm = (t) => (t ? dayjs(`2000-01-01 ${t}`).format("hh:mm A") : "");
const windowMinutes = (from, to) => {
  if (!from || !to) return 0;
  const a = dayjs(`2000-01-01 ${from}`); let b = dayjs(`2000-01-01 ${to}`);
  if (!b.isAfter(a)) b = b.add(1, "day"); // e.g. 10 PM -> 2 AM runs past midnight
  return b.diff(a, "minute");
};
const fmtGap = (min) => {
  const sec = Math.round(min * 60);
  if (sec < 60) return `${sec} seconds`;
  const h = Math.floor(sec / 3600); const m = Math.floor((sec % 3600) / 60); const s = sec % 60;
  return [h ? `${h} hr` : "", m ? `${m} min` : "", s ? `${s} sec` : ""].filter(Boolean).join(" ");
};

// Masters -> Room Items: things lent to a room (ALL OUT, IRON BOX ...), returned at checkout.
// Reminder: every day from FROM TIME to DUE TIME, the "PLEASE COLLECT ITEMS" popup comes COUNT times
// on every screen while that item is still with any room.
export default function RoomItemsMaster() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [itemName, setItemName] = useState("");
  const [totalQty, setTotalQty] = useState("");
  const [remindFrom, setRemindFrom] = useState("");
  const [remindTo, setRemindTo] = useState("");
  const [remindCount, setRemindCount] = useState(0);
  const [editId, setEditId] = useState(null);
  const [preview, setPreview] = useState(false);

  const fetchItems = async () => {
    try {
      const res = await api.get("api/room-items");
      setItems(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => { fetchItems(); }, []);

  const handleOpen = (item = null) => {
    setEditId(item ? item.id : null);
    setItemName(item ? item.item_name || "" : "");
    setTotalQty(item ? String(item.total_qty ?? 0) : "");
    setRemindFrom(item?.remind_from ? item.remind_from.slice(0, 5) : "");
    setRemindTo(item?.remind_to ? item.remind_to.slice(0, 5) : "");
    setRemindCount(item ? Number(item.remind_count) || 0 : 0);
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setItemName("");
    setTotalQty("");
    setRemindFrom("");
    setRemindTo("");
    setRemindCount(0);
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!itemName.trim()) return toast.error("Enter item name");
    if (totalQty === "" || !(parseInt(totalQty, 10) >= 0)) return toast.error("Enter total qty");
    const anyReminder = remindFrom || remindTo || remindCount > 0;
    if (anyReminder) {
      if (!remindFrom) return toast.error("Select reminder FROM time");
      if (!remindTo) return toast.error("Select reminder DUE time");
      if (remindFrom === remindTo) return toast.error("FROM time and DUE time cannot be the same");
      if (!(remindCount > 0)) return toast.error("Select how many times the popup should come");
    }
    const payload = {
      item_name: itemName.trim().toUpperCase(),
      total_qty: parseInt(totalQty, 10),
      remind_from: anyReminder ? remindFrom : null,
      remind_to: anyReminder ? remindTo : null,
      remind_count: anyReminder ? remindCount : 0,
    };
    try {
      const res = editId ? await api.put(`api/room-items/${editId}`, payload) : await api.post("api/room-items", payload);
      if (!res) return;
      toast.success(editId ? "Item updated" : "Item added");
      handleClose();
      fetchItems();
      window.dispatchEvent(new CustomEvent("room-items-changed"));
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to save");
    }
  };

  const handleDelete = async (id) => {
    if (!await appConfirm("Delete this item?")) return;
    try {
      const res = await api.delete(`api/room-items/${id}`);
      if (!res) return;
      toast.success("Item deleted");
      fetchItems();
      window.dispatchEvent(new CustomEvent("room-items-changed"));
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to delete");
    }
  };

  const mins = windowMinutes(remindFrom, remindTo);
  const gap = remindCount > 0 ? mins / remindCount : 0;
  const showPlan = remindFrom && remindTo && remindCount > 0 && mins > 0;
  const lbl = { fontSize: "12px", color: "#8faac8", fontWeight: "bold", mb: 0.5 };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="h6" sx={{ color: "white" }}>Room Items (All Out, Iron Box ...)</Typography>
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
              <TableCell align="center" sx={{ color: "#8faac8", fontWeight: "bold" }}>Total Qty</TableCell>
              <TableCell align="center" sx={{ color: "#8faac8", fontWeight: "bold" }}>With Rooms</TableCell>
              <TableCell align="center" sx={{ color: "#8faac8", fontWeight: "bold" }}>Admin Pending</TableCell>
              <TableCell align="center" sx={{ color: "#8faac8", fontWeight: "bold" }}>Available</TableCell>
              <TableCell align="center" sx={{ color: "#8faac8", fontWeight: "bold" }}>Reminder</TableCell>
              <TableCell align="right" sx={{ color: "#8faac8", fontWeight: "bold" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.length > 0 ? items.map((row, idx) => (
              <TableRow key={row.id} hover onDoubleClick={() => handleOpen(row)}>
                <TableCell sx={{ color: "white" }}>{idx + 1}</TableCell>
                <TableCell sx={{ color: "white", fontWeight: "bold" }}>{row.item_name}</TableCell>
                <TableCell align="center" sx={{ color: "white", fontWeight: "bold" }}>{row.total_qty ?? 0}</TableCell>
                <TableCell align="center" sx={{ color: "#FFAE5F", fontWeight: "bold" }}>{row.out_qty ?? 0}</TableCell>
                <TableCell align="center" sx={{ color: "#ff6b6b", fontWeight: "bold" }}>{row.pending_qty ?? 0}</TableCell>
                <TableCell align="center" sx={{ color: (row.available ?? 0) > 0 ? "#4caf50" : "#ff4d4d", fontWeight: "bold" }}>{row.available ?? 0}</TableCell>
                <TableCell align="center" sx={{ color: row.remind_count > 0 ? "#ffd700" : "#5d6f8a", fontWeight: "bold", fontSize: "12px" }}>
                  {row.remind_count > 0 && row.remind_from && row.remind_to
                    ? `${toAmPm(row.remind_from)} - ${toAmPm(row.remind_to)} · ${row.remind_count} TIMES`
                    : "OFF"}
                </TableCell>
                <TableCell align="right">
                  <Button size="small" variant="text" sx={{ color: "#4B90FC", mr: 1 }} onClick={() => handleOpen(row)}>Edit</Button>
                  <Button size="small" variant="text" sx={{ color: "#ff4d4d" }} onClick={() => handleDelete(row.id)}>Delete</Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 3, color: "#8faac8" }}>No Room Items Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>{editId ? "Edit Room Item" : "Add Room Item"}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: "flex", gap: 2, mt: 1 }}>
            <TextField
              autoFocus
              label="Item Name (e.g., ALL OUT, IRON BOX)"
              sx={{ flex: 2 }}
              value={itemName}
              onChange={(e) => setItemName(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            />
            <TextField
              label="Total Qty"
              type="number"
              sx={{ flex: 1 }}
              inputProps={{ min: 0 }}
              value={totalQty}
              onChange={(e) => setTotalQty(e.target.value.replace(/[^0-9]/g, ""))}
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            />
          </Box>

          <Typography sx={{ mt: 2.5, mb: 0.5, fontWeight: "bold", fontSize: "13px", color: "#ffa726" }}>
            COLLECT REMINDER (popup on every screen)
          </Typography>
          <Typography sx={{ fontSize: "11px", color: "#8faac8", mb: 1.5 }}>
            Every day between FROM TIME and DUE TIME, if this item is still with any room, the "PLEASE COLLECT ITEMS" popup comes this many times. Leave empty for no reminder.
          </Typography>
          <Box sx={{ display: "flex", gap: 2, alignItems: "flex-end", flexWrap: "wrap" }}>
            <Box sx={{ flex: 1, minWidth: 130 }}>
              <Typography sx={lbl}>FROM TIME</Typography>
              <TextField fullWidth size="small" type="time" value={remindFrom} onChange={(e) => setRemindFrom(e.target.value)} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 130 }}>
              <Typography sx={lbl}>DUE TIME</Typography>
              <TextField fullWidth size="small" type="time" value={remindTo} onChange={(e) => setRemindTo(e.target.value)} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 130 }}>
              <Typography sx={lbl}>COUNT (how many times)</Typography>
              <Select fullWidth size="small" value={remindCount} onChange={(e) => setRemindCount(Number(e.target.value))}
                MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}>
                <MenuItem value={0}>OFF</MenuItem>
                {COUNT_OPTIONS.map((n) => <MenuItem key={n} value={n}>{n} TIMES</MenuItem>)}
              </Select>
            </Box>
          </Box>

          {showPlan && (
            <Box sx={{ mt: 1.5, border: "1px dashed #3a4a6b", p: 1.2, fontSize: "12px" }}>
              <b style={{ color: "#ffa726" }}>{remindCount} times</b> from <b style={{ color: "#ffa726" }}>{toAmPm(remindFrom)}</b> to{" "}
              <b style={{ color: "#ffa726" }}>{toAmPm(remindTo)}</b> = once every <b style={{ color: "#ffa726" }}>{fmtGap(gap)}</b>.
              <div style={{ marginTop: 4, opacity: 0.8 }}>
                Popup at:{" "}
                {Array.from({ length: remindCount }, (_, i) => dayjs(`2000-01-01 ${remindFrom}`).add(Math.round(i * gap * 60), "second").format("hh:mm A")).join(", ")}
              </div>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(true)} color="warning" sx={{ mr: "auto" }}>Popup Preview</Button>
          <Button onClick={handleClose} color="inherit">Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">{editId ? "Update" : "Save"}</Button>
        </DialogActions>
      </Dialog>

      <RoomItemPopup open={preview} demo onClose={() => setPreview(false)}
        items={[{ id: "demo", item_name: itemName || "ALL OUT", issues: [{ id: "d1", room_number: "101", guest_name: "SAMPLE GUEST", qty: 1, created_at: dayjs().subtract(1, "day").format("YYYY-MM-DD HH:mm:ss") }] }]} />
    </Box>
  );
}
