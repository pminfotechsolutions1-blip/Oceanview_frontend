import { useEffect, useState } from "react";
import { Box, Typography, Button, Checkbox, CircularProgress, Select, MenuItem } from "@mui/material";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import API from "../API/API";
import AcOffPopup from "./AcOffPopup";

const api = new API();

// time window after the check-out time in which the popups come
const TIME_OPTIONS = [
  [5, "5 MINUTES"], [10, "10 MINUTES"], [15, "15 MINUTES"], [20, "20 MINUTES"], [30, "30 MINUTES"], [45, "45 MINUTES"],
  [60, "1 HOUR"], [90, "1 HOUR 30 MINUTES"], [120, "2 HOURS"], [150, "2 HOURS 30 MINUTES"], [180, "3 HOURS"], [210, "3 HOURS 30 MINUTES"], [240, "4 HOURS"],
];
const COUNT_OPTIONS = Array.from({ length: 40 }, (_, i) => i + 1);

const fmtGap = (min) => {
  const sec = Math.round(min * 60);
  if (sec < 60) return `${sec} seconds`;
  const m = Math.floor(sec / 60); const s = sec % 60;
  return s ? `${m} min ${s} sec` : `${m} minute${m > 1 ? "s" : ""}`;
};

// SUPERADMIN only (Masters > AC OFF ALERT): after a room's check-out time, if the guest is still in,
// the "AC OFF CHEYANDI" popup comes COUNT times inside TIME.
export default function AcAlertMaster() {
  const [cfg, setCfg] = useState({ enabled: false, minutes: 10, count: 10 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    api.get("api/ac-alert")
      .then((res) => { const d = res?.data || {}; setCfg({ enabled: !!d.enabled, minutes: Number(d.minutes) || 10, count: Number(d.count) || 1 }); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.post("api/ac-alert", cfg);
      toast.success("AC OFF alert saved");
      window.dispatchEvent(new CustomEvent("ac-alert-changed"));
    } catch (e) {
      // API helper shows the error
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Box sx={{ p: 3, textAlign: "center" }}><CircularProgress size={28} /></Box>;

  const gap = cfg.minutes / cfg.count;
  const label = { fontSize: "12px", color: "#8faac8", fontWeight: "bold", mb: 0.5 };
  const sel = { bgcolor: "#111c31", color: "#fff", height: 36, fontSize: "13px", fontWeight: "bold", borderRadius: 0, "& fieldset": { borderColor: "#3a4a6b" }, "& .MuiSvgIcon-root": { color: "#fff" } };
  const sample = dayjs().hour(14).minute(0).second(0); // example booking with check-out 02:00 PM

  return (
    <Box sx={{ border: "1px solid #3a4a6b", bgcolor: "#0b1120", p: 2 }}>
      <Typography variant="h6">AC OFF Alert</Typography>
      <Typography sx={{ fontSize: "12px", color: "#8faac8", mb: 2 }}>
        When a room's check-out time is over and the guest has not checked out, a "PLEASE TURN OFF AC" popup comes on every screen.
      </Typography>

      <Box onClick={() => setCfg((c) => ({ ...c, enabled: !c.enabled }))}
        sx={{ display: "inline-flex", alignItems: "center", cursor: "pointer", border: "1px solid #223344", bgcolor: cfg.enabled ? "rgba(61,220,90,0.08)" : "transparent", pr: 1.5, mb: 2 }}>
        <Checkbox size="small" checked={cfg.enabled} sx={{ color: "#8faac8", "&.Mui-checked": { color: "#3ddc5a" }, p: 0.6 }} />
        <Typography sx={{ fontSize: "13px", fontWeight: "bold", color: cfg.enabled ? "#3ddc5a" : "#8faac8" }}>{cfg.enabled ? "ALERT ON" : "ALERT OFF"}</Typography>
      </Box>

      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-end" }}>
        <Box sx={{ width: 220 }}>
          <Typography sx={label}>TIME (after check-out)</Typography>
          <Select fullWidth size="small" value={cfg.minutes} onChange={(e) => setCfg((c) => ({ ...c, minutes: Number(e.target.value) }))} sx={sel}>
            {TIME_OPTIONS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </Select>
        </Box>
        <Box sx={{ width: 140 }}>
          <Typography sx={label}>COUNT (how many times)</Typography>
          <Select fullWidth size="small" value={cfg.count} onChange={(e) => setCfg((c) => ({ ...c, count: Number(e.target.value) }))} sx={sel}
            MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}>
            {COUNT_OPTIONS.map((n) => <MenuItem key={n} value={n}>{n} TIMES</MenuItem>)}
          </Select>
        </Box>
        <Button onClick={save} disabled={saving} variant="contained"
          sx={{ bgcolor: "#28a745", "&:hover": { bgcolor: "#218838" }, borderRadius: 0, fontWeight: "bold", height: 36, px: 4 }}>
          {saving ? "SAVING..." : "SAVE"}
        </Button>
        <Button onClick={() => setPreview(true)} variant="outlined"
          sx={{ color: "#4fc3f7", borderColor: "#4fc3f7", borderRadius: 0, fontWeight: "bold", height: 36, px: 3 }}>
          POPUP PREVIEW
        </Button>
      </Box>

      <Box sx={{ mt: 2, border: "1px dashed #3a4a6b", p: 1.5, color: "#c7d3e6", fontSize: "13px" }}>
        <b style={{ color: "#ffd700" }}>{cfg.count} times</b> in <b style={{ color: "#ffd700" }}>{TIME_OPTIONS.find(([v]) => v === cfg.minutes)?.[1] || `${cfg.minutes} MINUTES`}</b>
        {" "}= once every <b style={{ color: "#ffd700" }}>{fmtGap(gap)}</b>.
        <div style={{ marginTop: 6, color: "#8faac8", fontSize: "12px" }}>
          The timer starts from each booking's own check-out time (or the Ch-Out Time Update time, if changed).
          <br />Example: for a booking with check-out at 02:00 PM, the popup comes at:{" "}
          {Array.from({ length: Math.min(cfg.count, 40) }, (_, i) => sample.add(Math.round(i * gap * 60), "second").format("hh:mm:ss A")).join(", ")}
        </div>
      </Box>

      <AcOffPopup open={preview} onClose={() => setPreview(false)}
        rooms={[{ id: "demo", room_number: "101", guest_name: "SAMPLE GUEST", checkout_at: sample.format("YYYY-MM-DD HH:mm:ss") }]} />
    </Box>
  );
}
