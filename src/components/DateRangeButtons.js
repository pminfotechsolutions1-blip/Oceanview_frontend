import { Box, Button } from "@mui/material";
import dayjs from "dayjs";

// TODAY / YESTERDAY / THIS MONTH quick buttons for a From - To date filter.
// The button whose dates match the current From - To is shown as selected.
const F = "YYYY-MM-DD";
export const RANGES = [
  { label: "TODAY", get: () => [dayjs().format(F), dayjs().format(F)] },
  { label: "YESTERDAY", get: () => [dayjs().subtract(1, "day").format(F), dayjs().subtract(1, "day").format(F)] },
  { label: "THIS MONTH", get: () => [dayjs().startOf("month").format(F), dayjs().format(F)] },
];

// only: optional list of labels to show (e.g. ["TODAY", "YESTERDAY"])
export default function DateRangeButtons({ from, to, onChange, height = 28, only }) {
  return (
    <Box sx={{ display: "flex", gap: 0.8 }}>
      {RANGES.filter((r) => !only || only.includes(r.label)).map((r) => {
        const [f, t] = r.get();
        const active = f === from && t === to;
        return (
          <Button key={r.label} onClick={() => onChange(f, t)} variant="contained"
            sx={{
              height: `${height}px`, minWidth: 0, px: 1.5, borderRadius: 0, fontSize: "11px", fontWeight: "bold", boxShadow: "none",
              bgcolor: active ? "#4B90FC" : "#223344", color: active ? "#fff" : "#8faac8", border: "1px solid #4D5E69",
              "&:hover": { bgcolor: active ? "#3a7ae0" : "#1a2a4a", borderColor: "#4B90FC" },
            }}>
            {r.label}
          </Button>
        );
      })}
    </Box>
  );
}
