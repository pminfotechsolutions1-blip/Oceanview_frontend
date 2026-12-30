import { useState, useEffect, useContext, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { MasterFormSlot } from "./masterFormSlot";
import { colorBtn } from "../pages/mobile/mobileButton";
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper,
  TextField, Checkbox, Select, MenuItem, IconButton, InputAdornment
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import API from "../API/API";
import { fetchCachedMaster } from "../API/masterCache";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

// Premium Theme Colors matching the design
const mainBg = "#070d19";
const cardBg = "#0f172a";
const borderColor = "#2b3e64";
const headerTeal = "#0d9488";

const styles = {
  container: {
    bgcolor: `${mainBg} !important`,
    color: "#ffffff !important",
    p: "0px !important"
  },
  card: {
    bgcolor: `${cardBg} !important`,
    border: `1px solid ${borderColor} !important`,
    borderRadius: "6px !important",
    overflow: "hidden !important",
    boxShadow: "none !important"
  },
  header: {
    bgcolor: "#111C31 !important",
    backgroundImage: "linear-gradient(0deg, rgba(0,215,215,0.18) 0%, rgba(0,215,215,0) 100%)",
    color: "#ffffff !important",
    px: 1.8,
    minHeight: 46,
    fontSize: "13px !important",
    fontWeight: "bold !important",
    letterSpacing: "0.5px !important",
    textTransform: "uppercase !important",
    borderBottom: "1px solid #00d7d7 !important"
  },
  formContent: {
    py: 1.2,
    px: 2.5,
    display: "flex",
    flexDirection: "column",
    gap: 0.8,
    width: "100%",
    boxSizing: "border-box"
  },
  formRow: {
    display: "grid",
    gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
    gap: 1.2,
    width: "100%",
    alignItems: "start"
  },
  sectionBox: {
    border: `1px solid ${borderColor} !important`,
    borderRadius: "6px !important",
    p: 1.2,
    bgcolor: "#0b1220 !important",
    display: "flex",
    flexDirection: "column",
    gap: 0.8
  },
  label: {
    color: "#01a1a2 !important",
    fontSize: "11.5px !important",
    fontWeight: "600 !important",
    mb: "2px !important",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    textTransform: "capitalize !important"
  },
  // box title sitting just above the box (outside it)
  legend: {
    color: "#01a1a2 !important",
    fontSize: "11.5px !important",
    fontWeight: "600 !important",
    lineHeight: "14px !important",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    alignSelf: "flex-start",
    maxWidth: "100%",
    mt: "-24px !important", // fully above the box, outside it
    mb: "3px !important",
    px: 0,
    bgcolor: "transparent",
    position: "relative",
    zIndex: 1
  },
  input: {
    bgcolor: "#002831 !important",
    borderRadius: "4px !important",
    "& .MuiInputBase-root": {
      bgcolor: "#002831 !important",
      borderRadius: "4px !important",
      minHeight: "28px !important",
      border: "none !important" // only the thin teal outline below
    },
    "& .MuiOutlinedInput-notchedOutline": {
      border: "1px solid rgba(0,215,215,0.45) !important"
    },
    "& hover .MuiOutlinedInput-notchedOutline": {
      border: "1px solid #3b82f6 !important"
    },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
      border: `1px solid ${headerTeal} !important`
    },
    "& .MuiInputBase-input": {
      color: "#ffffff !important",
      fontSize: "12.5px !important",
      p: "5px 8px !important",
      textTransform: "uppercase !important"
    },
    "& .MuiInputBase-input.Mui-disabled": {
      WebkitTextFillColor: "#64748b !important"
    }
  },
  select: {
    width: "100% !important",
    minHeight: "28px !important",
    bgcolor: "#002831 !important",
    borderRadius: "4px !important",
    "& .MuiOutlinedInput-notchedOutline": {
      border: "1px solid rgba(0,215,215,0.45) !important"
    },
    "& hover .MuiOutlinedInput-notchedOutline": {
      border: "1px solid #3b82f6 !important"
    },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
      border: `1px solid ${headerTeal} !important`
    },
    "& .MuiSelect-select": {
      color: "#bdf4ff !important",
      fontSize: "11px !important",
      fontStyle: "normal !important",
      p: "5px 28px 5px 8px !important",
      textTransform: "none !important"
    },
    "& .MuiSvgIcon-root": {
      color: "#bdf4ff !important"
    }
  },
  checkboxGroupContainer: {
    border: "1px solid rgba(0,215,215,0.6) !important",
    borderRadius: "6px !important",
    p: 0.8,
    bgcolor: "#112136 !important",
    backgroundImage: "linear-gradient(0deg, #112136 0%, #134f58 100%) !important",
    boxShadow: "none",
    display: "flex",
    flexDirection: "column",
    gap: 0.3,
    minHeight: "54px !important",
    height: "100%",
    flex: "1 1 170px",
    justifyContent: "space-between",
    boxSizing: "border-box"
  },
  checkboxGroupTitle: {
    fontSize: "12px !important",
    fontWeight: "400 !important",
    color: "#01a1a2 !important",
    textTransform: "none !important",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis"
  },
  checkboxItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 0.5,
    cursor: "pointer",
    userSelect: "none"
  },
  checkboxLabel: {
    fontSize: "10.5px !important",
    fontWeight: "400 !important",
    color: "#54d7ef !important",
    textTransform: "none !important",
    whiteSpace: "nowrap"
  },
  tableContainer: {
    bgcolor: `${cardBg} !important`,
    border: `1px solid ${borderColor} !important`,
    borderRadius: "6px !important",
    boxShadow: "none !important"
  },
  tableHeaderCell: {
    bgcolor: "#101e3d !important",
    color: "#ffffff !important",
    fontWeight: "700 !important",
    fontSize: "9px !important",
    textTransform: "uppercase !important",
    borderBottom: `2px solid ${borderColor} !important`,
    borderRight: `1px solid ${borderColor} !important`,
    p: "4px 6px !important",
    lineHeight: "1.2 !important",
    height: "auto !important",
    textAlign: "center !important"
  },
  tableBodyCell: {
    color: "#ffffff !important",
    fontSize: "10px !important",
    borderBottom: `1px solid ${borderColor} !important`,
    borderRight: `1px solid ${borderColor} !important`,
    p: "8px 6px !important",
    textAlign: "center !important"
  },
  btnSave: {
    bgcolor: "#8bc34a !important",
    color: "#000000 !important",
    fontWeight: "bold !important",
    fontSize: "12px !important",
    px: 4,
    py: 0.4,
    borderRadius: "4px !important",
    textTransform: "uppercase !important",
    "&:hover": {
      bgcolor: "#7cb342 !important"
    }
  },
  btnClose: {
    bgcolor: "#e91e63 !important",
    color: "#ffffff !important",
    fontWeight: "bold !important",
    fontSize: "12px !important",
    px: 4,
    py: 0.4,
    borderRadius: "4px !important",
    textTransform: "uppercase !important",
    "&:hover": {
      bgcolor: "#d81b60 !important"
    }
  }
};

