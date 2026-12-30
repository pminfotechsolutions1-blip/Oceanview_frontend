import { useState } from "react";
import { Box, Button, Dialog, Typography } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../API/API";

const api = new API();

// "PLEASE COLLECT ITEMS" popup (same style as the AC OFF popup).
// items = [{ id, item_name, issues: [{ id, room_number, guest_name, qty, created_at, pending_at }] }]
// RETURNED marks that entry as returned; demo = preview only (no save).
export default function RoomItemPopup({ open, items = [], onClose, onReturned, demo = false }) {
  const [busy, setBusy] = useState(null);

  const markReturned = async (issue) => {
    if (demo) return;
    setBusy(issue.id);
    try {
      await api.put(`api/room-item-issues/${issue.id}/return`, {});
      toast.success(`Room ${issue.room_number || ""} item returned`);
      onReturned && onReturned(issue.id);
      window.dispatchEvent(new CustomEvent("room-items-changed"));
    } catch (e) {
      // API helper shows the error
    } finally {
      setBusy(null);
    }
  };

  const isAllOut = items.length > 0 && items.every((it) => String(it.item_name || "").replace(/\s/g, "").toUpperCase() === "ALLOUT");

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth
      PaperProps={{ sx: { bgcolor: "#0b1120", border: "2px solid #ff9800", borderRadius: "12px", boxShadow: "0 0 30px rgba(255,152,0,0.55)", overflow: "hidden" } }}>
      <style>{"@keyframes riPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }"}</style>
      <Box sx={{ textAlign: "center", pt: 3, pb: 1.5, px: 2, background: "linear-gradient(180deg, #3a240d 0%, #0b1120 100%)" }}>
        <Box sx={{ width: 96, height: 96, mx: "auto", mb: 1.5, borderRadius: "50%", border: "4px solid #ff9800", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: isAllOut ? "#ffffff" : "#1a1206", overflow: "hidden", fontSize: "46px", animation: "riPulse 1.2s ease-in-out infinite" }}>
          {isAllOut ? <Box component="img" src="/images/allout.jpeg" alt="ALL OUT" sx={{ width: "100%", height: "100%", objectFit: "contain" }} /> : "📦"}
        </Box>
        <Typography sx={{ color: "#ffa726", fontWeight: 900, fontSize: "22px", letterSpacing: "1px" }}>PLEASE COLLECT ITEMS</Typography>
        <Typography sx={{ color: "#c7d3e6", fontSize: "12px", mt: 0.5 }}>These items are still with the rooms. Please take them back.</Typography>
      </Box>

      <Box sx={{ px: 2, py: 1.5, maxHeight: "45vh", overflowY: "auto" }}>
        {items.map((it) => (
          <Box key={it.id} sx={{ mb: 1.5 }}>
            <Typography sx={{ color: "#ffd700", fontWeight: 900, fontSize: "14px", mb: 0.8 }}>{it.item_name}</Typography>
            {(it.issues || []).map((r) => (
              <Box key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1.2, border: "1px solid #3a4a6b", bgcolor: "#111c31", borderRadius: "8px", px: 1.5, py: 1, mb: 1 }}>
                <Box sx={{ minWidth: 60, textAlign: "center", bgcolor: "#ff9800", color: "#fff", fontWeight: 900, fontSize: "19px", borderRadius: "6px", py: 0.3 }}>{r.room_number || "-"}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ color: "#ffffff", fontWeight: "bold", fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {r.guest_name || "-"} <span style={{ color: "#ffd700" }}>× {r.qty}</span>
                  </Typography>
                  <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>
                    Given: {r.created_at ? dayjs(r.created_at).format("DD-MM-YYYY hh:mm A") : "-"}
                  </Typography>
                  {r.pending_at && <Typography sx={{ color: "#ff6b6b", fontSize: "10px", fontWeight: "bold" }}>ADMIN PENDING</Typography>}
                </Box>
                <Button size="small" disabled={busy === r.id} onClick={() => markReturned(r)} variant="contained"
                  sx={{ bgcolor: "#28a745", "&:hover": { bgcolor: "#218838" }, color: "#fff", fontWeight: "bold", fontSize: "11px", minWidth: 0, px: 1.2, py: 0.4 }}>
                  {busy === r.id ? "..." : "RETURNED"}
                </Button>
              </Box>
            ))}
          </Box>
        ))}
      </Box>

      <Box sx={{ px: 2, pb: 2 }}>
        <Button fullWidth onClick={onClose} variant="contained"
          sx={{ bgcolor: "#ff9800", "&:hover": { bgcolor: "#e68900" }, color: "#fff", fontWeight: "bold", fontSize: "15px", borderRadius: 0, height: 42 }}>
          OK
        </Button>
      </Box>
    </Dialog>
  );
}
