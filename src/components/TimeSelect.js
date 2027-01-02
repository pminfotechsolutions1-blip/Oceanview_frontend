import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Popover } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { colorBtn } from "../pages/mobile/mobileButton";

const two = (n) => String(n).padStart(2, "0");
const SIXTY = Array.from({ length: 60 }, (_, i) => two(i));
const HOURS = ["12", ...Array.from({ length: 11 }, (_, i) => two(i + 1))];

// "16:20:35" -> { h: "04", m: "20", s: "35", p: "PM" }
const split = (value) => {
  const [h = 0, m = 0, s = 0] = String(value || "").split(":").map((x) => parseInt(x, 10) || 0);
  return { h: two(h % 12 || 12), m: two(m), s: two(s), p: h >= 12 ? "PM" : "AM" };
};
const join = ({ h, m, s, p }) => `${two((Number(h) % 12) + (p === "PM" ? 12 : 0))}:${m}:${s}`;

function Column({ title, items, value, onPick }) {
  const listRef = useRef(null);
  // open with the chosen number in the middle
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector('[aria-selected="true"]');
    if (el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2;
  }, []);
  return (
    <Box sx={{ width: 56 }}>
      <Box sx={{ color: "#8faac8", fontSize: "10px", fontWeight: "bold", textAlign: "center", mb: 0.5 }}>{title}</Box>
      <Box ref={listRef} role="listbox" aria-label={title}
        sx={{ position: "relative", height: 200, overflowY: "auto", overscrollBehavior: "contain", border: "1px solid #2c6f8e", scrollbarWidth: "thin" }}>
        {items.map((n) => (
          <Box key={n} role="option" aria-selected={n === value} onClick={() => onPick(n)}
            sx={{
              height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: "13px",
              color: "#fff", fontWeight: n === value ? "bold" : 400, bgcolor: n === value ? "#2C6D8D" : "transparent",
              "&:hover": { bgcolor: n === value ? "#3A8DAD" : "#2C4A6A" },
            }}>{n}</Box>
        ))}
      </Box>
    </Box>
  );
}

// Time box with every hour, minute and second. value and onChange use "HH:mm:ss"; onChange gets { target: { name, value } } like a Select.
export default function TimeSelect({ name, value, onChange, disabled, sx }) {
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState(split(value));
  const shown = split(value);
  const label = (t) => `${t.h}:${t.m}:${t.s} ${t.p}`;
  const open = (e) => { if (disabled) return; setDraft(split(value)); setAnchor(e.currentTarget); };
  const pick = (key) => (v) => setDraft((d) => ({ ...d, [key]: v }));
  const save = () => {
    setAnchor(null);
    if (join(draft) !== join(shown)) onChange({ target: { name, value: join(draft) } });
  };

  return (
    <>
      <Box component="button" type="button" name={name} disabled={disabled} onClick={open}
        sx={{
          height: "32px", color: "#fff", fontSize: "12px", ...sx, width: "100%", boxSizing: "border-box", pl: "8px", pr: "2px",
          display: "flex", alignItems: "center", justifyContent: "space-between", whiteSpace: "nowrap", fontFamily: "inherit",
          cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.7 : 1,
        }}>
        {label(shown)}
        <ArrowDropDownIcon sx={{ fontSize: 18, flexShrink: 0 }} />
      </Box>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }} transformOrigin={{ vertical: "top", horizontal: "center" }}
        PaperProps={{ sx: { bgcolor: "#0a1a2c", backgroundImage: "none", border: "1px solid #2c6f8e", borderRadius: "4px", p: 1.5 } }}>
        <Box sx={{ color: "#fff", fontSize: "15px", fontWeight: "bold", textAlign: "center", mb: 1 }}>{label(draft)}</Box>
        <Box sx={{ display: "flex", gap: 0.75 }}>
          <Column title="HOUR" items={HOURS} value={draft.h} onPick={pick("h")} />
          <Column title="MIN" items={SIXTY} value={draft.m} onPick={pick("m")} />
          <Column title="SEC" items={SIXTY} value={draft.s} onPick={pick("s")} />
          <Column title="AM/PM" items={["AM", "PM"]} value={draft.p} onPick={pick("p")} />
        </Box>
        <Box sx={{ display: "flex", gap: 1, mt: 1.25 }}>
          <Button onClick={() => setAnchor(null)} sx={{ ...colorBtn("#ff0000", "32px"), width: "100%" }}>Close</Button>
          <Button onClick={save} sx={{ ...colorBtn("#00be0d", "32px"), width: "100%" }}>Ok</Button>
        </Box>
      </Popover>
    </>
  );
}
