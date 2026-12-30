import React, { useState, useRef, useCallback, useEffect } from "react";
import { Modal, Box, Typography, Button } from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { colorBtn } from "../../pages/mobile/mobileButton";

// teal glass title bar, same as the page panels
const headSx = {
  background: "linear-gradient(180deg, #1fa3a3 0%, #11666d 50%, #0b3c47 100%)",
  borderTop: "2px solid #3ff0f0", borderBottom: "1px solid #1d4f5e", py: 0.8, px: 2,
  display: "flex", alignItems: "center", justifyContent: "space-between",
};

/**
 * Yes / No popup in the app's own design, used instead of the browser's window.confirm.
 *
 *   const [confirmPopup, askConfirm] = useConfirm();
 *   if (!(await askConfirm("Are you sure you want to cancel this reservation?"))) return;
 *   ...
 *   return <>{confirmPopup} ...page...</>;
 *
 * askConfirm(message, { title, yesText, noText, yesColor }) resolves true for Yes, false for No / close.
 */
export function useConfirm() {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const askConfirm = useCallback((message, opts = {}) => new Promise((resolve) => {
    resolver.current = resolve;
    setState({ message, ...opts });
  }), []);

  const answer = (v) => {
    setState(null);
    if (resolver.current) resolver.current(v);
    resolver.current = null;
  };

  const popup = (
    <Modal open={!!state} onClose={() => answer(false)} sx={{ zIndex: 20000 }}>
      <Box sx={{
        position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        width: 400, maxWidth: "92vw", bgcolor: "#0c1726", color: "#e0e6f0", border: "1px solid #2a5566",
        boxShadow: 24, outline: "none", overflow: "hidden",
      }}>
        <Box sx={headSx}>
          <Typography sx={{ color: "#fff", fontSize: "15px", fontWeight: 500, textShadow: "0 1px 2px rgba(0,0,0,0.6)" }}>{state?.title || "Please Confirm"}</Typography>
          <Typography onClick={() => answer(false)} sx={{ color: "#fff", cursor: "pointer", fontSize: "16px", fontWeight: "bold" }}>✕</Typography>
        </Box>
        <Box sx={{ p: 2.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 1.5, py: 1.5, mb: 2.5, border: "1px solid #2c6f8e", background: "linear-gradient(180deg, #0e2238 0%, #0a1a2c 100%)" }}>
            <HelpOutlineIcon sx={{ color: "#3ff0f0", fontSize: 30, flexShrink: 0 }} />
            <Typography sx={{ fontSize: "14px", fontWeight: 600, color: "#fff", whiteSpace: "pre-line" }}>{state?.message}</Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 2 }}>
            <Button onClick={() => answer(false)} sx={colorBtn("#ff0000", "36px")}>{state?.noText || "No"}</Button>
            <Button autoFocus onClick={() => answer(true)} sx={colorBtn(state?.yesColor || "#00be0d", "36px")}>{state?.yesText || "Yes"}</Button>
          </Box>
        </Box>
      </Box>
    </Modal>
  );

  return [popup, askConfirm];
}

// One app-wide popup (ConfirmHost is mounted once in App.js), so any page can ask without its own hook:
//   if (!(await appConfirm("Delete this item?"))) return;
let hostAsk = null;
export function appConfirm(message, opts) {
  return hostAsk ? hostAsk(message, opts) : Promise.resolve(window.confirm(message));
}
export function ConfirmHost() {
  const [popup, ask] = useConfirm();
  useEffect(() => { hostAsk = ask; return () => { if (hostAsk === ask) hostAsk = null; }; }, [ask]);
  return popup;
}

export default useConfirm;
