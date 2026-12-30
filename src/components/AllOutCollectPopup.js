import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Modal, Typography } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../API/API";

const api = new API();

const POPUP_FROM = "09:30"; // every day from 9:30 AM
const REPEAT_MS = 10 * 60 * 1000; // asked again every 10 minutes until YES or check out
const NEXT_KEY = "allOutPopupNext"; // when this computer asks again

const nextTime = () => Number(localStorage.getItem(NEXT_KEY)) || 0;
const askLater = () => localStorage.setItem(NEXT_KEY, String(Date.now() + REPEAT_MS));

// Reminder: checked-in rooms that were given an ALL OUT, to collect it back
export default function AllOutCollectPopup() {
  const [rooms, setRooms] = useState([]);
  const [saving, setSaving] = useState(false);
  const answered = useRef(new Set()); // rooms answered in the popup that is open now

  useEffect(() => {
    let active = true;
    const isDue = () => dayjs().format("HH:mm") >= POPUP_FROM && Date.now() >= nextTime();
    const check = async () => {
      if (!isDue()) {
        setRooms([]); // answered in another tab
        answered.current.clear();
        return;
      }
      try {
        const res = await api.get("api/guest-additional-services/all-out-rooms?reminder=1", null, true);
        if (!active || !isDue() || !Array.isArray(res?.data)) return;
        const left = res.data.filter((r) => !answered.current.has(r.check_in_id));
        if (left.length === 0) {
          askLater();
          answered.current.clear();
        }
        setRooms(left);
      } catch (e) {
        // tried again on the next check
      }
    };
    check();
    const timer = setInterval(check, 20000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  // the last room answered closes the popup; the NO rooms come back after 10 minutes
  const removeRoom = (room) => {
    answered.current.add(room.check_in_id);
    const left = rooms.filter((r) => r.check_in_id !== room.check_in_id);
    if (left.length === 0) {
      askLater();
      answered.current.clear();
    }
    setRooms(left);
  };

  const handleYes = async (room) => {
    setSaving(true);
    try {
      await api.post(`api/guest-additional-services/all-out-rooms/${room.check_in_id}/collected`, {}, true);
      removeRoom(room);
    } catch (e) {
      toast.error("Could not save, please click YES again");
    } finally {
      setSaving(false);
    }
  };

  const buttonStyle = { color: "#fff", fontWeight: "bold", fontSize: "12px", minWidth: 64, py: 0.5 };

  return (
    <Modal open={rooms.length > 0}>
      <Box sx={{
        position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        width: 440, maxWidth: "92vw", maxHeight: "85vh", overflowY: "auto", boxSizing: "border-box",
        bgcolor: "#0e1729", border: "2px solid #ffd700", borderRadius: "12px",
        boxShadow: "0 0 20px rgba(255, 215, 0, 0.3)", p: 3, textAlign: "center", outline: "none"
      }}>
        <img src="/images/allout.jpeg" alt="ALL OUT" style={{ width: "110px", height: "110px", objectFit: "contain" }} />
        <Typography sx={{ color: "#ffd700", fontSize: "20px", fontWeight: "bold", mt: 1 }}>COLLECT ALL OUT</Typography>
        <Typography sx={{ color: "#8faac8", fontSize: "12px", mb: 2 }}>
          Is the ALL OUT collected from the room?
        </Typography>

        {rooms.map((r) => (
          <Box key={r.check_in_id} sx={{ display: "flex", alignItems: "center", gap: 1, border: "1px solid #3a4a6b", borderRadius: "8px", bgcolor: "#111C31", px: 2, py: 1, mb: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <Typography sx={{ color: "#fff", fontSize: "22px", fontWeight: "bold", lineHeight: 1.2 }}>{r.room_number}</Typography>
              <Typography noWrap sx={{ color: "#8faac8", fontSize: "11px" }}>{r.guest_name}</Typography>
            </Box>
            <Button disabled={saving} onClick={() => removeRoom(r)} sx={{ ...buttonStyle, bgcolor: "#dc3545", "&:hover": { bgcolor: "#c82333" } }}>NO</Button>
            <Button disabled={saving} onClick={() => handleYes(r)} sx={{ ...buttonStyle, bgcolor: "#28a745", "&:hover": { bgcolor: "#218838" } }}>YES</Button>
          </Box>
        ))}
      </Box>
    </Modal>
  );
}
