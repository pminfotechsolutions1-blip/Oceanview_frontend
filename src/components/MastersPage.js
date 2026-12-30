import { useState } from "react";
import { MasterFormSlot } from "./masterFormSlot";
import { Box, Typography, Button, InputBase } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import EditNoteIcon from "@mui/icons-material/EditNote";
import BookingTypesMaster from "./BookingTypesMaster";
import InvoiceGenerateMaster from "./InvoiceGenerateMaster";
import RoomTypesMaster from "./RoomTypesMaster";
import PaymentStatusesMaster from "./PaymentStatusesMaster";
import TaxesMaster from "./TaxesMaster";
import CompaniesMaster from "./CompaniesMaster";
import FoodPlansMaster from "./FoodPlansMaster";
import PaymentModesMaster from "./PaymentModesMaster";
import GrossAmountOptionsMaster from "./GrossAmountOptionsMaster";
import PersonCountsMaster from "./PersonCountsMaster";
import OtaCommissionStructuresMaster from "./OtaCommissionStructuresMaster";
import RoomsMaster from "./RoomsMaster";
import RoomStatusIconsMaster from "./RoomStatusIconsMaster";
import RemarkOptionsMaster from "./RemarkOptionsMaster";
import ReferenceOptionsMaster from "./ReferenceOptionsMaster";
import BookingGuestNameOptionsMaster from "./BookingGuestNameOptionsMaster";
import AdditionalServicesMaster from "./AdditionalServicesMaster";
import BookingGuestPhoneOptionsMaster from "./BookingGuestPhoneOptionsMaster";
import BookingIdCodesMaster from "./BookingIdCodesMaster";
import BookingIdMethodsMaster from "./BookingIdMethodsMaster";
import SimpleCompaniesMaster from "./SimpleCompaniesMaster";
import RoomStatusOptionsMaster from "./RoomStatusOptionsMaster";
import VisitingPurposeMaster from "../pages/VisitingPurposeMaster";
import DepartmentsMaster from "./DepartmentsMaster";
import CategoriesMaster from "./CategoriesMaster";
import CitizenshipsMaster from "./CitizenshipsMaster";
import HotelMaster from "./HotelMaster";
import CountriesMaster from "./CountriesMaster";
import StatesMaster from "./StatesMaster";
import DistrictsMaster from "./DistrictsMaster";
import IssueTypesMaster from "./IssueTypesMaster";
import AccountNamesMaster from "./AccountNamesMaster";
import InvoicePatternMaster from "./InvoicePatternMaster";
import StockItemsMaster from "./StockItemsMaster";
import ShiftTimingsMaster from "./ShiftTimingsMaster";
import EmployeeTypesMaster from "./EmployeeTypesMaster";
import BeveragesMaster from "./BeveragesMaster";
import RoomItemsMaster from "./RoomItemsMaster";
import ExpensesMaster from "./ExpensesMaster";
import AdminAccessMaster from "./AdminAccessMaster";
import AcAlertMaster from "./AcAlertMaster";

