import { Box, Button, Dialog, Typography } from "@mui/material";
import mcpImg from "../assets/mcp.jpeg";
import dayjs from "dayjs";

// "PLEASE TURN OFF AC" popup: rooms whose check-out time has passed and are still not checked out.
// rooms = [{ room_number, guest_name, checkout_at }]
export default function AcOffPopup({ open, rooms = [], onClose }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth
      PaperProps={{ sx: { bgcolor: "#0b1120", border: "2px solid #ff3b3b", borderRadius: "12px", boxShadow: "0 0 30px rgba(255,59,59,0.55)", overflow: "hidden" } }}>
      <style>{"@keyframes acPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }"}</style>
      <Box sx={{ textAlign: "center", pt: 3, pb: 1.5, px: 2, background: "linear-gradient(180deg, #3a0d12 0%, #0b1120 100%)" }}>
        {/* MCB switch picture (src/assets/mcp.jpeg) in a red ring */}
        <Box sx={{ position: "relative", width: 96, height: 96, mx: "auto", mb: 1.5, borderRadius: "50%", border: "4px solid #ff3b3b", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "#ffffff", overflow: "hidden", animation: "acPulse 1.2s ease-in-out infinite" }}>
          <Box component="img" src={mcpImg} alt="Switch off" sx={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25)" }} />        </Box>
        <Typography sx={{ color: "#ff5252", fontWeight: 900, fontSize: "24px", letterSpacing: "1px" }}>PLEASE TURN OFF AC</Typography>
        <Typography sx={{ color: "#c7d3e6", fontSize: "12px", mt: 0.5 }}>Check-out time is over. Guest has not checked out yet.</Typography>
      </Box>

      <Box sx={{ px: 2, py: 1.5, maxHeight: "45vh", overflowY: "auto" }}>
        {rooms.map((r) => (
          <Box key={`${r.id || r.room_number}`} sx={{ display: "flex", alignItems: "center", gap: 1.5, border: "1px solid #3a4a6b", bgcolor: "#111c31", borderRadius: "8px", px: 1.5, py: 1, mb: 1 }}>
            <Box sx={{ minWidth: 64, textAlign: "center", bgcolor: "#ff3b3b", color: "#fff", fontWeight: 900, fontSize: "20px", borderRadius: "6px", py: 0.3 }}>{r.room_number}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ color: "#ffffff", fontWeight: "bold", fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.guest_name || "-"}</Typography>
              <Typography sx={{ color: "#ffd700", fontSize: "11px" }}>Check-out: {r.checkout_at ? dayjs(r.checkout_at).format("DD-MM-YYYY hh:mm A") : "-"}</Typography>
            </Box>
          </Box>
        ))}
      </Box>

      <Box sx={{ px: 2, pb: 2 }}>
        <Button fullWidth onClick={onClose} variant="contained"
          sx={{ bgcolor: "#ff3b3b", "&:hover": { bgcolor: "#d32f2f" }, color: "#fff", fontWeight: "bold", fontSize: "15px", borderRadius: 0, height: 42 }}>
          OK
        </Button>
      </Box>
    </Dialog>
  );
}
