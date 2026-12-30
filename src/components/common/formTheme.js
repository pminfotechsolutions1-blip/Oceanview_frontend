// Look of the Reservation Page, shared by the web forms (Check In, Check-In Update, Check Out,
// Additional Services, Room Advance, Invoice Modification). Change a colour here and every page follows.
import { colorBtn } from "../../pages/mobile/mobileButton";

// input / select boxes
export const FIELD_BG = "linear-gradient(180deg, #081627 0%, #0e2640 100%)";
export const FIELD_BORDER = "1px solid #2c6f8e";
export const FIELD_SHADOW = "inset 0 1px 3px rgba(0,0,0,0.6)";
export const FIELD_AUTOFILL = "#0c2139";
export const FIELD_ICON = "#3fa9d6";

// labels
export const LABEL_COLOR = "#a3bccb";

// panels
export const PANEL_BG = "#0c1726";
export const PANEL_BORDER = "1px solid #2a5566";

// panel title bar (teal glass with a cyan line on top)
export const HEAD_BG = "linear-gradient(180deg, #1fa3a3 0%, #11666d 50%, #0b3c47 100%)";
export const headBar = {
  background: HEAD_BG,
  borderTop: "2px solid #3ff0f0",
  borderBottom: "1px solid #1d4f5e",
  textShadow: "0 1px 2px rgba(0,0,0,0.6)",
};

// same glass button as the mobile pages; h = height
export const glassBtn = (c, h = "32px") => ({ ...colorBtn(c, h), flex: "0 0 auto" });

// plain CSS versions (for pages styled with style={{}} instead of sx)
export const fieldCss = { background: FIELD_BG, border: FIELD_BORDER, boxShadow: FIELD_SHADOW };
export const headCss = { background: HEAD_BG, borderTop: "2px solid #3ff0f0", borderBottom: "1px solid #1d4f5e", textShadow: "0 1px 2px rgba(0,0,0,0.6)" };