export default function MastersPage() {
  const [activeMaster, setActiveMaster] = useState(null);
  // a master's form shown at the top right, beside the buttons (records stay full width below)
  const [formSlot, setFormSlot] = useState(null);
  const [formActive, setFormActive] = useState(false);
  const [masterFind, setMasterFind] = useState("");
  const isSuperAdmin = (localStorage.getItem("role") || "").toLowerCase() === "superadmin";

  // masters grouped under one button: the button opens a box with its masters
  const masterGroups = [
    { id: "maintenance", label: "Maintenance", items: [
      { id: "departments", label: "Departments" },
      { id: "categories", label: "Categories" },
      { id: "issue_types", label: "Sub Categories" },
    ] },
    { id: "location", label: "Country / State / District", items: [
      { id: "country_names", label: "Country Names" },
      { id: "states", label: "States" },
      { id: "districts", label: "Districts" },
    ] },
    { id: "new_company", label: "New Company", items: [
      { id: "booking_guest_name_options", label: "Booking Guest Name Options" },
      { id: "booking_guest_phone_options", label: "Booking Guest Phone Options" },
      { id: "booking_id_codes", label: "Booking ID Codes" },
      { id: "booking_id_methods", label: "Booking ID Methods" },
      // labels swapped on purpose: the app shows booking_type as "Room Type" and room_type as "Booking Type"
      { id: "room_types", label: "Booking Types" },
      { id: "citizenships", label: "Citizenships" },
      { id: "company_names", label: "Company Names" },
      { id: "food_plans", label: "Food Plans" },
      { id: "gross_amount_options", label: "Gross Amount Options" },
      { id: "payment_modes", label: "Payment Modes" },
      { id: "payment_statuses", label: "Payment Statuses" },
      { id: "person_counts", label: "Person Counts" },
      { id: "reference_options", label: "Reference Options" },
      { id: "remark_options", label: "Remark Options" },
      { id: "room_status_icons", label: "Room Status Icons" },
      { id: "room_status_options", label: "Room Status Options" },
      { id: "booking_types", label: "Room Types" },
    ] },
  ];

  const mastersList = [
    { id: "invoice_generate", label: "Invoice Generate" },
    { id: "rooms", label: "Rooms" },
    { id: "additional_services", label: "Additional Services" },
    { id: "taxes", label: "Taxes" },
    { id: "companies", label: "Company Settings" },
    { id: "ota_commission", label: "OTA Commissions" },
    { id: "visiting_purpose", label: "Visiting Purpose" },
    { id: "hotel_details", label: "Hotel Details" },
    { id: "account_names", label: "Account Names" },
    { id: "invoice_pattern", label: "Invoice Pattern" },
    { id: "stock_items", label: "Stock Items" },
    { id: "shift_timings", label: "Shift Timings" },
    { id: "employee_types", label: "Employee Types" },
    { id: "beverages", label: "Beverages" },
    { id: "room_items", label: "Room Items" },
    { id: "expenses", label: "Expenses" },
    ...masterGroups.map((g) => ({ id: g.id, label: g.label })),
    // ADMIN ACCESS: superadmin only (which menus the admin role sees)
    ...(isSuperAdmin ? [{ id: "admin_access", label: "Admin Access" }, { id: "ac_alert", label: "AC OFF Alert" }] : [])
  ].sort((a, b) => a.label.localeCompare(b.label));
  // the master buttons split into 3 tabs
  const masterTabs = [
    { id: "hotel", label: "Hotel & Rooms", ids: ["hotel_details", "rooms", "companies", "new_company", "ota_commission", "taxes", "additional_services", "room_items", "visiting_purpose", "location"] },
    { id: "billing", label: "Billing & Accounts", ids: ["account_names", "invoice_generate", "invoice_pattern", "expenses", "beverages", "stock_items"] },
    { id: "staff", label: "Staff & Settings", ids: ["employee_types", "shift_timings", "maintenance", "admin_access", "ac_alert"] },
  ];
  const [masterTab, setMasterTab] = useState("hotel");
  // the group open now: its own button was clicked, or one of its masters is on screen
  const openGroup = masterGroups.find((g) => g.id === activeMaster || g.items.some((m) => m.id === activeMaster));
  const isActive = (id) => activeMaster === id || (!!openGroup && openGroup.id === id);
  // same look as the sidebar menu buttons: header colour box; the chosen one gets the cyan light + glow
  const mBtn = (on) => ({
    width: "100%", borderRadius: 0, fontSize: "10.5px", fontWeight: "bold", textTransform: "uppercase", py: 0.25, minHeight: 28, lineHeight: 1.2,
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
    bgcolor: "#111C31", color: on ? "#ffffff" : "#b0b8c4",
    border: "1px solid #576478", borderBottomColor: on ? "#00d7d7" : "#576478",
    backgroundImage: on ? "linear-gradient(0deg, rgba(0,215,215,0.40) 0%, rgba(0,215,215,0) 75%)" : "none",
    boxShadow: on ? "0 0 10px rgba(0,215,215,0.35), 0 2px 6px rgba(0,0,0,0.5)" : "none",
    "&:hover": { bgcolor: on ? "#111C31" : "rgba(255,255,255,0.06)", borderColor: on ? "#576478" : "#8faac8", borderBottomColor: on ? "#00d7d7" : "#8faac8" },
  });
  // searching looks in all tabs; otherwise only the chosen tab's masters
  const tabIds = (masterTabs.find((t) => t.id === masterTab) || masterTabs[0]).ids;
  const shownMasters = masterFind.trim()
    ? mastersList.filter((m) => m.label.toLowerCase().includes(masterFind.trim().toLowerCase()))
    : mastersList.filter((m) => tabIds.includes(m.id));
  const tabSx = (on) => ({
    minWidth: 0, px: 1.5, height: 28, borderRadius: 0, fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.4px', whiteSpace: 'nowrap',
    color: on ? '#ffffff' : '#8faac8', bgcolor: on ? 'rgba(0,215,215,0.12)' : 'transparent',
    border: '1px solid', borderColor: on ? '#00d7d7' : '#3a4a6b',
    '&:hover': { bgcolor: on ? 'rgba(0,215,215,0.18)' : 'rgba(255,255,255,0.06)' },
  });
  // top panels: same height for the master list and the form
  const panelSx = { display: 'flex', flexDirection: 'column', minWidth: 0, bgcolor: '#0f172a', border: '1px solid #2b3e64' };
  const panelHeadSx = { display: 'flex', alignItems: 'center', gap: 1, px: 1.2, minHeight: 38, bgcolor: '#111C31', borderBottom: '1px solid #00d7d7', backgroundImage: 'linear-gradient(0deg, rgba(0,215,215,0.18) 0%, rgba(0,215,215,0) 100%)' };
  // dark styles for the master components (also used by the form box at the top right)
  const masterSx = {
          // compact: smaller titles, buttons, input boxes and table rows
          '& .MuiTypography-h4, & .MuiTypography-h5, & .MuiTypography-h6': { fontSize: '16px !important', fontWeight: 'bold' },
          '& .MuiButton-root': { fontSize: '11.5px', py: '3px', px: 1.5, minHeight: 30, borderRadius: 0 },
          '& .MuiButton-sizeSmall': { fontSize: '10.5px', py: '1px', px: 1, minHeight: 24 },
          '& .MuiInputBase-root': { fontSize: '13px', minHeight: 32 },
          '& .MuiInputBase-input, & .MuiSelect-select': { py: '5px', fontSize: '13px' },
          '& .MuiInputLabel-root:not(.MuiInputLabel-shrink)': { fontSize: '13px', transform: 'translate(14px, 7px) scale(1)' },
          '& .MuiTableCell-root': { py: '5px', fontSize: '12.5px' },
          '& .MuiTab-root': { minHeight: 32, py: '4px', fontSize: '12px' },
          '& .MuiTabs-root': { minHeight: 32 },
          '& .MuiTypography-h6': { color: '#ffffff' }, 
          '& h6': { color: '#ffffff' },
          '& .MuiPaper-root': { bgcolor: '#0b1120', color: '#e0e6f0', borderRadius: '0px', border: '1px solid #3a4a6b', boxShadow: 'none' },
          '& .MuiTableHead-root, & .MuiTableHead-root .MuiTableRow-root': { bgcolor: '#0e1729 !important' },
          '& .MuiTableCell-head': { color: '#8faac8', borderBottom: '1px solid #3a4a6b', fontWeight: 'bold', py: '6px', fontSize: '12px', textTransform: 'uppercase' },
          '& .MuiTableCell-body': { color: '#e0e6f0', borderBottom: '1px solid #3a4a6b' },
          '& .MuiTableRow-root:hover': { bgcolor: 'rgba(75, 144, 252, 0.08)' },
          '& input, & textarea, & .MuiInputBase-input, & .MuiOutlinedInput-input': { 
            color: '#ffffff !important', 
            WebkitTextFillColor: '#ffffff !important' 
          },
          '& .MuiTextField-root .MuiInputBase-root': { 
            bgcolor: '#223344', 
            borderRadius: '0px', 
            color: '#fff !important', 
            border: '1px solid #4D5E69'
          },
          '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
          '& .MuiInputLabel-root': { color: '#8faac8' },
          '& .MuiDialog-paper': { bgcolor: '#111C31', color: '#fff', border: '1px solid #3a4a6b' },
          '& .MuiDialogTitle-root': { borderBottom: '1px solid #3a4a6b' },
          '& .MuiDialogActions-root': { borderTop: '1px solid #3a4a6b' },
          '& .MuiButton-outlinedPrimary': { borderColor: '#4B90FC', color: '#4B90FC' },
          '& .MuiButton-outlinedError': { borderColor: '#ef4444', color: '#ef4444' }
  };
  return (
    <MasterFormSlot.Provider value={{ slot: formSlot, setActive: setFormActive }}>
    <Box sx={{ p: 1.5 }}>
      {/* top: form card on the left (41%), master list card on the right (same height); records below */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 1.5, alignItems: 'stretch', mb: 1.5 }}>
      <Box sx={{ ...panelSx, flex: { lg: '1 1 0' }, minWidth: 0, order: { lg: 2 }, height: { lg: 'auto' } }}>
        <Box sx={panelHeadSx}>
          <Box sx={{ display: 'flex', gap: 0.75, mr: 'auto', minWidth: 0, overflowX: 'auto' }}>
            {masterTabs.map((t) => (
              <Button key={t.id} onClick={() => { setMasterTab(t.id); setMasterFind(""); }} sx={tabSx(!masterFind.trim() && masterTab === t.id)}>
                {t.label}
              </Button>
            ))}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, border: '1px solid #3a4a6b', bgcolor: '#0b1120', px: 1, height: 26, width: 170 }}>
            <SearchIcon sx={{ color: '#8faac8', fontSize: 16 }} />
            <InputBase value={masterFind} onChange={(e) => setMasterFind(e.target.value)} placeholder="Find master"
              sx={{ flex: 1, color: '#fff', fontSize: '12px', '& input::placeholder': { color: '#8faac8', opacity: 1 } }} />
            {masterFind && <CloseIcon onClick={() => setMasterFind("")} sx={{ color: '#8faac8', fontSize: 15, cursor: 'pointer' }} />}
          </Box>
        </Box>
        <Box sx={{ flex: 1, overflowY: 'auto', p: 1 }}>
          {/* 3 columns, filled top to bottom (A-Z goes down each column) */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 180px))', justifyContent: 'center', gridTemplateRows: `repeat(${Math.max(1, Math.ceil(shownMasters.length / 3))}, auto)`, gridAutoFlow: 'column', columnGap: 2, rowGap: 0.75 }}>
            {shownMasters.map((master) => (
              <Button key={master.id} onClick={() => setActiveMaster(master.id)} title={master.label} sx={mBtn(isActive(master.id))}>
                {master.label}
              </Button>
            ))}
          </Box>
          {shownMasters.length === 0 && (
            <Typography sx={{ color: '#8faac8', fontSize: '12px', textAlign: 'center', py: 2 }}>No master found</Typography>
          )}

          {/* a group button chosen (MAINTENANCE / NEW COMPANY): its masters */}
          {openGroup && (
            <Box sx={{ mt: 1.5, p: 1.2, border: '1px solid #3a4a6b', borderLeft: '3px solid #ffd700', bgcolor: '#0b1120' }}>
              <Typography sx={{ color: '#ffd700', fontSize: '11px', fontWeight: 'bold', mb: 1, letterSpacing: '0.5px' }}>{openGroup.label.toUpperCase()}</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: `repeat(${Math.ceil(openGroup.items.length / 3)}, auto)`, gridAutoFlow: 'column', gap: 1 }}>
                {openGroup.items.map((m) => (
                  <Button key={m.id} onClick={() => setActiveMaster(m.id)} title={m.label} sx={mBtn(activeMaster === m.id)}>
                    {m.label}
                  </Button>
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
      {/* the open form of the chosen master is portalled in here */}
      <Box sx={{ flex: { lg: '0 0 41%' }, minWidth: 0, order: { lg: 1 } }}>
        <Box ref={setFormSlot} sx={{ ...masterSx, display: formActive ? 'block' : 'none', border: '1px solid #2b3e64', bgcolor: '#0f172a' }} />
        {!formActive && (
          <Box sx={{ ...panelSx, height: '100%', minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 0.5, border: '1px dashed #3a4a6b' }}>
            <EditNoteIcon sx={{ fontSize: 32, color: '#3a4a6b' }} />
            <Typography sx={{ color: '#b0b8c4', fontSize: '14px', fontWeight: 'bold' }}>
              {activeMaster ? 'Form opens here' : 'Select a master on the right'}
            </Typography>
            <Typography sx={{ color: '#8faac8', fontSize: '12px' }}>
              {activeMaster ? 'Click CREATE NEW, EDIT or double-click a record below' : 'Its records will show below'}
            </Typography>
          </Box>
        )}
      </Box>
      </Box>

      {/* Render the selected master component */}
      <Box 
        sx={masterSx}
      >
        {activeMaster === "booking_types" && <BookingTypesMaster />}
        {activeMaster === "invoice_generate" && <InvoiceGenerateMaster />}
        {activeMaster === "room_types" && <RoomTypesMaster />}
        {activeMaster === "rooms" && <RoomsMaster />}
        {activeMaster === "room_status_icons" && <RoomStatusIconsMaster />}
        {activeMaster === "room_status_options" && <RoomStatusOptionsMaster />}
        {activeMaster === "remark_options" && <RemarkOptionsMaster />}
        {activeMaster === "reference_options" && <ReferenceOptionsMaster />}
        {activeMaster === "additional_services" && <AdditionalServicesMaster />}
        {activeMaster === "booking_guest_name_options" && <BookingGuestNameOptionsMaster />}
        {activeMaster === "booking_guest_phone_options" && <BookingGuestPhoneOptionsMaster />}
        {activeMaster === "booking_id_methods" && <BookingIdMethodsMaster />}
        {activeMaster === "booking_id_codes" && <BookingIdCodesMaster />}
        {activeMaster === "payment_statuses" && <PaymentStatusesMaster />}
        {activeMaster === "payment_modes" && <PaymentModesMaster />}
        {activeMaster === "taxes" && <TaxesMaster />}
        {activeMaster === "companies" && <CompaniesMaster />}
        {activeMaster === "company_names" && <SimpleCompaniesMaster />}
        {activeMaster === "person_counts" && <PersonCountsMaster />}
        {activeMaster === "ota_commission" && <OtaCommissionStructuresMaster />}
        {activeMaster === "gross_amount_options" && <GrossAmountOptionsMaster />}
        {activeMaster === "food_plans" && <FoodPlansMaster />}
        {activeMaster === "visiting_purpose" && <VisitingPurposeMaster />}
        {activeMaster === "departments" && <DepartmentsMaster />}
        {activeMaster === "categories" && <CategoriesMaster />}
        {activeMaster === "issue_types" && <IssueTypesMaster />}
        {activeMaster === "citizenships" && <CitizenshipsMaster />}
        {activeMaster === "hotel_details" && <HotelMaster />}
        {activeMaster === "country_names" && <CountriesMaster />}
        {activeMaster === "states" && <StatesMaster />}
        {activeMaster === "districts" && <DistrictsMaster />}
        {activeMaster === "account_names" && <AccountNamesMaster />}
        {activeMaster === "invoice_pattern" && <InvoicePatternMaster />}
        {activeMaster === "stock_items" && <StockItemsMaster />}
        {activeMaster === "shift_timings" && <ShiftTimingsMaster />}
        {activeMaster === "employee_types" && <EmployeeTypesMaster />}
        {activeMaster === "beverages" && <BeveragesMaster />}
        {activeMaster === "room_items" && <RoomItemsMaster />}
        {activeMaster === "expenses" && <ExpensesMaster />}
        {activeMaster === "admin_access" && isSuperAdmin && <AdminAccessMaster />}
        {activeMaster === "ac_alert" && isSuperAdmin && <AcAlertMaster />}
      </Box>
    </Box>
    </MasterFormSlot.Provider>
  );
}
