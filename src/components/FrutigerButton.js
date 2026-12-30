import React from "react";
import { Box, Button } from "@mui/material";
import { colorBtn } from "../pages/mobile/mobileButton";

// Booking Details panel buttons (phone and web): the same glass button as all mobile pages,
// each in its own `color`. The look itself is changed in pages/mobile/mobileButton.js.
export default function FrutigerButton({ color = "#0eceff", children, onClick, disabled, title, sx, textSx }) {
  return (
    <Button onClick={onClick} disabled={disabled} title={title}
      sx={{ ...colorBtn(color, "36px"), flex: "1 1 auto", minWidth: "min-content", px: "2px", fontFamily: "inherit", ...sx }}>
      <Box component="span" sx={{ fontSize: "11.5px", lineHeight: 1.2, letterSpacing: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...textSx }}>
        {children}
      </Box>
    </Button>
  );
}