// dropdown list: same shade as the form boxes, light-cyan small text
const selectMenuProps = {
  PaperProps: {
    sx: {
      bgcolor: '#112136',
      backgroundImage: 'linear-gradient(180deg, #112136 0%, #134f58 100%)',
      border: '1px solid rgba(0,215,215,0.6)',
      borderRadius: '6px',
      boxShadow: 'none',
      maxHeight: 300,
      '& .MuiMenuItem-root': { color: '#bdf4ff !important', fontSize: '12px !important', minHeight: '30px !important', py: 0.5 },
      '& .MuiMenuItem-root:hover': { bgcolor: 'rgba(0,215,215,0.15)' },
      '& .MuiMenuItem-root.Mui-selected': { bgcolor: 'rgba(0,215,215,0.25) !important' }
    }
  }
};
const TimeSelect12hr = ({ value, onChange, allowNone = false }) => {
  // allowNone: "00" hour = not set (saved as empty) -> e.g. no early check-in
  const isNone = allowNone && !value;
  const [h24, m] = (value || "00:00").split(":");
  let h12 = parseInt(h24);
  const period = h12 >= 12 ? "PM" : "AM";
  h12 = h12 % 12 || 12;
  const h12Str = isNone ? "00" : String(h12).padStart(2, '0');

  const handleHChange = (newH12) => {
    if (newH12 === "00") { onChange(""); return; }
    let nextH24 = parseInt(newH12);
    if (period === "PM" && nextH24 < 12) nextH24 += 12;
    if (period === "AM" && nextH24 === 12) nextH24 = 0;
    onChange(`${String(nextH24).padStart(2, '0')}:${m}`);
  };

  const handleMChange = (newM) => {
    onChange(`${h24}:${newM}`);
  };

  const handlePeriodChange = (newPeriod) => {
    let nextH24 = parseInt(h12);
    if (newPeriod === "PM" && nextH24 < 12) nextH24 += 12;
    if (newPeriod === "AM" && nextH24 === 12) nextH24 = 0;
    onChange(`${String(nextH24).padStart(2, '0')}:${m}`);
  };

  return (
    <Box sx={{
      display: 'flex',
      alignItems: 'center',
      border: '1px solid rgba(0,215,215,0.45) !important',
      borderRadius: '4px !important',
      px: 0.5,
      bgcolor: '#002831 !important',
      height: '30px !important',
      width: '100%',
      boxSizing: 'border-box',
      justifyContent: 'center'
    }}>
      <Select
        size="small"
        variant="standard"
        value={h12Str}
        onChange={e => handleHChange(e.target.value)}
        sx={{ fontSize: '12.5px', color: '#bdf4ff', width: 22, textAlign: 'center', '& .MuiSelect-select': { color: '#bdf4ff !important', fontSize: '12.5px !important', pr: '0 !important', pl: '0 !important', minWidth: '0 !important', textAlign: 'center' } }}
        disableUnderline
        IconComponent={() => null}
        MenuProps={selectMenuProps}
      >
        {allowNone && <MenuItem key="00" value="00" sx={{ color: '#fff' }}>00</MenuItem>}
        {Array.from({ length: 12 }).map((_, i) => {
          const val = String(i + 1).padStart(2, '0');
          return <MenuItem key={val} value={val} sx={{ color: '#fff' }}>{val}</MenuItem>;
        })}
      </Select>
      <Typography sx={{ mx: 0.25, fontWeight: 'bold', fontSize: '12.5px', color: '#bdf4ff !important', mt: -0.2 }}>:</Typography>
      <Select
        size="small"
        variant="standard"
        value={m}
        disabled={isNone}
        onChange={e => handleMChange(e.target.value)}
        sx={{ fontSize: '12.5px', color: '#bdf4ff', width: 22, textAlign: 'center', '& .MuiSelect-select': { color: '#bdf4ff !important', fontSize: '12.5px !important', pr: '0 !important', pl: '0 !important', minWidth: '0 !important', textAlign: 'center' } }}
        disableUnderline
        IconComponent={() => null}
        MenuProps={selectMenuProps}
      >
        {Array.from({ length: 60 }).map((_, i) => {
          const val = String(i).padStart(2, '0');
          return <MenuItem key={val} value={val} sx={{ color: '#fff' }}>{val}</MenuItem>;
        })}
      </Select>
      {!isNone && <Select
        size="small"
        variant="standard"
        value={period}
        onChange={e => handlePeriodChange(e.target.value)}
        sx={{ fontSize: '12.5px', fontWeight: 400, ml: 0.6, width: 24, color: '#bdf4ff', '& .MuiSelect-select': { fontSize: '12.5px !important', fontWeight: '400 !important', color: '#bdf4ff !important', pr: '0 !important', pl: '0 !important', minWidth: '0 !important' } }}
        disableUnderline
        IconComponent={() => null}
        MenuProps={selectMenuProps}
      >
        <MenuItem value="AM" sx={{ fontSize: '11px', fontWeight: 'bold', color: '#22c55e' }}>AM</MenuItem>
        <MenuItem value="PM" sx={{ fontSize: '11px', fontWeight: 'bold', color: '#ef4444' }}>PM</MenuItem>
      </Select>}
    </Box>
  );
};

const DurationSelect = ({ value, onChange }) => {
  const [h, m] = (value || "00:00").split(":");
  return (
    <Box sx={{
      display: 'flex',
      alignItems: 'center',
      border: '1px solid rgba(0,215,215,0.45) !important',
      borderRadius: '4px !important',
      px: 0.5,
      bgcolor: '#002831 !important',
      height: '30px !important',
      width: '100%',
      boxSizing: 'border-box',
      justifyContent: 'center'
    }}>
      <Select
        size="small"
        variant="standard"
        value={h}
        onChange={e => onChange(`${e.target.value}:${m}`)}
        sx={{ fontSize: '12.5px', color: '#bdf4ff', width: 22, textAlign: 'center', '& .MuiSelect-select': { color: '#bdf4ff !important', fontSize: '12.5px !important', pr: '0 !important', pl: '0 !important', minWidth: '0 !important', textAlign: 'center' } }}
        disableUnderline
        IconComponent={() => null}
        MenuProps={selectMenuProps}
      >
        {Array.from({ length: 24 }).map((_, i) => (
          <MenuItem key={i} value={String(i).padStart(2, '0')} sx={{ color: '#fff' }}>
            {String(i).padStart(2, '0')}
          </MenuItem>
        ))}
      </Select>
      <Typography sx={{ mx: 0.25, fontWeight: 'bold', fontSize: '12.5px', color: '#bdf4ff !important', mt: -0.2 }}>:</Typography>
      <Select
        size="small"
        variant="standard"
        value={m}
        onChange={e => onChange(`${h}:${e.target.value}`)}
        sx={{ fontSize: '12.5px', color: '#bdf4ff', width: 22, textAlign: 'center', '& .MuiSelect-select': { color: '#bdf4ff !important', fontSize: '12.5px !important', pr: '0 !important', pl: '0 !important', minWidth: '0 !important', textAlign: 'center' } }}
        disableUnderline
        IconComponent={() => null}
        MenuProps={selectMenuProps}
      >
        {Array.from({ length: 60 }).map((_, i) => (
          <MenuItem key={i} value={String(i).padStart(2, '0')} sx={{ color: '#fff' }}>
            {String(i).padStart(2, '0')}
          </MenuItem>
        ))}
      </Select>
    </Box>
  );
};

