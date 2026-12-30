import React, { useEffect, useState } from "react";
import { Box, Paper, Typography, Tabs, Tab } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { useSearchParams } from "react-router-dom";
import { stockTheme } from "./stockShared";
import StockBalance from "./StockBalance";
import StockSales from "./StockSales";
import StockInEntry from "../StockInEntry";
import BeveragesReport from "../reports/BeveragesReport";
import API from "../../API/API";

const api = new API();

const ALL_TABS = [
  { key: "sales", label: "SALE ENTRY" },
  { key: "balance", label: "STOCK BALANCE", adminOnly: true, accessKey: "stock-balance" },
  { key: "in", label: "STOCK IN" },
  { key: "report", label: "BEVERAGES REPORT", adminOnly: true, accessKey: "stock-beverages-report" },
];

// "user" role: no Stock Balance / Beverages Report tabs.
// "admin" role: those tabs only when ticked in Masters > Admin Access (BEVERAGES group).
const getRole = () => {
  let role = localStorage.getItem("role") || "";
  try { role = JSON.parse(localStorage.getItem("user") || "{}")?.role || role; } catch (_) { /* keep stored role */ }
  return String(role).toLowerCase();
};

/**
 * Stock page: present stock, stock in entries and sales (with sale report) in one place.
 * Each tab loads fresh when opened, so balance always reflects the latest stock in / sales.
 */
export default function StockManagement() {
  const role = getRole();
  const [adminHidden, setAdminHidden] = useState(null); // null = still loading (admin only)
  useEffect(() => {
    if (role !== "admin") return;
    api.get("api/admin-access", null, true)
      .then((res) => { const h = res?.data?.hidden || []; setAdminHidden(Array.isArray(h) ? h : []); })
      .catch(() => setAdminHidden([]));
  }, [role]);
  const TABS = ALL_TABS.filter((t) => {
    if (!t.adminOnly) return true;
    if (role === "user") return false;
    if (role === "admin") return adminHidden !== null && !adminHidden.includes(t.accessKey);
    return true;
  });
  const [params, setParams] = useSearchParams();
  // the sale report now sits under Sale Create, so an old "sale-report" link opens that tab
  const asked = params.get("tab") === "sale-report" ? "sales" : params.get("tab");
  const initial = TABS.some((t) => t.key === asked) ? asked : "sales";
  const [tab, setTab] = useState(initial);
  const [editSale, setEditSale] = useState(null); // sale opened from the report's Edit button
  const [reportKey, setReportKey] = useState(0); // bumped after a save so the report below reloads

  const changeTab = (_, value) => {
    setTab(value);
    setParams({ tab: value }, { replace: true });
    if (value !== "sales") setEditSale(null);
  };

  // Edit in the report fills the sale form above it
  const openEdit = (sale) => {
    setEditSale(sale);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <ThemeProvider theme={stockTheme}>
      <Box sx={{ width: "100%", minHeight: "calc(100vh - 70px)", bgcolor: "#0E1729", py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 2 }, color: "#ffffff" }}>
        <Paper elevation={0} sx={{ bgcolor: "#0b1120", border: "1px solid #4D5E69", overflow: "hidden" }}>
          <Box sx={{ bgcolor: "#2C8D8D", py: 0.8, px: 2, borderBottom: "1px solid #4D5E69" }}>
            <Typography sx={{ color: "#ffffff", fontSize: "14px", fontWeight: 600 }}>Stock Management</Typography>
          </Box>

          <Tabs
            value={tab}
            onChange={changeTab}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              borderBottom: "1px solid #4D5E69",
              bgcolor: "#111C31",
              minHeight: 40,
              "& .MuiTab-root": { color: "#8faac8", fontWeight: 700, fontSize: "12px", minHeight: 40, px: 3 },
              "& .Mui-selected": { color: "#00d7d7 !important", bgcolor: "rgba(0,215,215,0.08)" },
              "& .MuiTabs-indicator": { bgcolor: "#00d7d7", height: 3 },
            }}
          >
            {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
          </Tabs>

          <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            {tab === "balance" && TABS.some((t) => t.key === "balance") && <StockBalance />}
            {tab === "in" && <StockInEntry embedded />}
            {tab === "report" && TABS.some((t) => t.key === "report") && <BeveragesReport embedded />}
            {tab === "sales" && (
              <>
                <StockSales mode="create" editSale={editSale} onDone={() => { setEditSale(null); setReportKey((k) => k + 1); }} />
                {/* sale report under the sale form */}
                <Box sx={{ mt: 3, pt: 2.5, borderTop: "1px solid #4D5E69" }}>
                  <Typography sx={{ fontSize: "14px", fontWeight: 700, color: "#00d7d7", mb: 1.5 }}>SALE REPORT</Typography>
                  <StockSales mode="report" onEdit={openEdit} reloadKey={reportKey} />
                </Box>
              </>
            )}
          </Box>
        </Paper>
      </Box>
    </ThemeProvider>
  );
}
