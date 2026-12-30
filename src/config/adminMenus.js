// Sidebar menus that SUPERADMIN can show / hide for the ADMIN role (Masters > Admin Access).
// key = the sidebar path. Add more items here later if needed.
export const ADMIN_MENU_GROUPS = [
  {
    group: "MAIN MENU",
    items: [
      { key: "/bulk-rooms", text: "BULK ROOMS" }, { key: "/user-date-wise-entry-report", text: "USER DATE WISE" }, { key: "/id-proofs", text: "ID PROOFS" },
    ],
  },
  {
    group: "DAY TRANSACTION",
    items: [
      { key: "dat-row-edit", text: "ROW DOUBLE CLICK (EDIT / VOCHER / RECEIPT)" },
    ],
  },
  {
    group: "BEVERAGES",
    items: [
      { key: "stock-balance", text: "STOCK BALANCE" },
      { key: "stock-beverages-report", text: "BEVERAGES REPORT (TAB)" },
    ],
  },
  {
    group: "REPORTS",
    items: [
      { key: "/advance-data-report", text: "ADVANCE DATA" },
      { key: "/credit-report", text: "CREDIT REPORT" },
      { key: "/credit-payments-report", text: "CREDIT & PAYMENTS CLEAR" },
      { key: "/room-status-report", text: "PRESENT ROOM STATUS" },
      { key: "/guest-movement-report", text: "CHECK-IN / CHECK-OUT REPORT" },
      { key: "/refund-report", text: "AMOUNT REFUND REPORT" },
      { key: "/reservation-data-report", text: "RESERVATION DATA" },
      { key: "/occupancy-report", text: "OCCUPANCY REPORT" },
      { key: "/beverages-report", text: "BEVERAGES REPORT" },
      { key: "/room-items-report", text: "ROOM ITEMS (PENDING)" },
      { key: "/low-price-data-report", text: "LOW PRICE DATA REPORT" },
    ],
  },
];

// Check Out actions that SUPERADMIN can give to single USER accounts (Masters > Admin Access).
// Admin / Superadmin always have them.
export const USER_PERM_ITEMS = [
  { key: "checkout-credit", text: "CREDIT" },
  { key: "checkout-credit-cancel", text: "CREDIT CANCEL" },
  { key: "checkout-settlement", text: "SETTLEMENT" },
  { key: "checkout-tariff", text: "TARIFF CHANGE (ROOM CHARGES UPDATE)" },
];

export const ADMIN_MENU_KEYS =ADMIN_MENU_GROUPS.flatMap((g) => g.items.map((i) => i.key));