const format12hr = (timeStr) => {
  if (!timeStr || !timeStr.includes(":")) return timeStr;
  const [h, m] = timeStr.split(":");
  let hour = parseInt(h);
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${String(hour).padStart(2, '0')}:${m} ${period}`;
};

export default function CompaniesMaster() {
  const [companies, setCompanies] = useState([]);
  const [editId, setEditId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  // Masters page gives a box at the top right (beside the master buttons); the form opens there
  const { slot, setActive } = useContext(MasterFormSlot);
  useEffect(() => { setActive(formOpen); }, [formOpen, setActive]);
  useEffect(() => () => setActive(false), [setActive]);
  useEffect(() => {
    if (formOpen && slot) { slot.scrollTop = 0; slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }, [formOpen, editId, slot]);
  const inSlot = (node) => (slot ? createPortal(node, slot) : node);

  const [options, setOptions] = useState({
    roomTypes: [], bookingTypes: [], referenceOptions: [], remarkOptions: [],
    foodPlans: [], paymentModes: [], companiesList: [], paymentStatuses: [],
    invoiceGenerateOptions: [], personCounts: [], grossAmountOptions: [],
    bookingIdCodes: [], guestNameOptions: [], guestPhoneOptions: [], bookingIdMethods: []
  });

  const [personChecks, setPersonChecks] = useState([false, false, false, false]);

  const [formData, setFormData] = useState({
    company_name: "", booking_type: "", room_type: "", payment_mode: "", payment_status: "", food_plan: "",
    res_reference_method: "", upd_reference_method: "", res_remark_method: "", upd_remark_method: "",
    res_guest_name_method: "", upd_guest_name_method: "",
    res_phone_no_method: "", upd_phone_no_method: "",
    res_booking_id_method: "", upd_booking_id_method: "",
    res_gross_amount_method: "", upd_gross_amount_method: "",
    ota_name: "", booking_id_code: "",
    id_start_no: "1", id_padding: "4", id_suffix: "",
    checkout_blinking_time: "00:00",
    bill_generate: "",
    complimentary_water_bottle: ""
  });

  useEffect(() => {
    fetchCompanies();
    fetchAllMasterOptions();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await api.get("api/company-masters", null, true);
      let data = res?.data?.data || res?.data || [];
      if (Array.isArray(data)) {
        data.sort((a, b) => {
          const nameA = (a.company_name || "").toUpperCase();
          const nameB = (b.company_name || "").toUpperCase();
          if (nameA === "WALKIN" && nameB !== "WALKIN") return -1;
          if (nameA !== "WALKIN" && nameB === "WALKIN") return 1;
          return nameA.localeCompare(nameB);
        });
      }
      setCompanies(data);
    } catch (error) { }
  };

  const fetchAllMasterOptions = async () => {
    const routes = [
      "api/room-types", "api/booking-types", "api/reference-options", "api/remark-options",
      "api/food-plans", "api/payment-modes", "api/companies", "api/payment-statuses",
      "api/invoice-generates", "api/person-counts", "api/total-gross-options",
      "api/booking-id-codes", "api/booking-guest-name-options", "api/booking-guest-phone-options",
      "api/booking-id-options", "api/ota-commission-structures"
    ];
    const data = await Promise.all(routes.map(r => fetchCachedMaster(r, true)));
    setOptions({
      roomTypes: data[0] || [], bookingTypes: data[1] || [], referenceOptions: data[2] || [], remarkOptions: data[3] || [],
      foodPlans: data[4] || [], paymentModes: data[5] || [], companiesList: data[6] || [], paymentStatuses: data[7] || [],
      invoiceGenerateOptions: data[8] || [], personCounts: data[9] || [], grossAmountOptions: data[10] || [],
      bookingIdCodes: data[11] || [], guestNameOptions: data[12] || [], guestPhoneOptions: data[13] || [],
      bookingIdMethods: data[14] || [], otaCommissions: data[15] || []
    });
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCheckboxToggle = (field, itemValue) => {
    setFormData(prev => {
      let currentVal = prev[field] || "";
      let parts = currentVal.split(",").map(s => s.trim()).filter(Boolean);

      const val = itemValue.toUpperCase();
      const isMethodField = field.toLowerCase().includes("_method");
      const isCurrentlyChecked = parts.some(p => p.toUpperCase() === val);

      if (isMethodField) {
        const isHide = val === "HIDE";
        const isPrimary = ["COPY PASTE", "TEXT", "BOTH"].includes(val);
        const isRuleSet = !isHide && !isPrimary;

        if (isHide) {
          return { ...prev, [field]: isCurrentlyChecked ? "" : "HIDE" };
        }

        parts = parts.filter(p => p.toUpperCase() !== "HIDE");

        if (!isCurrentlyChecked) {
          if (isPrimary) {
            parts = parts.filter(p => !["COPY PASTE", "TEXT", "BOTH"].includes(p.toUpperCase()));
          }
          if (isRuleSet) {
            if (["ALPHANUMERIC", "NUMERIC", "ALPHABET"].includes(val)) {
              parts = parts.filter(p => !["ALPHANUMERIC", "NUMERIC", "ALPHABET"].includes(p.toUpperCase()));
            }
          }
          parts.push(itemValue);
        } else {
          parts = parts.filter(p => p.toUpperCase() !== val);
        }
      } else {
        if (isCurrentlyChecked) {
          parts = parts.filter(p => p.toUpperCase() !== val);
        } else {
          parts.push(itemValue);
        }
      }

      return { ...prev, [field]: parts.join(", ") };
    });
  };

  const isChecked = (field, itemValue) => {
    const val = formData[field] || "";
    return val.split(",").map(s => s.trim().toUpperCase()).includes(String(itemValue).toUpperCase());
  };

  const handleEdit = (comp) => {
    setEditId(comp.id);
    const splitVal = (val, idx) => {
      if (!val) return "";
      const sVal = String(val);
      let part = "";
      if (sVal.includes("|")) {
        const sections = sVal.split("|");
        part = (sections[idx] || "").trim().toUpperCase();
      } else {
        part = sVal.trim().toUpperCase();
      }
      const uniqueItems = Array.from(new Set(part.split(",").map(s => s.trim()))).filter(Boolean);
      return uniqueItems.join(", ");
    };

    setFormData({
      ...comp,
      company_name: comp.company_name || "",
      booking_type: comp.booking_types || comp.booking_type || "",
      room_type: comp.room_types || comp.room_type || "",
      payment_mode: comp.payment_modes || comp.payment_mode || "",
      payment_status: comp.payment_statuses || comp.payment_status || comp.payment_type || "",
      food_plan: comp.breakfast_plans || comp.food_plan || "",
      ota_name: comp.ota_name || "",
      booking_id_code: comp.booking_id_code || comp.booking_id_details || comp.booking_id_prefix || comp.prefix_code || comp.code || "",
      res_reference_method: splitVal(comp.reference, 0),
      upd_reference_method: splitVal(comp.reference, 1),
      res_remark_method: splitVal(comp.remark, 0),
      upd_remark_method: splitVal(comp.remark, 1),
      res_guest_name_method: splitVal(comp.guest_name, 0),
      upd_guest_name_method: splitVal(comp.guest_name, 1),
      res_phone_no_method: splitVal(comp.phone_no, 0),
      upd_phone_no_method: splitVal(comp.phone_no, 1),
      res_booking_id_method: splitVal(comp.booking_id_method, 0),
      upd_booking_id_method: splitVal(comp.booking_id_method, 1),
      res_gross_amount_method: splitVal(comp.gross_amount, 0),
      upd_gross_amount_method: splitVal(comp.gross_amount, 1),
      id_start_no: comp.id_start_no || "1",
      id_padding: comp.id_padding || "4",
      id_suffix: comp.id_suffix || "",
      checkout_blinking_time: comp.checkout_blinking_time || "00:00",
      bill_generate: comp.bill_generate || "YES",
      complimentary_water_bottle: comp.complimentary_water_bottle || "NO"
    });

    const countsRaw = comp.allowed_person_counts || comp.person_counts || "";
    let countsArr = String(countsRaw).split(",").map(s => parseInt(s.trim())).filter(n => (n >= 1 && n <= 4));

    if (countsArr.length === 0) {
      // a saved rate (0 included) = that person count is offered; empty (null) = not applicable
      const hasRate = (v) => v !== null && v !== undefined && v !== "";
      if (hasRate(comp.single_person_rate)) countsArr.push(1);
      if (hasRate(comp.double_person_rate)) countsArr.push(2);
      if (hasRate(comp.triple_person_rate)) countsArr.push(3);
      if (hasRate(comp.quad_person_rate)) countsArr.push(4);
    }

    const newChecks = [false, false, false, false];
    if (countsArr.length > 0) {
      countsArr.forEach(c => { newChecks[c - 1] = true; });
    }
    setPersonChecks(newChecks);

    if (options.otaCommissions) {
      const extraData = {};
      options.otaCommissions.forEach(comm => {
        const label = comm.name || "";
        const key = String(label).toLowerCase().replace(/ /g, '_');
        if (key.includes('commission_gst') || key.includes('commisson_gst') || key === 'commission_gst') extraData[key] = comp.gst_on_commission_percentage || "";
        else if (key.includes('commission') || key.includes('commisson')) extraData[key] = comp.commission_percentage || "";
        else if (key.includes('tds')) extraData[key] = comp.tds_percentage || "";
        else if (key.includes('tcs')) extraData[key] = comp.tcs_percentage || "";
        else if (key.includes('gst') || key.includes('tax') || comm.is_tax) extraData[key] = comp.gst_percentage || "";
      });
      setFormData(prev => ({ ...prev, ...extraData }));
    }
    setFormOpen(true);
  };

  const openCreate = () => { handleReset(); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); handleReset(); };

  const handleReset = () => {
    setEditId(null);
    const baseFormData = {
      company_name: "", booking_type: "", room_type: "", payment_mode: "", payment_status: "", food_plan: "",
      res_reference_method: "", upd_reference_method: "", res_remark_method: "", upd_remark_method: "",
      res_guest_name_method: "", upd_guest_name_method: "",
      res_phone_no_method: "", upd_phone_no_method: "",
      res_booking_id_method: "", upd_booking_id_method: "",
      res_gross_amount_method: "", upd_gross_amount_method: "",
      single_person_rate: "", double_person_rate: "", triple_person_rate: "", quad_person_rate: "",
      check_in_time: "", check_out_time: "", time_set: "", early_check_in_amount: "", ota_name: "", booking_id_code: "",
      id_start_no: "1", id_padding: "4", id_suffix: "",
      checkout_blinking_time: "00:00",
      bill_generate: "",
      complimentary_water_bottle: ""
    };

    if (options.otaCommissions) {
      options.otaCommissions.forEach(comm => {
        const key = String(comm.name || "").toLowerCase().replace(/ /g, '_');
        baseFormData[key] = "";
      });
    }

    setFormData(baseFormData);
    setPersonChecks([false, false, false, false]);
  };

  const handleSubmit = async () => {
    if (!formData.company_name) return toast.error("Select Company");

    let customGst = null, customComm = null, customTds = null, customTcs = null, customGstMain = null;
    if (options.otaCommissions) {
      options.otaCommissions.forEach(comm => {
        const key = String(comm.name || "").toLowerCase().replace(/ /g, '_');
        if (formData[key] !== undefined && formData[key] !== null && formData[key] !== "") {
          const val = Number(formData[key] || 0);
          if (key.includes('commission_gst') || key.includes('commisson_gst')) customGst = val;
          else if (key.includes('commission') || key.includes('commisson')) customComm = val;
          else if (key.includes('tds')) customTds = val;
          else if (key.includes('tcs')) customTcs = val;
          else if (key.includes('gst') || key.includes('tax') || comm.is_tax) customGstMain = val;
        }
      });
    }

    const payload = {
      ...formData,
      booking_types: formData.booking_type, room_types: formData.room_type,
      payment_modes: formData.payment_mode, payment_statuses: formData.payment_status, breakfast_plans: formData.food_plan,
      reference: formData.res_reference_method,
      remark: formData.res_remark_method,
      guest_name: formData.res_guest_name_method,
      phone_no: formData.res_phone_no_method,
      booking_id_method: formData.res_booking_id_method,
      gross_amount: formData.res_gross_amount_method,
      payment_type: formData.payment_status || "PAID",
      payment_mode: formData.payment_mode || "UPI",

      // unticked or left empty = not applicable (null, shown N/A); a typed 0 stays 0
      ...Object.fromEntries(['single', 'double', 'triple', 'quad'].map((r, i) => {
        const raw = formData[`${r}_person_rate`];
        const empty = raw === null || raw === undefined || String(raw).trim() === "";
        return [`${r}_person_rate`, (!personChecks[i] || empty) ? null : Number(raw)];
      })),
      commission_percentage: customComm !== null ? customComm : Number(formData['commission'] || formData['commission_percentage'] || 0),
      gst_on_commission_percentage: customGst !== null ? customGst : Number(formData['commission_gst'] || formData['gst_on_commission_percentage'] || 0),
      tds_percentage: customTds !== null ? customTds : Number(formData['tds'] || formData['tds_percentage'] || 0),
      tcs_percentage: customTcs !== null ? customTcs : Number(formData['tcs'] || formData['tcs_percentage'] || 0),
      gst_percentage: customGstMain !== null ? customGstMain : Number(formData['gst'] || formData['gst_percentage'] || 0),
      id_start_no: Number(formData.id_start_no || 1),
      id_padding: Number(formData.id_padding || 4),
      id_suffix: formData.id_suffix || "",
      early_check_in_start_time: (formData.room_type || formData.booking_type || '').toUpperCase().includes('MULTIPLE') ? formData.early_check_in_start_time : "",
      early_check_in_end_time: (formData.room_type || formData.booking_type || '').toUpperCase().includes('MULTIPLE') ? formData.early_check_in_end_time : "",
      early_check_in_amount: (formData.room_type || formData.booking_type || '').toUpperCase().includes('MULTIPLE') ? (formData.early_check_in_amount || 0) : 0,
      bill_generate: formData.bill_generate || "YES",
      complimentary_water_bottle: formData.complimentary_water_bottle === "YES" ? "YES" : "NO",
      allowed_person_counts: personChecks.map((checked, i) => checked ? i + 1 : null).filter(Boolean).join(", ")
    };
    try {
      if (editId) await api.put(`api/company-masters/${editId}`, payload);
      else await api.post("api/company-masters", payload);
      toast.success(editId ? "Updated Successfully" : "Saved Successfully"); closeForm(); fetchCompanies();
    } catch (e) { toast.error("Submission Failed"); }
  };

  const deleteConfig = async (id) => {
    if (!await appConfirm("Delete this config?")) return;
    try { await api.delete(`api/company-masters/${id}`); toast.success("Deleted"); fetchCompanies(); } catch (e) { }
  };

  const getLabel = (o) => o.company_name || o.option_name || o.name || o.type_name || o.plan_name || o.mode_name || o.status_name || o.method_name || o.code || o.status || o.mode || o.label || o.title || "";

  const q = search.trim().toUpperCase();
  const filteredCompanies = !q ? companies : companies.filter(c =>
    [c.company_name, c.room_types, c.room_type, c.booking_types, c.booking_type, c.breakfast_plans, c.food_plan]
      .some(v => String(v || "").toUpperCase().includes(q)));

  // records box = header + exactly 2 rows (measured, so it fits at any zoom); the rest scroll inside
  const tableBoxRef = useRef(null);
  const [tableMaxH, setTableMaxH] = useState(160);
  useLayoutEffect(() => {
    const measure = () => {
      const box = tableBoxRef.current;
      if (!box) return;
      const head = box.querySelector('thead');
      const rows = Array.from(box.querySelectorAll('tbody tr')).slice(0, 2);
      if (!head || rows.length === 0) return;
      const sideBar = box.offsetHeight - box.clientHeight; // horizontal scrollbar + borders
      const h = head.offsetHeight + rows.reduce((s, r) => s + r.offsetHeight, 0) + sideBar;
      setTableMaxH(prev => (Math.abs(prev - h) > 1 ? h : prev));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [filteredCompanies.length, editId, formOpen]);

  const getCommissionKey = (type) => {
    const found = (options.otaCommissions || []).find(comm => {
      const name = String(comm.name || "").toLowerCase();
      if (type === 'commission') return (name.includes('commission') || name.includes('commisson')) && !name.includes('gst');
      if (type === 'gst') return name.includes('gst') || name.includes('tax') || comm.is_tax;
      if (type === 'tcs') return name.includes('tcs');
      if (type === 'tds') return name.includes('tds');
      return false;
    });
    return found ? String(found.name).toLowerCase().replace(/ /g, '_') : type;
  };

  const MethodBox = ({ label, optionsList, field }) => {
    return (
      // title above the box (outside it), like the other boxes
      <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minHeight: 'auto !important', justifyContent: 'flex-start' }}>
        <Typography sx={styles.legend} title={label}>{label}</Typography>
        <Box sx={{ display: 'flex', gap: 0.6, flexWrap: 'nowrap', justifyContent: 'space-around', mt: 0 }}>
          {optionsList.map(opt => {
            // shown as "Copy Paste" (small letters); the saved value stays as it is
            const displayName = String(opt.label || "").toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
            const dbVal = opt.value;
            const checked = isChecked(field, dbVal);
            return (
              <Box
                key={dbVal}
                onClick={() => handleCheckboxToggle(field, dbVal)}
                sx={styles.checkboxItem}
              >
                <Typography sx={styles.checkboxLabel}>{displayName}</Typography>
                <Checkbox
                  size="small"
                  checked={checked}
                  sx={{ p: 0, color: '#00d7d7', '& .MuiSvgIcon-root': { fontSize: 21 }, '&.Mui-checked': { color: '#00d7d7' } }}
                  onClick={e => e.stopPropagation()}
                  onChange={() => handleCheckboxToggle(field, dbVal)}
                />
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  };

  return (
    <Box sx={styles.container}>
      {/* Top bar: title + count, search, create */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', px: 1.5, py: 0.4, bgcolor: '#111C31', border: '1px solid #2b3e64', borderBottom: '1px solid #00d7d7', backgroundImage: 'linear-gradient(0deg, rgba(0,215,215,0.18) 0%, rgba(0,215,215,0) 100%)' }}>
        <Typography sx={{ fontSize: '13px', fontWeight: 'bold', color: '#fff', textTransform: 'uppercase', mr: 'auto', lineHeight: 1.2 }}>
          Company Settings
          <Box component="span" sx={{ ml: 1, fontSize: '12px', color: '#00d7d7' }}>({filteredCompanies.length})</Box>
        </Typography>
        <TextField
          size="small"
          placeholder="Search company / type / food plan"
          value={search}
          onChange={e => setSearch(e.target.value)}
          sx={{ ...styles.input, width: 280, '& .MuiInputBase-root': { ...styles.input['& .MuiInputBase-root'], minHeight: '26px !important', height: '26px' }, '& .MuiInputBase-input': { ...styles.input['& .MuiInputBase-input'], py: '2px !important' } }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#8faac8', fontSize: 18 }} /></InputAdornment>,
            endAdornment: search ? <IconButton size="small" onClick={() => setSearch("")} sx={{ color: '#8faac8', p: 0.3 }}><CloseIcon sx={{ fontSize: 16 }} /></IconButton> : null
          }}
        />
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}
          sx={{ ...colorBtn('#00d7d7', '28px'), flex: '0 0 auto', px: 2, minHeight: '28px !important', py: 0 }}>
          Create New
        </Button>
      </Box>

      {/* List on the left; the form opens beside it (right) only on Create New / Edit */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 2, alignItems: 'flex-start' }}>
      {formOpen && inSlot(
        <Box sx={slot ? {} : {
          order: { xs: 0, lg: 2 }, width: { xs: '100%', lg: 'auto' }, flex: { lg: '0 0 56%' }, minWidth: 0,
          position: { lg: 'sticky' }, top: 8, maxHeight: { lg: 'calc(100vh - 110px)' }, overflowY: { lg: 'auto' }
        }}>
          <Box sx={slot ? { ...styles.card, border: 'none !important', borderRadius: '0 !important', overflow: 'visible !important' } : styles.card}>
            <Box sx={styles.formContent}>

              {/* Row 1: Company Name, Booking Type, Room Type */}
              <Box sx={styles.formRow}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Company Name</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.company_name}
                    onChange={e => handleInputChange('company_name', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    {options.companiesList.map(c => {
                      const val = getLabel(c);
                      return <MenuItem key={c.id || val} value={val}>{val}</MenuItem>;
                    })}
                  </Select>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Booking Type</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.room_type}
                    onChange={e => handleInputChange('room_type', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    {options.roomTypes.map(c => {
                      const val = getLabel(c);
                      return <MenuItem key={c.id || val} value={val}>{val}</MenuItem>;
                    })}
                  </Select>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Room Type</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.booking_type}
                    onChange={e => handleInputChange('booking_type', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    {options.bookingTypes.map(c => {
                      const val = getLabel(c);
                      return <MenuItem key={c.id || val} value={val}>{val}</MenuItem>;
                    })}
                  </Select>
                </Box>
              </Box>

              {/* Row 2: Food Plan, Payment Status, Bill Generate */}
              <Box sx={styles.formRow}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Food Plan</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.food_plan}
                    onChange={e => handleInputChange('food_plan', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    {options.foodPlans.map(o => {
                      const val = getLabel(o);
                      return <MenuItem key={o.id || val} value={val}>{val}</MenuItem>;
                    })}
                  </Select>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Payment Status</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.payment_status}
                    onChange={e => handleInputChange('payment_status', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    {options.paymentStatuses.map(o => {
                      const val = getLabel(o);
                      return <MenuItem key={o.id || val} value={val}>{val}</MenuItem>;
                    })}
                  </Select>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Bill Generate</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.bill_generate}
                    onChange={e => handleInputChange('bill_generate', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    <MenuItem value="YES">YES</MenuItem>
                    <MenuItem value="NO">NO</MenuItem>
                  </Select>
                </Box>
              </Box>

              {/* Row 3b: Complimentary Water Bottle (YES = asked at check-in) */}
              <Box sx={styles.formRow}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={styles.label}>Complimentary Water Bottle</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.complimentary_water_bottle || ""}
                    displayEmpty
                    onChange={e => handleInputChange('complimentary_water_bottle', e.target.value)}
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value=""><em>-- Select --</em></MenuItem>
                    <MenuItem value="YES">YES</MenuItem>
                    <MenuItem value="NO">NO</MenuItem>
                  </Select>
                </Box>

              {/* Payment Mode Master (Label Top, Horizontally Aligned Checks) */}
              <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minWidth: 0, gridColumn: { sm: 'span 2' }, height: 'auto', minHeight: 'auto !important', alignSelf: 'end', justifyContent: 'flex-start' }}>
                <Typography sx={styles.legend}>Payment Mode Master</Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', mt: 0 }}>
                  {options.paymentModes.map(o => {
                    const val = getLabel(o);
                    const checked = isChecked('payment_mode', val);
                    return (
                      <Box
                        key={o.id || val}
                        onClick={() => handleCheckboxToggle('payment_mode', val)}
                        sx={styles.checkboxItem}
                      >
                        <Typography sx={styles.checkboxLabel}>{String(val || "").toUpperCase()}</Typography>
                        <Checkbox
                          size="small"
                          checked={checked}
                          sx={{ p: 0, color: '#00d7d7', '& .MuiSvgIcon-root': { fontSize: 21 }, '&.Mui-checked': { color: '#00d7d7' } }}
                          onClick={e => e.stopPropagation()}
                          onChange={() => handleCheckboxToggle('payment_mode', val)}
                        />
                      </Box>
                    );
                  })}
                </Box>
              </Box>
              </Box>

              {/* Row 5: No of Persons & Rate */}
              <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minHeight: 'auto !important', height: 'auto', flex: 'none', justifyContent: 'flex-start' }}>
                <Typography sx={styles.legend}>No of Persons & Rate</Typography>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', mt: 0.5 }}>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {[1, 2, 3, 4].map((n, i) => (
                      <Box
                        key={n}
                        onClick={() => {
                          const nP = [...personChecks];
                          nP[i] = !nP[i];
                          setPersonChecks(nP);
                        }}
                        sx={{
                          textAlign: 'center',
                          border: '1px solid rgba(0,215,215,0.45) !important',
                          p: 0.6,
                          borderRadius: '4px',
                          width: 40,
                          height: 52,
                          boxSizing: 'border-box',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          bgcolor: '#13304a',
                          backgroundImage: personChecks[i]
                            ? 'linear-gradient(0deg, #145a64 0%, #0b8e8e 100%)'
                            : 'linear-gradient(0deg, #132a40 0%, #134f58 100%)',
                          cursor: 'pointer'
                        }}
                      >
                        <Typography sx={{ fontSize: '12px', color: '#54d7ef', fontWeight: 'bold' }}>{n}</Typography>
                        <Checkbox
                          size="small"
                          checked={personChecks[i]}
                          sx={{ p: 0, color: '#00d7d7', '& .MuiSvgIcon-root': { fontSize: 21 }, '&.Mui-checked': { color: '#00d7d7' } }}
                          onClick={e => e.stopPropagation()}
                          onChange={e => {
                            const nP = [...personChecks];
                            nP[i] = e.target.checked;
                            setPersonChecks(nP);
                          }}
                        />
                      </Box>
                    ))}
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1, flex: 1 }}>
                    {['Single', 'Double', 'Triple', 'Quad'].map((r, i) => {
                      const isAllowed = personChecks[i];
                      return (
                        <Box key={r} sx={{ flex: 1, minWidth: 60 }}>
                          <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, textAlign: 'center' }}>
                            {r}
                          </Typography>
                          <TextField
                            size="small"
                            value={isAllowed ? (formData[`${r.toLowerCase()}_person_rate`] ?? "") : ""}
                            onChange={e => handleInputChange(`${r.toLowerCase()}_person_rate`, e.target.value)}
                            disabled={!isAllowed}
                            fullWidth
                            sx={styles.input}
                          />
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              </Box>

              {/* Row 6 + 7: Booking Timings and Early Check In Timings side by side */}
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'stretch' }}>
              <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minHeight: 'auto !important', height: 'auto', flex: '1 1 0', minWidth: 0, justifyContent: 'flex-start' }}>
                <Typography sx={styles.legend}>Booking Timings</Typography>
                {/* alone (no Early Check In): full width, wider gaps so the time boxes stay small */}
                <Box sx={{ ...styles.formRow, gap: ((formData.room_type || formData.booking_type || '').toUpperCase().includes('MULTIPLE')) ? 0.6 : 6, mt: 0.5 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>In Time Set</Typography>
                    <TimeSelect12hr allowNone value={formData.check_in_time} onChange={val => handleInputChange('check_in_time', val)} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Out Time Set</Typography>
                    <TimeSelect12hr allowNone value={formData.check_out_time} onChange={val => handleInputChange('check_out_time', val)} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Duration Time Set</Typography>
                    <DurationSelect value={formData.time_set} onChange={val => handleInputChange('time_set', val)} />
                  </Box>
                </Box>
              </Box>



              {/* Row 7: Early Check In Timings (Only for MULTIPLE DAY room/booking types) */}
              {((formData.room_type || formData.booking_type || '').toUpperCase().includes('MULTIPLE')) && (
                <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minHeight: 'auto !important', height: 'auto', flex: '1 1 0', minWidth: 0, justifyContent: 'flex-start' }}>
                  <Typography sx={styles.legend}>Early Check In Timings</Typography>
                  <Box sx={{ ...styles.formRow, gap: 0.6, mt: 0.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Start Time Set</Typography>
                      <TimeSelect12hr allowNone value={formData.early_check_in_start_time} onChange={val => handleInputChange('early_check_in_start_time', val)} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Start End Time Set</Typography>
                      <TimeSelect12hr allowNone value={formData.early_check_in_end_time} onChange={val => handleInputChange('early_check_in_end_time', val)} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '12px', color: '#54d7ef', mb: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Amount</Typography>
                      <TextField
                        size="small"
                        value={formData.early_check_in_amount || ""}
                        onChange={e => handleInputChange('early_check_in_amount', e.target.value)}
                        fullWidth
                        sx={styles.input}
                      />
                    </Box>
                  </Box>
                </Box>
              )}
              </Box>

              {/* Row 8: Gross Amount Method, Booking ID Method, Booking ID */}
              <Box sx={{ display: 'flex', flexWrap: 'nowrap', gap: 1, alignItems: 'stretch', '& > *': { flex: '1 1 auto !important', minWidth: 0 } }}>
                  <MethodBox
                    label="Groos Amount Method"
                    optionsList={(options.grossAmountOptions || []).map(o => {
                      const lab = getLabel(o);
                      return { label: lab, value: lab };
                    })}
                    field="res_gross_amount_method"
                  />
                  <MethodBox
                    label="Booking ID Method"
                    optionsList={(options.bookingIdMethods || [])
                      .filter(o => !["ALPHANUMERIC", "NUMERIC", "ALPHABET"].includes(getLabel(o).toUpperCase()))
                      .map(o => {
                        const lab = getLabel(o);
                        return { label: lab, value: lab };
                      })}
                    field="res_booking_id_method"
                  />
                  <MethodBox
                    label="Booking ID"
                    optionsList={(options.bookingIdMethods || [])
                      .filter(o => ["ALPHANUMERIC", "NUMERIC", "ALPHABET"].includes(getLabel(o).toUpperCase()))
                      .map(o => {
                        const lab = getLabel(o);
                        return { label: lab, value: lab };
                      })}
                    field="res_booking_id_method"
                  />
              </Box>

              {/* Prefix dropdown if ID Generate / Copy Paste selected or booking_id_code exists */}
              {(Boolean(formData.booking_id_code) || ((formData.res_booking_id_method || "").split(", ").some(m => ['ALPHANUMERIC', 'NUMERIC', 'ALPHABET', 'ID AUTO GENERATE', 'ID AUTO GENEARATE', 'COPY PASTE'].includes(m.toUpperCase())))) && (
                <Box>
                  <Typography sx={styles.label}>
                    {(formData.res_booking_id_method || "").toUpperCase().includes("ID AUTO") ? "Booking ID Details / Prefix Code" : "Booking ID Code"}
                  </Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={formData.booking_id_code || ""}
                    onChange={e => handleInputChange('booking_id_code', e.target.value)}
                    displayEmpty
                    sx={styles.select}
                    MenuProps={selectMenuProps}
                  >
                    <MenuItem value="">
                      <em>-- SELECT {((formData.res_booking_id_method || "").toUpperCase().includes("ID AUTO") || (formData.res_booking_id_method || "").toUpperCase().includes("COPY PASTE")) ? "PREFIX CODE" : "FROM MASTER"} --</em>
                    </MenuItem>
                    {(() => {
                      const list = [...(options.bookingIdCodes || [])];
                      const curCode = (formData.booking_id_code || "").trim();
                      if (curCode && !list.some(o => getLabel(o).trim().toUpperCase() === curCode.toUpperCase())) {
                        list.unshift({ code: curCode, name: curCode });
                      }
                      return list.map(o => {
                        const lab = getLabel(o);
                        return <MenuItem key={o.id || lab} value={lab}>{lab}</MenuItem>;
                      });
                    })()}
                  </Select>
                </Box>
              )}

              {/* Row 9: Guest Name, Guest Phone, Reference, Remark Methods */}
              <Box sx={{ display: 'flex', flexWrap: 'nowrap', gap: 1, alignItems: 'stretch', '& > *': { flex: '1 1 auto !important', minWidth: 0 } }}>
                  <MethodBox
                    label="Guest Name Method"
                    optionsList={(options.guestNameOptions || []).map(o => {
                      const lab = getLabel(o);
                      return { label: lab, value: lab };
                    })}
                    field="res_guest_name_method"
                  />
                  <MethodBox
                    label="Guest Phone No Method"
                    optionsList={(options.guestPhoneOptions || []).map(o => {
                      const lab = getLabel(o);
                      return { label: lab, value: lab };
                    })}
                    field="res_phone_no_method"
                  />
                  <MethodBox
                    label="Reference Method"
                    optionsList={(options.referenceOptions || []).map(o => {
                      const lab = getLabel(o);
                      return { label: lab, value: lab };
                    })}
                    field="res_reference_method"
                  />
                  <MethodBox
                    label="Remark Method"
                    optionsList={(options.remarkOptions || []).map(o => {
                      const lab = getLabel(o);
                      return { label: lab, value: lab };
                    })}
                    field="res_remark_method"
                  />
              </Box>

              {/* Row 11: GST on Commission (Includes IGST/CGST/SGST) */}
              {/* GST box on the left, Close & Save beside it (same row) */}
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'nowrap' }}>
              <Box sx={{ ...styles.checkboxGroupContainer, mt: '17px !important', minHeight: 'auto !important', height: 'auto', flex: '0 1 68%', minWidth: 0, justifyContent: 'flex-start' }}>
                <Typography sx={styles.legend}>GST on Commission (Includes IGST/CGST/SGST)</Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'nowrap', mt: 0.5 }}>
                  {[
                    { label: 'Commission %', type: 'commission' },
                    { label: 'GST%', type: 'gst' },
                    { label: 'TCS%', type: 'tcs' },
                    { label: 'TDS%', type: 'tds' }
                  ].map(item => {
                    const key = getCommissionKey(item.type);
                    return (
                      <Box key={item.type} sx={{ flex: '1 1 0', minWidth: 0 }}>
                        <Typography sx={{ fontSize: '11px', color: '#54d7ef', mb: 0.5, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.label}
                        </Typography>
                        <TextField
                          size="small"
                          value={formData[key] || ""}
                          onChange={e => handleInputChange(key, e.target.value)}
                          fullWidth
                          sx={styles.input}
                        />
                      </Box>
                    );
                  })}
                </Box>
              </Box>

              {/* Close & Save Buttons */}
              <Box sx={{ display: 'flex', gap: 2, flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Button
                  onClick={closeForm}
                  variant="contained"
                  sx={{ ...colorBtn('#ff0000', '36px'), flex: '0 0 auto', minWidth: 96, px: 3 }}
                >
                  Close
                </Button>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button
                    onClick={handleSubmit}
                    variant="contained"
                    sx={{ ...colorBtn(editId ? '#0eceff' : '#00be0d', '36px'), flex: '0 0 auto', minWidth: 96, px: 3 }}
                  >
                    {editId ? "Update" : "Save"}
                  </Button>
                </Box>
              </Box>
              </Box>

            </Box>
          </Box>
        </Box>
      )}

          {/* Configurations list */}
          <Box sx={{ order: 1, flex: 1, width: '100%', minWidth: 0 }}>
            {/* records scroll inside the table (header stays); the page itself does not move */}
            <TableContainer ref={tableBoxRef} component={Paper} elevation={0} sx={{ ...styles.tableContainer, maxHeight: formOpen ? tableMaxH : 'none', overflow: 'auto' }}>{/* form open (Create / Edit): 2 records; closed: all records */}
              {/* columns keep their natural width; the commission columns are reached by scrolling right */}
              <Table size="small" stickyHeader sx={{ minWidth: '100%', width: 'max-content' }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={styles.tableHeaderCell}>Edit</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Delete</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Company Name</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Booking Type</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Room Type</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Food Plan</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Single</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Double</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Triple</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Quad</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Booking Timings</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Total Hours</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Early Check In Timings</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Amount</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Commission%</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>GST%</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>TCS%</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>TDS%</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Payment Status</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Bill Generate</TableCell>
                    <TableCell sx={styles.tableHeaderCell}>Compl. Water Bottle</TableCell>
                    <TableCell sx={{ ...styles.tableHeaderCell, borderRight: 'none' }}>Payment Mode</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredCompanies.length === 0 && (
                    <TableRow><TableCell colSpan={22} sx={{ ...styles.tableBodyCell, textAlign: 'center', color: '#8faac8', py: 3 }}>{search ? 'No matching records' : 'No records - click CREATE NEW'}</TableCell></TableRow>
                  )}
                  {filteredCompanies.map((c, idx) => (
                    <TableRow
                      key={c.id || idx}
                      hover
                      onDoubleClick={() => handleEdit(c)}
                      title="Double click to edit"
                      sx={{
                        cursor: 'pointer',
                        bgcolor: editId === c.id ? 'rgba(245, 158, 11, 0.16) !important' : 'inherit',
                        boxShadow: editId === c.id ? 'inset 3px 0 0 #f59e0b' : 'none',
                        // row under the cursor: cyan tint + cyan line on the left
                        '&:hover': {
                          bgcolor: editId === c.id ? 'rgba(245, 158, 11, 0.24) !important' : 'rgba(0, 215, 215, 0.16) !important',
                          boxShadow: editId === c.id ? 'inset 3px 0 0 #f59e0b' : 'inset 3px 0 0 #00d7d7'
                        },
                        '&:hover td': { color: '#ffffff !important' }
                      }}
                    >
                      <TableCell sx={styles.tableBodyCell}>
                        <Button
                          size="small"
                          variant="outlined"
                          sx={{
                            color: '#22c55e',
                            borderColor: '#22c55e',
                            fontSize: '9px',
                            fontWeight: 'bold',
                            minWidth: 'auto',
                            px: 1,
                            py: 0.2,
                            borderRadius: '4px',
                            textTransform: 'uppercase',
                            '&:hover': {
                              borderColor: '#16a34a',
                              bgcolor: 'rgba(34, 197, 94, 0.08)'
                            }
                          }}
                          onClick={() => handleEdit(c)}
                        >
                          Edit
                        </Button>
                      </TableCell>
                      <TableCell sx={styles.tableBodyCell}>
                        <Button
                          size="small"
                          variant="outlined"
                          sx={{
                            color: '#ef4444',
                            borderColor: '#ef4444',
                            fontSize: '9px',
                            fontWeight: 'bold',
                            minWidth: 'auto',
                            px: 1,
                            py: 0.2,
                            borderRadius: '4px',
                            textTransform: 'uppercase',
                            '&:hover': {
                              borderColor: '#dc2626',
                              bgcolor: 'rgba(239, 68, 68, 0.08)'
                            }
                          }}
                          onClick={() => deleteConfig(c.id)}
                        >
                          Delete
                        </Button>
                      </TableCell>
                      <TableCell sx={{ ...styles.tableBodyCell, fontWeight: 'bold' }}>{c.company_name}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.room_types || c.room_type}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.booking_types || c.booking_type}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.breakfast_plans || c.food_plan}</TableCell>
                      {/* empty = not applicable */}
                      {['single', 'double', 'triple', 'quad'].map((r) => {
                        const v = c[`${r}_person_rate`];
                        const na = v === null || v === undefined || v === "";
                        return (
                          <TableCell key={r} sx={{ ...styles.tableBodyCell, ...(na ? { color: '#8faac8' } : {}) }}>
                            {na ? "N/A" : v}
                          </TableCell>
                        );
                      })}
                      <TableCell sx={styles.tableBodyCell}>{format12hr(c.check_in_time)} - {format12hr(c.check_out_time)}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.time_set ? c.time_set.split(':')[0] : '0'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>
                        {(c.room_types || c.room_type || c.booking_types || c.booking_type || '').toUpperCase().includes('MULTIPLE') && (c.early_check_in_start_time || c.early_check_in_end_time)
                          ? `${format12hr(c.early_check_in_start_time)} - ${format12hr(c.early_check_in_end_time)}`
                          : '-'}
                      </TableCell>
                      <TableCell sx={styles.tableBodyCell}>
                        {(c.room_types || c.room_type || c.booking_types || c.booking_type || '').toUpperCase().includes('MULTIPLE')
                          ? (c.early_check_in_amount || '0.00')
                          : '-'}
                      </TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.commission_percentage ?? '-'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.gst_percentage ?? '-'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.tcs_percentage ?? '-'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.tds_percentage ?? '-'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.payment_statuses || c.payment_status || c.payment_type || '-'}</TableCell>
                      <TableCell sx={styles.tableBodyCell}>{c.bill_generate || 'YES'}</TableCell>
                      <TableCell sx={{ ...styles.tableBodyCell, ...(c.complimentary_water_bottle === 'YES' && { color: '#4caf50', fontWeight: 'bold' }) }}>{c.complimentary_water_bottle || 'NO'}</TableCell>
                      <TableCell sx={{ ...styles.tableBodyCell, borderRight: 'none' }}>{c.payment_modes || c.payment_mode || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
      </Box>
    </Box>
  );
}
