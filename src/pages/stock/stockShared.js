import { createTheme } from "@mui/material/styles";
import dayjs from "dayjs";

export const stockTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#00d7d7", contrastText: "#ffffff" },
    background: { default: "#0E1729", paper: "#0b1120" },
    text: { primary: "#ffffff", secondary: "#8faac8" },
  },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: "none", borderRadius: 0, fontWeight: 600 } } },
    MuiPaper: { styleOverrides: { root: { borderRadius: 0, backgroundImage: "none" } } },
  },
});

export const darkField = {
  bgcolor: "#223344",
  borderRadius: "0px",
  border: "1px solid #4D5E69",
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiOutlinedInput-root": { color: "#ffffff !important", height: "32px", fontSize: "13px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "4px 8px", color: "#ffffff !important", WebkitTextFillColor: "#ffffff !important", fontSize: "13px" },
  "& .MuiSvgIcon-root": { color: "#8899bb" },
};

export const headCell = { fontWeight: 700, py: 0.8, px: 1.2, color: "#8faac8", fontSize: "11px", whiteSpace: "nowrap", borderBottom: "1px solid #4D5E69" };
export const bodyCell = { py: 0.6, px: 1.2, borderBottom: "1px solid #1d2a3a", verticalAlign: "middle" };
export const fieldLabel = { fontSize: "11px", color: "#8faac8", mb: 0.4, fontWeight: 600 };
export const smallBtn = { bgcolor: "#1a2236", color: "#00d7d7", border: "1px solid #4D5E69", fontSize: "11px", height: 28, "&:hover": { bgcolor: "#223344" } };

export const money = (v) => parseFloat(v || 0).toFixed(2);
export const today = () => dayjs().format("YYYY-MM-DD");
export const fmtDate = (v) => (v ? dayjs(v).format("DD-MM-YYYY") : "-");
export const fmtDateTime = (v) => (v ? dayjs(v).format("DD-MM-YYYY hh:mm A") : "");
export const LOW_STOCK = 10;

export const downloadCsv = (fileName, header, lines) => {
  const csv = [header, ...lines]
    .map((cols) => cols.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
};
