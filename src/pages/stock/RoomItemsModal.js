import React, { useState, useEffect } from "react";
import {
  Dialog, Box, Typography, Button, TextField, MenuItem, IconButton,
  Table, TableBody, TableCell, TableHead, TableRow, CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import { toast } from "react-toastify";
import API from "../../API/API";
import { darkField, headCell, bodyCell, fieldLabel, fmtDateTime } from "./stockShared";
import { phonePopBtn } from "../mobile/mobileButton";
import { glassBtn } from "../../components/common/formTheme";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();
const popBtn = (color, webSx) => (window.innerWidth <= 900 ? phonePopBtn(color) : webSx);
const emptyForm = { room_item_id: "", qty: "1", remarks: "" };
// same glass buttons as the Check Out page
const btn = (c) => popBtn(c, { ...glassBtn(c, "32px"), fontSize: "12px", minWidth: "90px", px: 2, mb: 0 });
const smallReturnBtn = { ...glassBtn("#00be0d", "24px"), fontSize: "11px", minWidth: "64px", mb: 0 };

/**
 * Room items (ALL OUT, IRON BOX ...) given to the guest of one room, opened from the dashboard room panel.
 * Each item stays PENDING until it is marked returned (here or at checkout).
 */
export default function RoomItemsModal({ open, onClose, roomNumber, guestName, checkInId }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  // delete a wrong entry: super admin only
  const isAdmin = (localStorage.getItem("role") || "").toLowerCase().replace(/[\s_]/g, "") === "superadmin";

  const fetchIssues = async () => {
    // items with their available qty change with every save / return: reload them too
    api.get("api/room-items").then((res) => setItems(Array.isArray(res?.data?.data) ? res.data.data : [])).catch(() => { });
    if (!checkInId) { setIssues([]); return; }
    setLoading(true);
    try {
      const res = await api.get("api/room-item-issues", { check_in_id: checkInId });
      setIssues(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      console.error(e);
      setIssues([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setForm(emptyForm);
    fetchIssues();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, checkInId]);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!checkInId) return toast.error("Check-in not found for this room");
    if (!form.room_item_id) return toast.error("Select the item");
    const qty = parseInt(form.qty, 10);
    if (!(qty > 0)) return toast.error("Enter qty");
    const sel = items.find((it) => String(it.id) === String(form.room_item_id));
    if (sel && qty > (sel.available ?? 0)) return toast.error(`Only ${Math.max(0, sel.available ?? 0)} ${sel.item_name} available`);
    setSaving(true);
    try {
      const res = await api.post("api/room-item-issues", {
        room_item_id: form.room_item_id,
        qty,
        check_in_id: checkInId,
        room_number: roomNumber ? String(roomNumber) : null,
        guest_name: guestName || null,
        remarks: form.remarks.trim() || null,
      });
      if (!res) return;
      toast.success(`Item given to Room ${roomNumber}`);
      setForm(emptyForm);
      fetchIssues();
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const markReturned = async (row) => {
    try {
      const res = await api.put(`api/room-item-issues/${row.id}/return`, {});
      if (!res) return;
      toast.success(`${row.item_name} returned`);
      fetchIssues();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    }
  };

  const removeEntry = async (row) => {
    if (!await appConfirm(`Delete ${row.item_name} entry?`)) return;
    try {
      const res = await api.delete(`api/room-item-issues/${row.id}`);
      if (!res) return;
      toast.success("Entry deleted");
      fetchIssues();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed");
    }
  };

  const pendingCount = issues.filter((r) => !r.returned_at).reduce((s, r) => s + (parseInt(r.qty, 10) || 0), 0);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { bgcolor: "#111C31", backgroundImage: "none", border: "1px solid #4D5E69", borderRadius: 0, color: "#fff" } }}>

      <Box sx={{ px: 2.5, py: 1.2, borderBottom: "1px solid #4D5E69", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box>
          <Typography sx={{ fontSize: "15px", color: "#ffffff", fontWeight: 700 }}>
            ROOM ITEMS <span style={{ color: "#00d7d7" }}>- ROOM {roomNumber}</span>
          </Typography>
          {guestName && <Typography sx={{ fontSize: "12px", color: "#8faac8", fontWeight: 600 }}>{guestName}</Typography>}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {pendingCount > 0 && (
            <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#ff6b6b" }}>Pending: {pendingCount}</Typography>
          )}
          <IconButton size="small" onClick={onClose} sx={{ color: "#8faac8", "&:hover": { color: "#fff" } }}><CloseIcon fontSize="small" /></IconButton>
        </Box>
      </Box>

      <Box sx={{ p: 2.5, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "3fr 1fr" }, gap: 2 }}>
        <Box>
          <Typography sx={fieldLabel}>ITEM</Typography>
          <TextField select size="small" fullWidth value={form.room_item_id} onChange={(e) => setField("room_item_id", e.target.value)} sx={darkField} SelectProps={{ displayEmpty: true }}>
            <MenuItem value=""><em style={{ color: "#8899bb" }}>Select item</em></MenuItem>
            {items.map((it) => (
              <MenuItem key={it.id} value={it.id} disabled={(it.available ?? 0) <= 0}>
                {it.item_name} &nbsp;<span style={{ color: (it.available ?? 0) > 0 ? "#4caf50" : "#ff4d4d", fontSize: "11px" }}>(Available: {Math.max(0, it.available ?? 0)})</span>
              </MenuItem>
            ))}
          </TextField>
          {items.length === 0 && (
            <Typography sx={{ fontSize: "11px", color: "#ffb74d", mt: 0.5 }}>Add items first in Masters → Room Items</Typography>
          )}
        </Box>
        <Box>
          <Typography sx={fieldLabel}>QTY</Typography>
          <TextField type="number" size="small" fullWidth value={form.qty} onChange={(e) => setField("qty", e.target.value.replace(/[^0-9]/g, ""))}
            inputProps={{ min: 1, style: { textAlign: "center" } }} sx={darkField} />
        </Box>
        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <Typography sx={fieldLabel}>REMARKS</Typography>
          <TextField size="small" fullWidth value={form.remarks} onChange={(e) => setField("remarks", e.target.value)} placeholder="Optional" sx={darkField} />
        </Box>
      </Box>

      <Box sx={{ px: 2.5, py: 1.5, borderTop: "1px solid #4D5E69", display: "flex", justifyContent: "flex-end", gap: 1.5 }}>
        <Button onClick={() => setForm(emptyForm)} disabled={saving} sx={btn("#8a8a8a")}>Clear</Button>
        <Button onClick={onClose} disabled={saving} sx={btn("#ff0000")}>Close</Button>
        <Button onClick={handleSave} disabled={saving} sx={btn("#00be0d")}>
          {saving ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : "Save"}
        </Button>
      </Box>

      <Box sx={{ borderTop: "1px solid #4D5E69", px: 2.5, py: 1.5 }}>
        <Typography sx={{ fontSize: "12px", fontWeight: 700, color: "#8faac8", mb: 1, letterSpacing: "0.5px" }}>ITEMS OF THIS STAY</Typography>
        {loading ? (
          <Box sx={{ textAlign: "center", py: 1.5 }}><CircularProgress size={20} sx={{ color: "#00d7d7" }} /></Box>
        ) : issues.length === 0 ? (
          <Typography sx={{ fontSize: "12px", color: "#5f7390", py: 0.5 }}>No items given yet.</Typography>
        ) : (
          <Box sx={{ border: "1px solid #4D5E69", maxHeight: 240, overflowY: "auto" }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {["GIVEN ON", "ITEM", "QTY", "BY", "STATUS", ""].map((h, i) => (
                    <TableCell key={h || i} align={i === 2 ? "right" : "left"} sx={{ ...headCell, bgcolor: "#0b1120" }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {issues.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ ...bodyCell, color: "#D1D3D4", fontSize: "12px", whiteSpace: "nowrap" }}>{fmtDateTime(r.created_at)}</TableCell>
                    <TableCell sx={{ ...bodyCell, color: "#fff", fontSize: "12px" }}>
                      {r.item_name}
                      {r.remarks && <div style={{ color: "#8faac8", fontSize: "11px" }}>{r.remarks}</div>}
                    </TableCell>
                    <TableCell align="right" sx={{ ...bodyCell, color: "#fff", fontSize: "12px" }}>{r.qty}</TableCell>
                    <TableCell sx={{ ...bodyCell, color: "#D1D3D4", fontSize: "12px" }}>{r.issued_by || "-"}</TableCell>
                    <TableCell sx={{ ...bodyCell, fontSize: "12px", fontWeight: 700, color: r.returned_at ? "#4caf50" : r.pending_at ? "#ffb74d" : "#ff6b6b" }}>
                      {r.returned_at ? "RETURNED" : r.pending_at ? `PENDING BY ${r.pending_role || ""} ${r.pending_by || ""}` : "PENDING"}
                      {r.returned_at && <div style={{ color: "#8faac8", fontSize: "10.5px", fontWeight: 500 }}>{fmtDateTime(r.returned_at)} {r.returned_by || ""}</div>}
                      {!r.returned_at && r.pending_at && (
                        <div style={{ color: "#8faac8", fontSize: "10.5px", fontWeight: 500 }}>{fmtDateTime(r.pending_at)}{r.pending_shift_user ? ` · Shift: ${r.pending_shift_user}` : ""}</div>
                      )}
                    </TableCell>
                    <TableCell sx={{ ...bodyCell, whiteSpace: "nowrap" }}>
                      {!r.returned_at && <Button size="small" onClick={() => markReturned(r)} sx={smallReturnBtn}>Return</Button>}
                      {isAdmin && (
                        <IconButton size="small" onClick={() => removeEntry(r)} sx={{ color: "#ff6b6b", ml: 0.5 }} title="Delete"><DeleteIcon fontSize="small" /></IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
