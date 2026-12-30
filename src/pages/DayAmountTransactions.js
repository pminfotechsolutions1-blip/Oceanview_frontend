import React, { useState, useEffect } from "react";
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, CircularProgress, Button, TextField,
  Dialog, DialogContent, Grid, IconButton, MenuItem, Backdrop, Select
} from "@mui/material";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import dayjs from "dayjs";
import API from "../API/API";
import { getImageUrl } from "../utils/getImageUrl";
import { toast } from "react-toastify";
import html2canvas from "html2canvas";
import { FIELD_BG, FIELD_BORDER, FIELD_ICON, FIELD_SHADOW, glassBtn, headBar, LABEL_COLOR, PANEL_BG, PANEL_BORDER } from "../components/common/formTheme";
import { appConfirm } from "../components/common/ConfirmDialog";

const api = new API();

// accountFilter value of the REFUND header button
const REFUND_FILTER = '__REFUND__';

const formatUserName = (name) => {
  if (!name) return "";
  return name.trim().toUpperCase();
};

export default function DayAmountTransactions() {
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [fromDate, setFromDate] = useState(dayjs().startOf('month').toDate());
  const [toDate, setToDate] = useState(dayjs().endOf('month').toDate());
  const [searchQuery, setSearchQuery] = useState("");
  const [accountNameFilter, setAccountNameFilter] = useState(""); // Account Name dropdown ("" = all)

  const [activePeriod, setActivePeriod] = useState(null);
  const [isRange, setIsRange] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  // MARINA UPI / KAMALA UPI header buttons: list only that account's UPI payments (click again = all)
  const [accountFilter, setAccountFilter] = useState(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (debouncedSearch.trim()) {
      handleAutoSearch(debouncedSearch);
    } else if (searchQuery === "") {
      fetchTransactions(null);
    }
  }, [debouncedSearch]);

  // Edit Modal State
  const [editOpen, setEditOpen] = useState(false);
  // Beverages row edit (pay mode / UPI account only)
  const [bevEdit, setBevEdit] = useState(null);
  // Row double click: first choose "Transactions Edit Page" or "Vocher" (refund of that payment)
  const [chooseRow, setChooseRow] = useState(null);
  const [voucher, setVoucher] = useState(null);
  const [voucherAccounts, setVoucherAccounts] = useState([]); // Expenses accounts for the Vocher popup
  const [receipt, setReceipt] = useState(null); // new Payment Receipt for the guest of the chosen row
  const [receiptAccounts, setReceiptAccounts] = useState([]);
  const [voucherSaving, setVoucherSaving] = useState(false);
  // everyone can open the edit form (view / print / WhatsApp); only admin / super admin get DELETE and UPDATE
  const canEditTxn = (() => {
    let role = localStorage.getItem("role") || "";
    try { role = JSON.parse(localStorage.getItem("user") || "{}")?.role || role; } catch (e) { /* keep stored role */ }
    return ["admin", "superadmin", "super admin", "super_admin"].includes(String(role).toLowerCase());
  })();
  // "user" role sees only the day's totals: no This Month row / view, no from-to total or range picker
  const isUserRole = !canEditTxn;
  // ADMIN role: row double click (Transactions Edit Page / Vocher / Receipt) only when ticked in Masters > Admin Access
  const isAdminRole = (() => {
    let role = localStorage.getItem("role") || "";
    try { role = JSON.parse(localStorage.getItem("user") || "{}")?.role || role; } catch (e) { /* keep stored role */ }
    return String(role).toLowerCase() === "admin";
  })();
  const [adminRowBlocked, setAdminRowBlocked] = useState(isAdminRole); // blocked until the setting is loaded
  useEffect(() => {
    if (!isAdminRole) return;
    api.get("api/admin-access", null, true)
      .then((res) => setAdminRowBlocked((res?.data?.hidden || []).includes("dat-row-edit")))
      .catch(() => setAdminRowBlocked(false));
  }, [isAdminRole]);
  // MARINA / KAMALA UPI of a period: the summary API's own account totals, else the list-based ones
  const accountValue = (period, accName) => {
    const key = (accName || '').trim().toUpperCase();
    const fromSummary = summary?.[period]?.accounts?.[key];
    return Math.round(parseFloat(fromSummary ?? accountSummary[period]?.[key] ?? 0) || 0);
  };
  const [editData, setEditData] = useState(null);
  const [users, setUsers] = useState([]);
  const [paymentModes, setPaymentModes] = useState([]);
  const [additionalServices, setAdditionalServices] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [accountNames, setAccountNames] = useState([]);
  const [accountSummary, setAccountSummary] = useState({ today: {}, this_month: {} });
  // TOTAL row: totals of the date range chosen in the range picker (e.g. 1 to 15)
  const [rangeSummary, setRangeSummary] = useState(null);
  useEffect(() => {
    if (!fromDate || !toDate) return;
    let alive = true;
    api.get(`api/day-amount-transactions/summary?date=${dayjs(toDate).format("YYYY-MM-DD")}&month_from=${dayjs(fromDate).format("YYYY-MM-DD")}`)
      .then((res) => { if (alive) setRangeSummary(res?.data?.this_month || null); })
      .catch((e) => console.error("Failed to fetch range totals", e));
    return () => { alive = false; };
    // summary: reloaded after every save / delete, so the TOTAL row follows it
  }, [fromDate, toDate, summary]);
  const [hotelData, setHotelData] = useState({});
  const [waBusy, setWaBusy] = useState(false);

  useEffect(() => {
    fetchTransactions(activePeriod, isRange);
    fetchSummary();
    fetchAccountSummary();
  }, [selectedDate, activePeriod, isRange]);

  useEffect(() => {
    fetchUsers();
    fetchAdditionalServices();
    fetchCompanies();
    fetchAccountNames();
    fetchHotelData();
  }, []);

  const fetchHotelData = async () => {
    try {
      const res = await api.get('api/hotels');
      const list = res?.data?.data || res?.data || [];
      const first = Array.isArray(list) ? list[0] : list;
      if (first) {
        let logoUrl = first.logo ? getImageUrl(first.logo) : '';
        setHotelData({
          name: (first.name || '').toUpperCase(),
          address: first.address || '',
          email: first.email || '',
          phone: first.phone || first.contact || '',
          gstin: first.gstin || first.gst_no || '',
          logoUrl,
        });
      }
    } catch (e) {
      console.error('Hotel data fetch failed', e);
    }
  };

  const fetchCompanies = async () => {
    try {
      const res = await api.get("api/companies");
      const compData = res?.data?.data || res?.data || [];
      if (Array.isArray(compData)) {
        setCompanies(compData);
      }
    } catch (e) {
      console.error("Failed to fetch companies", e);
    }
  };

  const fetchAccountNames = async () => {
    try {
      const res = await api.get("api/account-names");
      const accData = res?.data?.data || res?.data || [];
      if (Array.isArray(accData)) {
        setAccountNames(accData);
      }
    } catch (e) {
      console.error("Failed to fetch account names", e);
    }
  };

  const fetchAccountSummary = async () => {
    try {
      const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
      const monthStart = dayjs(selectedDate).startOf('month').format("YYYY-MM-DD");
      const monthEnd = dayjs(selectedDate).endOf('month').format("YYYY-MM-DD");

      // Fetch today's transactions
      const todayRes = await api.get(`api/day-amount-transactions?date=${dateStr}`);
      const todayData = todayRes?.data?.data || todayRes?.data || [];

      // Fetch this month's transactions
      const monthRes = await api.get(`api/day-amount-transactions?from=${monthStart}&to=${monthEnd}`);
      const monthData = monthRes?.data?.data || monthRes?.data || [];

      const computePerAccount = (rows) => {
        const result = {};
        rows.forEach(row => {
          const acc = (row.account_name || "").trim().toUpperCase();
          if (!acc) return;
          if (!result[acc]) result[acc] = 0;
          result[acc] += parseFloat(row.upi || 0);
        });
        return result;
      };

      setAccountSummary({
        today: computePerAccount(Array.isArray(todayData) ? todayData : []),
        this_month: computePerAccount(Array.isArray(monthData) ? monthData : []),
      });
    } catch (e) {
      console.error("Failed to fetch account summary", e);
    }
  };

  const fetchAdditionalServices = async () => {
    try {
      const res = await api.get("api/additional-services");
      const serviceData = res?.data?.data || res?.data || [];
      setAdditionalServices(serviceData);
    } catch (e) {
      console.error("Failed to fetch additional services", e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get("api/users");
      const userData = res?.data?.data || res?.data || [];
      if (Array.isArray(userData)) {
        setUsers(userData);
      } else if (userData && typeof userData === 'object') {
        const possibleArray = userData.users || userData.list || [];
        setUsers(Array.isArray(possibleArray) ? possibleArray : []);
      }
    } catch (e) {
      console.error("Failed to fetch users", e);
    }
  };

  const fetchPaymentModes = async (companyName) => {
    try {
      const url = companyName ? `api/payment-modes?company_name=${companyName}` : "api/payment-modes";
      const res = await api.get(url);
      setPaymentModes(res?.data?.data || res?.data || []);
    } catch (e) {
      console.error("Failed to fetch payment modes", e);
    }
  };

  const fetchSummary = async () => {
    try {
      const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
      const res = await api.get(`api/day-amount-transactions/summary?date=${dateStr}`);
      setSummary(res?.data || null);
      fetchAccountSummary();
    } catch (e) {
      console.error("Failed to fetch summary", e);
    }
  };

  // rangeDates: [from, to] passed straight from the picker (state may not be updated yet)
  const fetchTransactions = async (period = activePeriod, range = false, rangeDates = null) => {
    setLoading(true);
    try {
      let url = "";
      const rFrom = rangeDates ? rangeDates[0] : fromDate;
      const rTo = rangeDates ? rangeDates[1] : toDate;
      if (range && rFrom && rTo) {
        setIsRange(true);
        url = `api/day-amount-transactions?from=${dayjs(rFrom).format("YYYY-MM-DD")}&to=${dayjs(rTo).format("YYYY-MM-DD")}`;
      } else if (period) {
        setIsRange(false);
        url = `api/day-amount-transactions?period=${period}`;
      } else {
        setIsRange(false);
        const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
        url = `api/day-amount-transactions?date=${dateStr}`;
      }
      const res = await api.get(url);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Failed to fetch transactions");
    } finally {
      setLoading(false);
    }
  };

  const handleAutoSearch = async (query) => {
    setActivePeriod(null);
    setIsRange(false);
    setLoading(true);
    try {
      const isRoomNumber = /^\d+$/.test(query.trim());
      const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
      const url = isRoomNumber
        ? `api/day-amount-transactions/search?guest_name=${query}&date=${dateStr}`
        : `api/day-amount-transactions/search?guest_name=${query}`;
      const res = await api.get(url);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    setActivePeriod(null);
    setIsRange(false);
    if (!searchQuery.trim()) {
      fetchTransactions(null);
      return;
    }
    setLoading(true);
    try {
      const isRoomNumber = /^\d+$/.test(searchQuery.trim());
      const dateStr = dayjs(selectedDate).format("YYYY-MM-DD");
      const url = isRoomNumber
        ? `api/day-amount-transactions/search?guest_name=${searchQuery}&date=${dateStr}`
        : `api/day-amount-transactions/search?guest_name=${searchQuery}`;
      const res = await api.get(url);
      setData(res?.data?.data || res?.data || []);
    } catch (e) {
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  };

  // open = false: only fill editData (USER double click prints the receipt straight away)
  const handleEditClick = (item, open = true) => {
    // No Show credit rows are computed from the reservation (no transaction to edit)
    if (item?.is_no_show || String(item?.id || "").startsWith("NS-")) {
      toast.info("No Show credit row: change it from the reservation / Invoice Modification.");
      return;
    }
    // Beverages rows come from Stock Sales: here only the pay mode / UPI account can change
    if (String(item?.id || "").startsWith("STK-")) {
      const mode = (item.old_pay_mode || "CASH").toUpperCase();
      setBevEdit({ ...item, pay_mode: mode, account_name: mode === "UPI" ? (item.account_name || "") : "" });
      return;
    }
    const cash = parseFloat(item.cash || 0);
    const upi = parseFloat(item.upi) || 0;
    const card = parseFloat(item.card) || 0;
    const credit = parseFloat(item.credit) || 0;
    const bank = parseFloat(item.bank) || 0;
    const cheque = parseFloat(item.cheque) || 0;
    const refund = parseFloat(item.refund) || 0;

    const currentAmount = cash + upi + card + credit + bank + cheque + refund;
    const mode = cash > 0 ? "CASH" : (upi > 0 ? "UPI" : (card > 0 ? "CARD" : (credit > 0 ? "CREDIT" : (bank > 0 ? "BANK" : (cheque > 0 ? "CHEQUE" : "CASH")))));

    let matchingUser = users.find(u => u.name?.toUpperCase() === item.tariff_by?.toUpperCase() || u.name?.toUpperCase() === item.user_name?.toUpperCase())?.name || item.tariff_by || item.user_name || "ADMIN";

    fetchPaymentModes(item.company_name);

    const matchingCompany = companies.find(
      c => (c.company_name || "").trim().toUpperCase() === (item.company_name || "").trim().toUpperCase()
    );
    const defaultAccount = item.account_name || matchingCompany?.account_name || "";

    setEditData({
      ...item,
      // Old Receipt Amount = what was actually paid (Extra Person etc. keep the full service charge in old_amount)
      old_amount: currentAmount > 0 ? currentAmount.toFixed(2) : (item.old_amount || "0.00"),
      // refund rows keep their mode in the bank field
      old_pay_mode: item.old_pay_mode || (refund > 0 && /^[A-Z]+$/i.test(item.bank_id || "") ? item.bank_id.toUpperCase() : mode),
      new_receipt_amount: "",
      // both always start empty: the user enters the amount and picks the mode (UPDATE asks for them)
      trans_mode: "",
      adv_type: (item.payment_type || item.adv_type || "").trim().toUpperCase(),
      tariff_by: (matchingUser || "").trim().toUpperCase(),
      room_number: item.room_number || "N/A",
      guest_name: item.check_in_guest_name || item.guest_name || "N/A",
      room_type: item.booking_type || "N/A",
      booking_type: item.room_type || "N/A",
      company_name: item.company_name || "N/A",
      account_name: defaultAccount,
      date: String(item.date || "").slice(0, 10),
    });
    if (open) setEditOpen(true);
  };

  // amount of this row that a voucher can refund (credit rows too)
  const paidAmount = (item) => ['cash', 'upi', 'card', 'bank', 'cheque', 'credit'].reduce((t, k) => t + (parseFloat(item?.[k]) || 0), 0);

  const canMakeVoucher = (item) => paidAmount(item) > 0 && !(parseFloat(item?.refund) > 0);

  // voucher number of a REFUND row (receipt VOC-0003-UPI 100/-  ->  3)
  const refundIdOf = (item) => parseInt((/^VOC-(\d+)/i.exec(String(item?.receipt_no || "")) || [])[1], 10) || 0;

  const handleRowOpen = (item) => {
    // USER role: double click prints the receipt (no edit form); ADMIN: only when ticked in Admin Access
    if (isUserRole) {
      if (item?.is_no_show || /^(NS|STK)-/.test(String(item?.id || ""))) { toast.info("No receipt for this row"); return; }
      handleEditClick(item, false);
      setPrintPending(true);
      return;
    }
    if (adminRowBlocked) { toast.info("No access to edit transactions"); return; }
    const isPlainTxn = /^\d+$/.test(String(item?.id || ""));
    // a REFUND row opens its own voucher: UPDATE / DELETE there
    if (isPlainTxn && canEditTxn && parseFloat(item?.refund) > 0 && refundIdOf(item)) {
      openVoucher(item);
      return;
    }
    // No Show / Beverages rows and the user role (vouchers are admin only, like UPDATE): no choice to make
    if (!isPlainTxn || !canEditTxn || parseFloat(item?.refund) > 0) {
      handleEditClick(item);
      return;
    }
    setChooseRow(item);
  };

  // Expenses accounts that have this pay mode; the payment's own account is chosen first
  const accountsWith = (mode, list = voucherAccounts) => list.filter((a) => (a.pay_mode || '').split(',').some((m) => m.trim() === mode));
  const defaultAccount = (mode, name, list = voucherAccounts) => {
    const options = accountsWith(mode, list);
    return (options.find((a) => a.account_name === (name || '').trim().toUpperCase()) || (options.length === 1 ? options[0] : null))?.id || '';
  };
  // a mode change also changes the account list
  const changeVoucher = (fn) => setVoucher((p) => {
    const n = fn(p);
    if (n.pay_mode !== p.pay_mode && !accountsWith(n.pay_mode).some((a) => a.id === n.expense_account_id)) {
      n.expense_account_id = defaultAccount(n.pay_mode, n.account_name);
    }
    return n;
  });

  const openVoucher = async (item) => {
    if (voucherSaving) return;
    // a voucher already made for this payment opens with its own values, for UPDATE / DELETE
    let saved = null;
    let accounts = [];
    setVoucherSaving(true);
    try {
      // Expenses accounts: the voucher is also saved in Expenses
      const acc = await api.get('api/expense-accounts', null, true).catch(() => null);
      accounts = Array.isArray(acc?.data) ? acc.data : [];
      setVoucherAccounts(accounts);
      const refundId = parseFloat(item.refund) > 0 ? refundIdOf(item) : 0;
      const res = await api.get(refundId ? `api/refund-reports?voucher_id=${refundId}` : `api/refund-reports?transaction_id=${item.id}`);
      const list = Array.isArray(res?.data) ? res.data : [];
      saved = (refundId ? list.find((r) => Number(r.id) === refundId) : list[0]) || null;
      if (refundId && !saved) {
        // no Refund Report entry left: only the row itself can be opened
        handleEditClick(item);
        return;
      }
    } catch (e) {
      if (!e?.response?.data?.message) toast.error("Voucher could not be opened");
      return;
    } finally {
      setVoucherSaving(false);
    }
    // refunds are given only in cash or UPI
    const mode = parseFloat(item.upi) > 0 ? 'UPI' : 'CASH';
    const shownMode = !saved ? mode : (String(saved.pay_mode || mode).toUpperCase() === 'UPI' ? 'UPI' : 'CASH');
    setVoucher({
      ...item,
      paid: paidAmount(item),
      refund_amount: paidAmount(item).toFixed(2),
      pay_mode: mode,
      phone_pay_number: item.guest_phone_no || item.phone_number || "",
      phone_pay_name: item.check_in_guest_name || item.guest_name || "",
      remarks: "",
      ...(parseFloat(item.refund) > 0 ? {
        // opened from the REFUND row: show the payment it was made against (null = check-out refund, or payment deleted)
        paid: parseFloat(saved?.paid_amount) || null,
        payment_type: saved?.paid_type || item.payment_type,
      } : {}),
      ...(saved ? {
        refund_id: saved.id,
        voucher_id: saved.voucher_id,
        refund_amount: (parseFloat(saved.refund_amount) || 0).toFixed(2),
        pay_mode: shownMode,
        phone_pay_number: saved.phone_pay_number || "",
        phone_pay_name: saved.phone_pay_name || "",
        remarks: String(saved.remarks || "").replace(/^AGAINST RCP-\d+(:\s*)?/i, "").replace(/\s*\[ADV [\d.]+\]\s*$/i, ""),
      } : {}),
      expense_account_id: accountsWith(shownMode, accounts).find((a) => a.id === saved?.expense_account_id)?.id || defaultAccount(shownMode, item.account_name, accounts),
    });
    setChooseRow(null);
  };

  const refreshAfterVoucher = () => {
    setVoucher(null);
    if (searchQuery.trim()) handleSearch();
    else fetchTransactions(activePeriod, isRange);
    fetchSummary();
  };

  // removes only the voucher (Refund Report entry + REFUND row), never the payment
  const handleVoucherDelete = async () => {
    if (!voucher?.refund_id || !canEditTxn || voucherSaving) return;
    if (!await appConfirm(`Are you sure you want to delete voucher ${voucher.voucher_id}?`)) return;
    setVoucherSaving(true);
    try {
      await api.delete(`api/refund-reports/${voucher.refund_id}`);
      toast.success(`Voucher ${voucher.voucher_id} deleted`);
      refreshAfterVoucher();
    } catch (e) {
      if (!e?.response?.data?.message) toast.error("Voucher could not be deleted");
    } finally {
      setVoucherSaving(false);
    }
  };

  const handleVoucherSave = async () => {
    if (!voucher || !canEditTxn || voucherSaving) return;
    const amount = parseFloat(voucher.refund_amount) || 0;
    if (amount <= 0) {
      toast.error("Enter the refund amount");
      return;
    }
    if (voucher.paid !== null && amount > voucher.paid) {
      toast.error(`Refund cannot be more than the transaction amount (${voucher.paid.toFixed(2)})`);
      return;
    }
    if (accountsWith(voucher.pay_mode).length > 0 && !voucher.expense_account_id) {
      toast.error("Select the Account Name");
      return;
    }
    setVoucherSaving(true);
    try {
      const payload = {
        refund_amount: amount,
        expense_account_id: voucher.expense_account_id || null,
        pay_mode: voucher.pay_mode,
        phone_pay_number: voucher.phone_pay_number,
        phone_pay_name: voucher.phone_pay_name,
        remarks: voucher.remarks,
      };
      if (voucher.refund_id) {
        await api.put(`api/refund-reports/${voucher.refund_id}`, payload);
        toast.success(`Voucher ${voucher.voucher_id} updated`);
      } else {
        const res = await api.post("api/refund-reports", { transaction_id: voucher.id, ...payload });
        toast.success(`Voucher ${res?.data?.voucher_id || ""} created in Refund Report and Expenses`);
      }
      refreshAfterVoucher();
    } catch (e) {
      // the API helper already shows the server's message
      if (!e?.response?.data?.message) toast.error("Voucher could not be saved");
    } finally {
      setVoucherSaving(false);
    }
  };

  // Receipt: a new Payment Receipt in the guest's name (amount and mode always start empty)
  const openReceipt = async (item) => {
    const room = (item.payment_type || '').toUpperCase().includes('RESERVATION') ? '' : (item.room_number || '');
    setReceipt({
      room,
      name: item.check_in_guest_name || item.guest_name || '',
      booking_id: item.booking_id || '',
      company_name: item.company_name || '',
      amount: '', pay_mode: '', account_id: '', remarks: '',
    });
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const res = await api.get('api/payment-receipts', { from: today, to: today }, true);
      setReceiptAccounts(res?.data?.accounts || []);
    } catch (e) {
      toast.error('Accounts could not be loaded');
    }
  };

  const handleReceiptSave = async () => {
    if (!receipt || !canEditTxn || voucherSaving) return;
    const amount = parseFloat(receipt.amount) || 0;
    if (!receipt.name.trim()) return toast.error('This row has no guest name');
    if (amount <= 0) return toast.error('Enter the receipt amount');
    if (!receipt.pay_mode) return toast.error('Select the Payment Mode');
    if (receipt.pay_mode === 'UPI' && !receipt.account_id) return toast.error('Select the UPI account');
    setVoucherSaving(true);
    try {
      const description = ['RECEIPT', receipt.room && `ROOM ${receipt.room}`, receipt.booking_id, receipt.remarks.trim()].filter(Boolean).join(' - ');
      const res = await api.post('api/payment-receipts', {
        name: receipt.name,
        description,
        receipt_date: dayjs().format('YYYY-MM-DD'),
        receipt_time: dayjs().format('HH:mm'),
        amount,
        pay_mode: receipt.pay_mode,
        account_id: receipt.pay_mode === 'CASH' ? null : (receipt.account_id || null),
      }, true);
      toast.success(res?.data?.message || 'Receipt saved');
      setReceipt(null);
      refreshAfterVoucher();
      fetchAccountSummary();
    } catch (e) {
      const d = e?.response?.data;
      toast.error(d?.message || 'Receipt could not be saved');
    } finally {
      setVoucherSaving(false);
    }
  };

  // one line of the Vocher / Receipt popups: fixed text, or an input when it has a field
  const popupField = (f, values, setValues) => (
    <Box key={f.label} sx={{ display: 'flex', alignItems: 'center' }}>
      <Typography sx={{ width: '120px', color: LABEL_COLOR, fontSize: '12px', textAlign: 'right', mr: 2, flexShrink: 0 }}>{f.label}</Typography>
      <TextField
        size="small"
        select={!!f.options}
        disabled={!f.field}
        value={f.field ? values[f.field] : (f.value || '-')}
        onChange={(e) => {
          let v = e.target.value;
          if (/amount$/.test(f.field)) v = v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
          setValues((p) => ({ ...p, [f.field]: v }));
        }}
        SelectProps={f.options ? { MenuProps: { PaperProps: { sx: { bgcolor: '#1a2035', color: '#fff', border: '1px solid #3a4a6b', borderRadius: 0, '& .MuiMenuItem-root': { fontSize: '12px' }, '& .Mui-selected': { bgcolor: '#4B90FC !important' } } } } } : undefined}
        sx={{
          // fixed text shows in the same box as the inputs (read only)
          flex: 1, background: FIELD_BG, boxShadow: FIELD_SHADOW, border: FIELD_BORDER, height: '32px', boxSizing: 'border-box',
          '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
          '& .MuiOutlinedInput-root': { height: '30px', borderRadius: 0, fontSize: '12px', fontWeight: 'normal', bgcolor: 'transparent' },
          '& .MuiInputBase-input.Mui-disabled': { cursor: 'default' },
          '& .MuiInputBase-input': { color: `${f.color || '#e0e6f0'} !important`, WebkitTextFillColor: `${f.color || '#e0e6f0'} !important`, padding: '4px 8px' },
          '& .MuiSvgIcon-root': { color: FIELD_ICON },
        }}
      >
        {f.options?.map((o) => <MenuItem key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</MenuItem>)}
      </TextField>
    </Box>
  );

  // A refund voucher row: UPDATE changes the refund (and its Refund Report entry), never a received-money column
  const isRefundTxn = parseFloat(editData?.refund) > 0;

  // Credit Clearance receipts can't be updated here (no UPDATE button); other payment types work as before
  const isCreditClearanceTxn = String(editData?.payment_type || editData?.adv_type || "").trim().toUpperCase() === "CREDIT CLEARANCE";
  // super admin can update a Credit Clearance receipt (its clearance allotment changes with it on the server)
  const isSuperAdminUser = (() => { let r = localStorage.getItem("role") || ""; try { r = JSON.parse(localStorage.getItem("user") || "{}")?.role || r; } catch (e) { /* keep stored role */ } return String(r).toLowerCase().replace(/[\s_]/g, "") === "superadmin"; })();
  const blockUpdate = isCreditClearanceTxn && !isSuperAdminUser;

  const handleUpdate = async () => {
    if (!editData || !canEditTxn || blockUpdate) return;
    try {
      const mode = (editData.trans_mode || "").toUpperCase();
      if (!mode) {
        toast.error("Select Trans. Mode");
        return;
      }
      const amountStr = String(editData.new_receipt_amount || "").replace(/[^0-9.]/g, "");
      const amount = parseFloat(amountStr || 0);

      if (!amountStr || amount <= 0) {
        toast.error("Please enter a valid receipt amount greater than 0");
        return;
      }

      const payload = {
        ...editData,
        cash: 0, upi: 0, card: 0, credit: 0, bank: 0, cheque: 0,
        user_name: formatUserName(editData.tariff_by || editData.user_name),
        tariff_by: formatUserName(editData.tariff_by),
        adv_type: editData.adv_type,
        old_amount: amount.toFixed(2),
        old_pay_mode: mode,
        receipt_no: `RCP-${editData.id?.toString().padStart(4, '0')}-${mode} ${amount}/-`,
        payment_type: editData.adv_type,
        date: String(editData.date || "").slice(0, 10),
        receipt_date: undefined,
      };

      if (isRefundTxn) {
        payload.refund = amount;
        payload.payment_type = "REFUND";
        delete payload.receipt_no; // keeps its VOC number
      } else {
        payload[mode.toLowerCase()] = amount;
      }

      await api.put(`api/day-amount-transactions/${editData.id}`, payload);
      toast.success("Transaction updated successfully");
      setEditOpen(false);
      fetchTransactions();
      fetchSummary();
    } catch (e) {
      // the API helper already shows the server's message
      if (!e?.response?.data?.message) toast.error("Update failed");
    }
  };

  const handleBevUpdate = async () => {
    if (!bevEdit || !canEditTxn) return;
    if (bevEdit.pay_mode === "UPI" && !bevEdit.account_name) {
      toast.error("Select the UPI account");
      return;
    }
    try {
      const id = String(bevEdit.id).replace("STK-", "");
      await api.put(`api/stock-sales/${id}/pay-mode`, { pay_mode: bevEdit.pay_mode, account_name: bevEdit.pay_mode === "UPI" ? bevEdit.account_name : null });
      toast.success("Beverages payment updated");
      setBevEdit(null);
      fetchTransactions();
      fetchSummary();
      fetchAccountSummary();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Update failed");
    }
  };

  const handleDelete = async () => {
    if (!editData || !canEditTxn || !await appConfirm("Are you sure you want to delete this transaction?")) return;
    try {
      await api.delete(`api/day-amount-transactions/${editData.id}`);
      toast.success("Transaction deleted successfully");
      setEditOpen(false);
      fetchTransactions();
      fetchSummary();
    } catch (e) {
      toast.error("Delete failed");
    }
  };

  const handleChange = (field, value) => {
    let finalValue = value;
    if (field === 'new_receipt_amount') {
      // Allow only numbers and one decimal point
      finalValue = value.replace(/[^0-9.]/g, "");
      // Ensure only one decimal point
      const parts = finalValue.split('.');
      if (parts.length > 2) {
        finalValue = parts[0] + '.' + parts.slice(1).join('');
      }
    }
    setEditData(prev => ({ ...prev, [field]: finalValue }));
  };

  const getLogoDataUrl = (url) => new Promise((resolve) => {
    if (!url) return resolve('');
    fetch(url, { mode: 'cors' })
      .then(r => r.blob())
      .then(blob => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => resolve(url); // fallback to direct URL
        reader.readAsDataURL(blob);
      })
      .catch(() => resolve(url)); // fallback: use URL directly
  });

  const numberToWords = (num) => {
    if (!num || isNaN(parseFloat(num)) || parseFloat(num) === 0) {
      return "ZERO RUPEES ONLY";
    }
    const a = ['', 'ONE ', 'TWO ', 'THREE ', 'FOUR ', 'FIVE ', 'SIX ', 'SEVEN ', 'EIGHT ', 'NINE ', 'TEN ', 'ELEVEN ', 'TWELVE ', 'THIRTEEN ', 'FOURTEEN ', 'FIFTEEN ', 'SIXTEEN ', 'SEVENTEEN ', 'EIGHTEEN ', 'NINETEEN '];
    const b = ['', '', 'TWENTY ', 'THIRTY ', 'FORTY ', 'FIFTY ', 'SIXTY ', 'SEVENTY ', 'EIGHTY ', 'NINETY '];

    const convert = (n) => {
      if (n < 20) return a[n];
      if (n < 100) return b[Math.floor(n / 10)] + a[n % 10];
      if (n < 1000) return a[Math.floor(n / 100)] + 'HUNDRED ' + convert(n % 100);
      if (n < 100000) return convert(Math.floor(n / 1000)) + 'THOUSAND ' + convert(n % 1000);
      if (n < 10000000) return convert(Math.floor(n / 100000)) + 'LAKH ' + convert(n % 100000);
      return convert(Math.floor(n / 10000000)) + 'CRORE ' + convert(n % 10000000);
    };

    const amount = parseFloat(num).toFixed(2);
    const [rupees, paise] = amount.split('.');

    let str = convert(parseInt(rupees)) + "RUPEES ";
    if (parseInt(paise) > 0) {
      str += "AND " + convert(parseInt(paise)) + "PAISE ";
    }
    return str + "ONLY";
  };

  // Cash receipt page, shared by PRINT and WHATSAPP (withPrintScript = open the print dialog on load)
  const buildReceiptHtml = (logoDataUrl, withPrintScript) => {
    const amountVal = parseFloat(editData.new_receipt_amount || editData.old_amount || 0);
    const words = numberToWords(amountVal);
    const formattedAmount = amountVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const toTitle = (s) => String(s || "").toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
    const formattedDate = dayjs(editData.date || new Date()).format("DD-MMM-YYYY");
    const custRoom = (editData.room_number && editData.room_number !== "N/A" && editData.room_number !== "-") ? editData.room_number : "";
    const custName = String(editData.guest_name || "").toUpperCase();

    const purpose = toTitle(cleanPaymentType(editData.adv_type || editData.payment_type));
    const paymentMode = (editData.trans_mode || editData.old_pay_mode || "").toUpperCase();
    const wordsTitle = toTitle(words);
    // "Rcp-0805-CASH 3000.00/-" -> "0805" (only the receipt number code)
    const rawReceiptNo = String(editData.receipt_no || "");
    const receiptCode = (rawReceiptNo.match(/\d+/) || [rawReceiptNo])[0];

    // hotel address, same as the invoice header
    let addressLines = [];
    if (hotelData.address) {
      addressLines = hotelData.address.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    } else {
      if (hotelData.email) addressLines.push(`mail id: ${hotelData.email}`);
      if (hotelData.phone) addressLines.push(`Ph No: ${hotelData.phone}`);
    }
    const rawGstin = String(hotelData.gstin || "").replace(/^GSTIN:\s*/i, "").trim();

    return `
      <html>
        <head>
          <title>Receipt - ${receiptCode}</title>
          <style>
            @media print {
              body {
                margin: 0;
                padding: 0;
                background: #fff;
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100vh;
              }
              .receipt-outer {
                border: none !important;
                box-shadow: none !important;
                margin: 0;
                padding: 0;
                width: 100%;
                max-width: 100%;
              }
              .receipt-inner {
                border: 1.5px solid #000 !important;
                box-shadow: none !important;
                background: #fff !important;
                padding: 15px 25px !important;
              }
            }
            body {
              font-family: Arial, sans-serif;
              background: #f0f2f5;
              margin: 0;
              padding: 20px;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              box-sizing: border-box;
            }
            .receipt-outer {
              border: 1px dashed #555;
              padding: 10px;
              background: #fff;
              width: 100%;
              max-width: 650px;
              box-shadow: 0 4px 10px rgba(0,0,0,0.1);
              box-sizing: border-box;
            }
            .receipt-inner {
              border: 1.5px solid #000;
              padding: 20px 30px;
              background: #fff;
              box-sizing: border-box;
              display: flex;
              flex-direction: column;
            }
            .header-table {
              width: 100%;
              border-collapse: collapse;
            }
            .logo-cell {
              vertical-align: middle;
              text-align: left;
              width: 50%;
            }
            .logo-img {
              max-height: 80px;
              max-width: 240px;
              object-fit: contain;
              display: block;
            }
            .hotel-name-fallback {
              font-size: 20px;
              font-weight: bold;
              margin: 0;
              font-family: serif;
              letter-spacing: 1px;
            }
            .addr-cell {
              text-align: right;
              vertical-align: top;
              font-size: 11px;
              line-height: 1.5;
              color: #000;
              width: 55%;
            }
            .gstin-line {
              font-weight: bold;
            }
            .red-line {
              border-top: 2.5px solid #a33820;
              margin-top: 10px;
              margin-bottom: 8px;
            }
            .receipt-title {
              text-align: center;
              font-size: 22px;
              font-weight: bold;
              color: #000;
              margin-bottom: 4px;
            }
            .details-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }
            .details-table td {
              padding: 9px 0;
              vertical-align: middle;
              font-family: Arial, sans-serif;
              font-size: 14px;
              line-height: 1.5;
            }
            .label {
              width: 1%;
              white-space: nowrap;
              color: #333;
              font-weight: normal;
              text-align: right;
              padding-right: 10px !important;
            }
            .label-date {
              color: #333;
              font-weight: 500;
              text-align: right;
              padding-right: 8px !important;
              white-space: nowrap;
            }
            .value {
              color: #000;
              font-weight: 600;
            }
            .value-date {
              color: #000;
              font-weight: 600;
              text-align: right;
              white-space: nowrap;
              width: 100px;
            }
            .amount-container {
              display: flex;
              align-items: center;
              width: 100%;
            }
            .amount-val {
              font-size: 16px;
              font-weight: bold;
            }
            .payment-text {
              font-size: 14px;
              font-weight: normal;
              margin-left: auto;
              text-align: right;
            }
            .bottom-line {
              border-top: 1.5px solid #000;
              margin-top: 30px;
              margin-bottom: 15px;
            }
            .footer-table {
              width: 100%;
              margin-top: 15px;
              border-collapse: collapse;
            }
            .foot-cell {
              font-size: 13px;
              font-family: Arial, sans-serif;
              color: #333;
              text-align: left;
              font-weight: 500;
            }
            .foot-cell.right {
              text-align: right;
            }
          </style>
        </head>
        <body>
          <div class="receipt-outer">
            <div class="receipt-inner">
              <table class="header-table">
                <tr>
                  <td class="logo-cell">
                    ${logoDataUrl ? `<img src="${logoDataUrl}" class="logo-img">` : `<h2 class="hotel-name-fallback">${hotelData.name || ''}</h2>`}
                  </td>
                  <td class="addr-cell">
                    ${addressLines.map(l => `<div>${l}</div>`).join('')}
                    ${rawGstin ? `<div class="gstin-line">GSTIN: ${rawGstin}</div>` : ''}
                  </td>
                </tr>
              </table>

              <div class="red-line"></div>
              <div class="receipt-title">Receipt</div>
              
              <table class="details-table">
                <tr>
                  <td class="label">Receipt No:</td>
                  <td class="value">${receiptCode}</td>
                  <td class="label-date">Date:</td>
                  <td class="value-date">${formattedDate}</td>
                </tr>
                <tr>
                  <td class="label">Name:</td>
                  <td class="value" colspan="3">${custName}</td>
                </tr>
                <tr>
                  <td class="label">Room No:</td>
                  <td class="value" colspan="3">${custRoom}</td>
                </tr>
                <tr>
                  <td class="label">Purpose of Payment:</td>
                  <td class="value" colspan="3">${purpose}</td>
                </tr>
                <tr>
                  <td class="label">Amount:</td>
                  <td class="value" colspan="3"><span class="amount-val">${formattedAmount}</span></td>
                </tr>
                <tr>
                  <td class="label">Payment Type:</td>
                  <td class="value" colspan="3">${paymentMode}</td>
                </tr>
                <tr>
                  <td class="label">In Word:</td>
                  <td class="value" colspan="3" style="line-height: 1.4;">${wordsTitle}</td>
                </tr>
              </table>
              
              <div class="bottom-line"></div>
              
              <table class="footer-table">
                <tr>
                  <td class="foot-cell">Authorized Signature</td>
                  <td class="foot-cell right">Receiver's Signature</td>
                </tr>
              </table>
            </div>
          </div>
          ${withPrintScript ? `<script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>` : ''}
        </body>
      </html>
    `;
  };

  const handlePrintReceipt = async () => {
    if (!editData) return;
    toast.info('Preparing cash receipt...', { autoClose: 1500 });
    const logoDataUrl = await getLogoDataUrl(hotelData?.logoUrl);

    const printWindow = window.open('', '_blank');
    printWindow.document.write(buildReceiptHtml(logoDataUrl, true));
    printWindow.document.close();
  };

  // Same receipt as PRINT, rendered to a PNG in a hidden frame (keeps the receipt CSS away from the app page)
  const renderReceiptImage = async () => {
    const logoDataUrl = await getLogoDataUrl(hotelData?.logoUrl);
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:720px;height:900px;border:0;';
    document.body.appendChild(frame);
    try {
      const doc = frame.contentDocument;
      doc.open();
      doc.write(buildReceiptHtml(logoDataUrl, false));
      doc.close();
      await new Promise((resolve) => {
        const imgs = Array.from(doc.images).filter((img) => !img.complete);
        if (!imgs.length) return resolve();
        let left = imgs.length;
        imgs.forEach((img) => { img.onload = img.onerror = () => { if (--left === 0) resolve(); }; });
      });
      const canvas = await html2canvas(doc.querySelector('.receipt-inner'), { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
      return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    } finally {
      frame.remove();
    }
  };

  // BEVERAGES / ADDITIONAL SERVICES chosen: the TODAY (first) row of the totals box adds up only those rows
  // REFUND / MARINA UPI / KAMALA UPI button on: same rows as the grid below, so TODAY changes with it too
  const btnRows = accountFilter === REFUND_FILTER ? data.filter((it) => parseFloat(it.refund || 0) > 0)
    : accountFilter ? data.filter((it) => parseFloat(it.upi || 0) > 0 && (it.account_name || '').trim().toUpperCase() === accountFilter)
    : data;
  const typeRows = accountNameFilter === "__BEV" ? btnRows.filter((it) => String(it.id || "").startsWith("STK-"))
    : accountNameFilter === "__SERVICE" ? btnRows.filter((it) => !!it.guest_additional_service_id || String(it.adv_type || "").trim().toUpperCase() === "EXTRA")
    : accountFilter ? btnRows
    : null;
  const todayVal = (k) => {
    if (!typeRows) return parseFloat(summary?.today?.[k] || 0);
    const keys = k === "total" ? ["cash", "upi", "card", "credit", "bank", "cheque"] : [k];
    return typeRows.reduce((s, it) => s + keys.reduce((x, c) => x + (parseFloat(it[c]) || 0), 0), 0);
  };
  // THIS MONTH / YESTERDAY / TODAY VIEW: the view on screen is filled amber and disabled, the others stay clickable
  // page opens on today (activePeriod still empty): TODAY VIEW counts as chosen
  const todayViewOn = !isRange && (activePeriod === "today" || (!activePeriod && dayjs(selectedDate).isSame(dayjs(), "day")));
  const viewBtnSx = (on) => ({
    border: on ? "1px solid #ffd700" : "1px solid #1c2b4d", color: "#ffd700", fontSize: "10px", height: '26px', flex: 1,
    py: 0, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', // text in the vertical middle
    bgcolor: 'transparent', fontWeight: on ? 'bold' : 'normal', '&:hover': { bgcolor: 'rgba(255, 215, 0, 0.1)' },
    '&.Mui-disabled': { bgcolor: '#ffd700', color: '#0b1120', border: '1px solid #ffd700' },
  });

  // USER double click: editData is filled first, then the receipt prints
  const [printPending, setPrintPending] = useState(false);
  useEffect(() => {
    if (!printPending || !editData) return;
    setPrintPending(false);
    handlePrintReceipt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printPending, editData]);

  const handleWhatsAppReceipt = async () => {
    if (!editData) return;
    setWaBusy(true);
    let blob;
    try {
      blob = await renderReceiptImage();
      if (!blob) throw new Error('Empty image');
    } catch (e) {
      console.error('Receipt render failed', e);
      toast.error('Could not create the receipt image');
      setWaBusy(false);
      return;
    }
    setWaBusy(false);

    const fileName = `Receipt_${(editData.receipt_no || editData.id || 'cash').toString().replace(/[^\w-]+/g, '_')}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });

    // Phones: share sheet with the image -> WhatsApp (same as the reservation slip)
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    // Desktop: copy the image (download if copying is blocked) and open the guest's WhatsApp chat
    let copied = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
        copied = true;
      }
    } catch (_) { /* clipboard not permitted */ }
    if (!copied) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    const digits = String(editData.guest_phone_no || editData.phone_number || '').replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    window.open(phone ? `https://wa.me/${phone}` : 'https://web.whatsapp.com/', '_blank');
    toast.info(copied
      ? 'Receipt image copied. In the WhatsApp chat press Ctrl+V, then Send.'
      : 'Receipt image downloaded. Attach it in the WhatsApp chat and Send.', { autoClose: 8000 });
  };

  const tableHeaderStyle = {
    bgcolor: "#0b1120",
    color: "#00d7d7",
    fontSize: "11px",
    fontWeight: "bold",
    border: "1px solid rgba(28, 43, 77, 0.4)",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 0,
    px: 2
  };

  const cellStyle = {
    color: "#fff",
    fontSize: "11px",
    fontWeight: "500",
    border: "1px solid rgba(28, 43, 77, 0.4)",
    textAlign: "center",
    whiteSpace: "nowrap",
    py: 0.5,
  };

  const cleanPaymentType = (type) => {
    if (!type) return "";
    let cleaned = type.replace(/^ADVANCE:\s*/i, "").trim();
    if (/^EARLY\s*CHECK-?IN(\s*CHARGES)?$/i.test(cleaned)) {
      return "EARLY CHECKIN";
    }
    if (/^CHECK[\s-]?OUT\s*\(?PAY\)?$/i.test(cleaned)) {
      return "CHECK OUT (PAY)";
    }
    return cleaned.replace(/\s*CHARGES$/i, "").trim();
  };

  return (
    <Box sx={{ p: 1.5, bgcolor: "#0b1120", minHeight: "100vh" }}>
      <Backdrop
        sx={{
          color: '#fff',
          zIndex: 99999,
          bgcolor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh'
        }}
        open={loading}
      >
        <CircularProgress size={60} sx={{ color: '#00d7d7' }} />
        <Typography sx={{ color: '#ffffff', fontSize: '18px', fontWeight: '500', letterSpacing: '0.5px' }}>Loading transaction data...</Typography>
      </Backdrop>
      {/* Header & Filter Section */}
      <Box sx={{ mb: 0.8 }}>
        <Grid container spacing={1}>
          {/* Top Left: Title and Summary Table */}
          <Grid item xs={5}>
            <Typography sx={{ color: '#ffd700', fontWeight: 'bold', fontSize: '15px', mb: 0.5 }}>
              Day Amount Transactions Report
            </Typography>
            <TableContainer component={Paper} sx={{ bgcolor: 'transparent', border: '1px solid #1c2b4d', borderRadius: '2px', boxShadow: 'none' }}>
              <Table size="small" sx={{ borderCollapse: 'collapse' }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#0b1120' }}>
                    <TableCell sx={{ color: '#00d7d7', fontWeight: 'bold', fontSize: '10px', py: 0.5, px: 1, border: '1px solid #1c2b4d', textAlign: 'center' }}>PERIOD</TableCell>
                    {['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK', 'CHEQUE', 'TOTAL'].map(h => (
                      <TableCell key={h} align="center" sx={{ color: '#00d7d7', fontWeight: 'bold', fontSize: '10px', py: 0.5, px: 1, border: '1px solid #1c2b4d' }}>{h}</TableCell>
                    ))}
                    {[
                      { id: 'refund', key: REFUND_FILTER, label: 'REFUND', hint: 'Show only refund records' },
                      ...accountNames.map((acc) => ({
                        id: acc.id, key: (acc.account_name || '').trim().toUpperCase(),
                        label: `${acc.account_name} UPI`, hint: `Show only ${acc.account_name} UPI transactions`,
                      })),
                    ].map((btn, idx) => {
                      const on = accountFilter === btn.key;
                      return (
                        <TableCell key={btn.id} align="center" sx={{ py: 0.4, px: 0.6, border: '1px solid #1c2b4d', whiteSpace: 'nowrap', ...(idx === 1 ? { borderLeft: '3px solid #4B90FC' } : {}) }}>
                          <Box component="button" type="button" title={on ? 'Show all transactions' : btn.hint}
                            onClick={() => setAccountFilter(on ? null : btn.key)}
                            sx={{
                              width: '100%', border: on ? '1px solid #7cc3ff' : '1px solid #2a5d8a', borderRadius: '4px', cursor: 'pointer',
                              px: 1, py: '3px', fontSize: '10px', fontWeight: 'bold', fontFamily: 'inherit', whiteSpace: 'nowrap',
                              color: on ? '#ffffff' : '#00d7d7',
                              background: on
                                ? 'linear-gradient(180deg, #2f8fe0 0%, #1561a8 100%)'
                                : 'linear-gradient(180deg, #16365a 0%, #0c2038 100%)',
                              boxShadow: on
                                ? '0 0 8px rgba(75,144,252,0.75), inset 0 1px 0 rgba(255,255,255,0.35)'
                                : '0 1px 3px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12)',
                              transition: 'all 0.2s ease',
                              '&:hover': { filter: 'brightness(1.2)' },
                              '&:active': { transform: 'scale(0.96)' },
                            }}>
                            {btn.label}
                          </Box>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, px: 1, border: '1px solid #1c2b4d', textAlign: 'center' }}>
                      {activePeriod === 'yesterday' ? 'YESTERDAY' : (activePeriod === 'today' || dayjs(selectedDate).isSame(dayjs(), 'day')) ? 'TODAY' : dayjs(selectedDate).format('DD-MM-YYYY')}
                      {typeRows && <div style={{ fontSize: '9px', color: '#ffd700' }}>{[accountFilter === REFUND_FILTER ? 'REFUND' : accountFilter ? `${accountFilter} UPI` : '', accountNameFilter === '__BEV' ? 'BEVERAGES' : accountNameFilter === '__SERVICE' ? 'ADDITIONAL SERVICES' : ''].filter(Boolean).join(' / ')}</div>}
                    </TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('cash'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('upi'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('card'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('credit'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('bank'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('cheque'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('total'))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(todayVal('refund'))}</TableCell>
                    {accountNames.map((acc, idx) => (
                      <TableCell key={acc.id} align="center" sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d', ...(idx === 0 ? { borderLeft: '3px solid #4B90FC' } : {}) }}>
                        {typeRows ? Math.round(typeRows.filter((it) => (it.account_name || '').trim().toUpperCase() === (acc.account_name || '').trim().toUpperCase()).reduce((s, it) => s + (parseFloat(it.upi) || 0), 0)) : accountValue('today', acc.account_name)}
                      </TableCell>
                    ))}
                  </TableRow>
                  {!isUserRole && (<>
                  <TableRow>
                    <TableCell sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, px: 1, border: '1px solid #1c2b4d', textAlign: 'center' }}>THIS MONTH</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.cash || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.upi || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.card || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.credit || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.bank || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.cheque || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.total || 0))}</TableCell>
                    <TableCell align="center" sx={{ color: '#fff', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>{Math.round(parseFloat(summary?.this_month?.refund || 0))}</TableCell>
                    {accountNames.map((acc, idx) => (
                      <TableCell key={acc.id} align="center" sx={{ color: '#fff', fontWeight: 'bold', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d', ...(idx === 0 ? { borderLeft: '3px solid #4B90FC' } : {}) }}>
                        {accountValue('this_month', acc.account_name)}
                      </TableCell>
                    ))}
                  </TableRow>
                  <TableRow sx={{ bgcolor: 'rgba(255, 215, 0, 0.06)' }}>
                    <TableCell sx={{ color: '#ffd700', fontWeight: 'bold', fontSize: '11px', py: 0.5, px: 1, border: '1px solid #1c2b4d', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      TOTAL
                      <div style={{ fontSize: '9px', color: '#00d7d7' }}>
                        {fromDate && toDate ? `${dayjs(fromDate).format('DD-MM')} TO ${dayjs(toDate).format('DD-MM')}` : '-'}
                      </div>
                    </TableCell>
                    {['cash', 'upi', 'card', 'credit', 'bank', 'cheque', 'total', 'refund'].map(k => (
                      <TableCell key={k} align="center" sx={{ color: '#ffd700', fontWeight: k === 'total' ? 'bold' : 'normal', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d' }}>
                        {Math.round(parseFloat(rangeSummary?.[k] || 0))}
                      </TableCell>
                    ))}
                    {accountNames.map((acc, idx) => (
                      <TableCell key={acc.id} align="center" sx={{ color: '#ffd700', fontWeight: 'bold', fontSize: '11px', py: 0.5, border: '1px solid #1c2b4d', ...(idx === 0 ? { borderLeft: '3px solid #4B90FC' } : {}) }}>
                        {Math.round(parseFloat(rangeSummary?.accounts?.[(acc.account_name || '').trim().toUpperCase()] || 0))}
                      </TableCell>
                    ))}
                  </TableRow>
                  </>)}
                </TableBody>
              </Table>
            </TableContainer>
          </Grid>

          {/* Top Right: Filter Buttons & Controls */}
          <Grid item xs={7}>
            <Box sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 0.8,
              alignItems: 'flex-start',
              ml: 'auto',
              width: 'fit-content'
            }}>
              {/* Row 1: View Buttons */}
              <Box sx={{ display: 'flex', gap: 1.2, mb: 0.5, width: '420px', justifyContent: 'space-between' }}>
                {!isUserRole && <Button onClick={() => { setSelectedDate(new Date()); setActivePeriod("this_month"); setIsRange(false); }} disabled={activePeriod === "this_month" && !isRange} sx={viewBtnSx(activePeriod === "this_month" && !isRange)}>THIS MONTH VIEW</Button>}
                <Button onClick={() => { setSelectedDate(dayjs().subtract(1, 'day').toDate()); setActivePeriod("yesterday"); setIsRange(false); }} disabled={activePeriod === "yesterday" && !isRange} sx={viewBtnSx(activePeriod === "yesterday" && !isRange)}>YESTERDAY VIEW</Button>
                <Button onClick={() => { setSelectedDate(new Date()); setActivePeriod("today"); setIsRange(false); }} disabled={todayViewOn} sx={viewBtnSx(todayViewOn)}>TODAY VIEW</Button>
              </Box>

              {/* Row 2: Date & Search */}
              <Box sx={{ display: 'flex', gap: 1.2, alignItems: 'center', mb: 0.5, width: '420px' }}>
                {/* the user role picks only Today / Yesterday (no date picker) */}
                {!isUserRole && <DatePicker
                  selected={selectedDate}
                  onChange={(date) => {
                    setActivePeriod(null);
                    setIsRange(false);
                    setSelectedDate(date);
                  }}
                  dateFormat="dd-MM-yyyy"
                  popperPlacement="bottom-end"
                  customInput={<input style={{ backgroundColor: "#0b1120", color: "#ffffff", border: "1px solid #1c2b4d", borderRadius: "4px", padding: "2px 10px", fontSize: "11px", width: "125px", height: "20px", outline: "none", fontWeight: "bold", cursor: "pointer" }} />}
                />}
                <TextField
                  size="small" placeholder="SEARCH GUEST.." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                  sx={{ bgcolor: '#0b1120', flexGrow: 1, '& .MuiOutlinedInput-root': { color: '#fff', fontSize: '11px', height: '26px', '& fieldset': { borderColor: '#1c2b4d' } } }}
                />
                {/* Filter: ALL / BEVERAGES / ADDITIONAL SERVICES / rows of one account (any mode) */}
                <select value={accountNameFilter} onChange={(e) => setAccountNameFilter(e.target.value)} title="Account Name"
                  style={{ backgroundColor: "#0b1120", color: accountNameFilter ? "#FFD700" : "#ffffff", border: "1px solid #1c2b4d", borderRadius: "4px", height: "26px", fontSize: "11px", fontWeight: "bold", padding: "0 6px", minWidth: "130px", outline: "none", cursor: "pointer" }}>
                  <option value="">ALL</option>
                  <option value="__BEV">BEVERAGES</option>
                  <option value="__SERVICE">ADDITIONAL SERVICES</option>
                </select>
              </Box>

              {/* Row 3: Single Range Date Picker (not for the user role) */}
              <Box sx={{ display: isUserRole ? 'none' : 'flex', gap: 1.2, alignItems: 'center', width: '420px' }}>
                <DatePicker
                  selectsRange
                  startDate={fromDate}
                  endDate={toDate}
                  onChange={(dates) => {
                    const [start, end] = dates;
                    setFromDate(start);
                    setToDate(end);
                    if (start && end) {
                      setActivePeriod(null);
                      fetchTransactions(null, true, [start, end]);
                    }
                  }}
                  dateFormat="dd-MM-yyyy"
                  popperPlacement="bottom-end"
                  placeholderText="Select date range"
                  customInput={
                    <input
                      readOnly
                      style={{
                        backgroundColor: "#0b1120",
                        color: "#ffffff",
                        border: "1px solid #1c2b4d",
                        borderRadius: "4px",
                        padding: "0px 10px",
                        fontSize: "11px",
                        width: "400PX",
                        height: "26px",
                        outline: "none",
                        fontWeight: "bold",
                        cursor: "pointer",
                        textAlign: "center"
                      }}
                      value={
                        fromDate && toDate
                          ? `${dayjs(fromDate).format("DD-MM-YYYY")}  →  ${dayjs(toDate).format("DD-MM-YYYY")}`
                          : fromDate
                            ? `${dayjs(fromDate).format("DD-MM-YYYY")}  →  ...`
                            : ""
                      }
                    />
                  }
                />
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Box>

      {/* Main Table Section */}

      <Box sx={{ border: "1px solid #1c2b4d", borderRadius: "4px", overflow: "hidden", bgcolor: "#0b1120" }}>

        <TableContainer sx={{
          maxHeight: "calc(100vh - 200px)",
          '&::-webkit-scrollbar': { height: '4px', width: '8px' },
          '&::-webkit-scrollbar-track': { bgcolor: '#0b1120' },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#1c2b4d', borderRadius: '4px' },
        }}>
          <Table size="small" stickyHeader sx={{ minWidth: 1800 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderStyle}>Booking ID</TableCell>
                <TableCell sx={tableHeaderStyle}>Room Shift</TableCell>
                <TableCell sx={tableHeaderStyle}>Room No</TableCell>
                <TableCell sx={tableHeaderStyle}>Company Name</TableCell>
                <TableCell sx={tableHeaderStyle}>Booking Guest Name</TableCell>
                <TableCell sx={tableHeaderStyle}>Payment Type</TableCell>
                <TableCell sx={tableHeaderStyle}>Cash</TableCell>
                <TableCell sx={tableHeaderStyle}>UPI</TableCell>
                <TableCell sx={tableHeaderStyle}>Card</TableCell>
                <TableCell sx={tableHeaderStyle}>Credit</TableCell>
                <TableCell sx={tableHeaderStyle}>Bank</TableCell>
                <TableCell sx={tableHeaderStyle}>Cheque</TableCell>
                <TableCell sx={tableHeaderStyle}>Refund</TableCell>
                <TableCell sx={tableHeaderStyle}>Account Name</TableCell>
                <TableCell sx={tableHeaderStyle}>User Name</TableCell>
                <TableCell sx={tableHeaderStyle}>Transaction Date / Tim</TableCell>
                <TableCell sx={tableHeaderStyle}>Receipt No</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(() => {
                // account button on: only UPI money received into that account
                const rows = accountFilter === REFUND_FILTER
                  ? data.filter((it) => parseFloat(it.refund || 0) > 0)
                  : accountFilter
                  ? data.filter((it) => parseFloat(it.upi || 0) > 0 && (it.account_name || '').trim().toUpperCase() === accountFilter)
                  : data;
                const shownRows = !accountNameFilter ? rows
                  : accountNameFilter === "__BEV" ? rows.filter((it) => String(it.id || "").startsWith("STK-"))
                  : accountNameFilter === "__SERVICE" ? rows.filter((it) => !!it.guest_additional_service_id || String(it.adv_type || "").trim().toUpperCase() === "EXTRA")
                  : rows.filter((it) => (it.account_name || "").trim().toUpperCase() === accountNameFilter);
                return shownRows.length === 0 ? (
                <TableRow><TableCell colSpan={17} align="center" sx={{ py: 5, color: '#8faac8' }}>No transactions found</TableCell></TableRow>
              ) : (
                shownRows.map((item) => (
                  <TableRow
                    key={item.id}
                    hover
                    onDoubleClick={() => handleRowOpen(item)}
                    onClick={() => setSelectedRow(item.id)}
                    sx={{
                      '& td': { transition: 'background 0.25s ease' },
                      ...(selectedRow === item.id ? {
                        '& td': {
                          bgcolor: '#FF4D4D !important',
                          color: '#FFFFFF !important',
                          fontWeight: 'bold',
                          transition: 'background 0.25s ease',
                        },
                        '& td:last-child': {
                          bgcolor: '#FF3333 !important',
                        }
                      } : {}),
                      cursor: 'pointer',
                    }}
                  >
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>{item.booking_id || "-"}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'center' }}>
                      {item.shifted_from ? `${item.shifted_from}` : "-"}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle }}>
                      {(item.payment_type || "").toUpperCase().includes("RESERVATION") ? "-" : item.room_number}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>{item.company_name}</TableCell>
                    <TableCell sx={{
                      ...cellStyle,
                      textAlign: 'left',
                      px: 2,
                      color: (item.adv_type || "").toUpperCase().includes("MAINTENANCE") || (item.payment_type || "").toUpperCase().includes("MAINTENANCE")
                        ? ((item.status || "").toUpperCase().includes("CLEARED") ? "#4caf50" : "#ff5252")
                        : (selectedRow === item.id ? "#FFFFFF" : "#fff"),
                      fontWeight: (item.adv_type || "").toUpperCase().includes("MAINTENANCE") || (item.payment_type || "").toUpperCase().includes("MAINTENANCE") ? "bold" : "500"
                    }}>
                      {(item.adv_type || "").toUpperCase().includes("MAINTENANCE") || (item.payment_type || "").toUpperCase().includes("MAINTENANCE")
                        ? (item.status || "").toUpperCase()
                        : (item.check_in_guest_name || item.guest_name)}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>
                      {(() => {
                        const label = cleanPaymentType(item.payment_type || item.adv_type || item.status).toUpperCase();
                        // beverages: "BEVERAGES (ITEM X1)" -> small "x" with a gap before the qty
                        const bev = String(item.id || "").startsWith("STK-") && label.match(/^(.*) X(\d+\))$/);
                        // beverages label in yellow (same as THIS MONTH VIEW)
                        if (bev) return <span style={{ color: "#ffd700" }}>{bev[1]} <span style={{ fontSize: "0.85em" }}>x</span>&nbsp;{bev[2]}</span>;
                        // additional services (extra bed, early check-in, breakfast...) in green
                        const isService = !!item.guest_additional_service_id || String(item.adv_type || "").trim().toUpperCase() === "EXTRA";
                        return isService ? <span style={{ color: "#5cff60" }}>{label}</span> : label;
                      })()}
                      {item.issue_type ? ` / ${item.issue_type.toUpperCase()}` : ""}
                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.cash || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.upi || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.card || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.credit || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.bank || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.cheque || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'right', px: 2 }}>{parseFloat(item.refund || 0).toFixed(2)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>{item.account_name || "-"}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>{formatUserName(item.user_name)}</TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>
                      {dayjs(item.date).format("DD-MM-YYYY")} <span style={{ color: '#ffd700', marginLeft: '6px' }}>{dayjs(`2000-01-01 ${item.time}`).format("hh:mm:ss A")}</span>

                    </TableCell>
                    <TableCell sx={{ ...cellStyle, textAlign: 'left', px: 2 }}>{item.receipt_no}</TableCell>
                  </TableRow>
                ))
              );
              })()}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>


      {/* Enhanced Edit Dialog (Matches Customer Advances Details Image - Fully Mobile Responsive) */}
      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        maxWidth="md"
        PaperProps={{
          sx: {
            bgcolor: PANEL_BG,
            color: '#e0e6f0',
            width: { xs: '98vw', sm: '520px' },
            maxWidth: '100%',
            m: { xs: 0.5, sm: 2 },
            border: PANEL_BORDER,
            borderRadius: '0px',
            boxSizing: 'border-box',
            overflowX: 'hidden'
          }
        }}
      >
        <Box sx={{ ...headBar, py: 0.6, px: 2, width: '100%', boxSizing: 'border-box' }}>
          <Typography sx={{ color: '#fff', fontWeight: '500', fontSize: { xs: '14px', sm: '15px' } }}>
            Amount Transactions Edit Page
          </Typography>
        </Box>

        <DialogContent sx={{ mt: 0, bgcolor: PANEL_BG, p: { xs: 1.5, sm: 2.5 }, overflowX: 'hidden', boxSizing: 'border-box', width: '100%' }}>
          {(() => {
            // two columns, label above each box (Room No | Room Type, Guest Name | Booking ID ...)
            const boxSx = (color) => ({
              width: '100%', background: `${FIELD_BG} !important`, boxShadow: FIELD_SHADOW, borderRadius: '0px', border: FIELD_BORDER, boxSizing: 'border-box', height: '35px',
              '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
              '& .MuiOutlinedInput-root': { width: '100%', bgcolor: 'transparent !important', color: (color || '#e0e6f0') + ' !important', fontSize: '12px', fontWeight: 'bold', height: '32px', borderRadius: '0px', border: 'none !important', boxSizing: 'border-box', '& fieldset': { border: 'none !important' }, '&.Mui-disabled': { bgcolor: 'transparent !important' } },
              '& .MuiInputBase-input': { width: '100%', bgcolor: 'transparent !important', color: (color || '#e0e6f0') + ' !important', WebkitTextFillColor: (color || '#e0e6f0') + ' !important', fontSize: '12px', fontWeight: 'bold', padding: '4px 8px', boxSizing: 'border-box' },
              '& .MuiInputBase-input.Mui-disabled': { color: (color || '#e0e6f0') + ' !important', WebkitTextFillColor: (color || '#e0e6f0') + ' !important', opacity: 1 },
              '& .MuiSvgIcon-root': { color: FIELD_ICON },
              '& input::-webkit-calendar-picker-indicator': { filter: 'invert(1)' },
            });
            const menuProps = { displayEmpty: true, MenuProps: { disablePortal: false, PaperProps: { sx: { bgcolor: '#1a2035', color: '#fff', border: '1px solid #3a4a6b', maxHeight: '250px', borderRadius: '0px', '& .MuiMenuItem-root': { fontSize: '12px', py: 1 }, '& .MuiMenuItem-root:hover': { bgcolor: '#253050' }, '& .Mui-selected': { bgcolor: '#4B90FC !important' } } } } };
            const label = (t) => <Typography sx={{ color: LABEL_COLOR, fontSize: '12px', mb: 0.5 }}>{t}</Typography>;
            const isRes = (editData?.payment_type || "").toUpperCase().includes("RESERVATION");
            const ro = (t, field, color) => (
              <Box key={field}>
                {label(t)}
                <TextField fullWidth size="small" disabled value={(field === 'room_number' && isRes) ? "-" : (editData?.[field] || "")} sx={boxSx(color)} />
              </Box>
            );
            const sel = (t, field, options, full) => (
              <Box key={field} sx={full ? { gridColumn: '1 / -1' } : undefined}>
                {label(t)}
                <TextField select fullWidth size="small" value={editData?.[field] || ""} onChange={(e) => handleChange(field, e.target.value)} SelectProps={menuProps} sx={boxSx()}>
                  {[<MenuItem key="empty" value=""><em>-- Select --</em></MenuItem>, ...[...new Set(options.filter(Boolean))].map((opt, i) => <MenuItem key={`${opt}-${i}`} value={opt}>{opt}</MenuItem>)]}
                </TextField>
              </Box>
            );
            const transModes = Array.from(new Set([...paymentModes.map(m => (m.mode_name || m.name || m.option_name || (typeof m === 'string' ? m : "")).trim().toUpperCase()), "CASH", "UPI", "CARD", "CREDIT"])).filter(Boolean);
            const advTypes = (() => {
              const original = (editData?.payment_type || "").trim().toUpperCase();
              const current = (editData?.adv_type || "").trim().toUpperCase();
              const isExtra = original.includes("EXTRA") || original.includes("DAMAGE") || original.includes("SERVICES") || original.includes("EARLY");
              let opts = [];
              if (isExtra) {
                opts = additionalServices.map(s => (s.service_name || "").trim().toUpperCase()).filter(Boolean);
                if (opts.length === 0) opts = ["ADDITIONAL SERVICES", "EXTRA BED", "EXTRA TV", "EXTRA PERSON", "EARLY CHECK-IN CHARGES", "LOCK DAMAGE"];
              } else {
                opts = ["ROOM ADVANCE", "RESERVATION ADV", "RESERVATION UPDATE ADVANCE", "CHECK PAY"];
              }
              if (current && !opts.includes(current)) opts.push(current);
              return opts;
            })();
            const tariffUsers = Array.from(new Set([...users.map(u => (u.name || "").trim().toUpperCase()), (editData?.tariff_by || "").trim().toUpperCase()])).filter(Boolean);
            const accounts = [...new Set([...accountNames.map(acc => acc.account_name).filter(Boolean), editData?.account_name].filter(Boolean))];
            // hh / mm / AM-PM of the receipt time
            const t = dayjs(`2024-01-01T${editData?.time || "00:00:00"}`);
            const setTime = (h, m, ap) => {
              const h24 = ap === "PM" ? (h === "12" ? 12 : parseInt(h, 10) + 12) : (h === "12" ? 0 : parseInt(h, 10));
              handleChange('time', `${String(h24).padStart(2, '0')}:${m}:00`);
            };
            const timeSx = (w) => ({
              background: `${FIELD_BG} !important`, boxShadow: FIELD_SHADOW, color: '#ffffff !important', height: '35px', width: w, flexShrink: 0, borderRadius: '0px', border: FIELD_BORDER, boxSizing: 'border-box',
              '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
              '& .MuiSelect-select': { padding: '4px 0px !important', textAlign: 'center', fontSize: '12px', fontWeight: 'bold', color: '#ffffff !important', pr: '0px !important' },
            });
            const timeMenu = { PaperProps: { sx: { bgcolor: '#223344', color: '#fff', maxHeight: 200, borderRadius: '0px' } } };

            return (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3.5, rowGap: 1.6, width: '100%', boxSizing: 'border-box' }}>
                {ro('Room No:', 'room_number', '#FFD700')}
                {ro('Room Type:', 'room_type')}
                {ro('Guest Name:', 'guest_name')}
                {ro('Booking ID:', 'booking_id', '#FFD700')}
                {ro('Booking Type:', 'booking_type')}
                {ro('Company Name:', 'company_name', '#FFD700')}

                {/* gap between the stay details and the receipt details */}
                <Box sx={{ gridColumn: '1 / -1', height: 4 }} />

                {ro('Old Receipt Amount:', 'old_amount', '#FFD700')}
                <Box>
                  {label('New Receipt Amount:')}
                  <TextField fullWidth size="small" value={editData?.new_receipt_amount || ""} onChange={(e) => handleChange('new_receipt_amount', e.target.value)} sx={boxSx('#FFD700')} />
                </Box>
                {ro('Old Receipt Mode:', 'old_pay_mode')}
                {sel('Trans. Mode:', 'trans_mode', transModes)}
                {sel('Payment Type:', 'adv_type', advTypes, true)}
                {sel('Tariff By:', 'tariff_by', tariffUsers)}
                {sel('Account Name:', 'account_name', accounts)}

                {/* Receipt Date + hh : mm AM/PM */}
                <Box sx={{ gridColumn: '1 / -1' }}>
                  {label('Receipt Date:')}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TextField size="small" type="date" value={editData?.date || ""}
                      onChange={(e) => { const v = e.target.value; if (v) setEditData(prev => ({ ...prev, date: v })); }}
                      sx={{ ...boxSx(), flex: 1, minWidth: 0 }} />
                    <Select size="small" value={editData?.time ? t.format("hh") : "12"} onChange={(e) => setTime(e.target.value, t.format("mm"), t.format("A"))}
                      IconComponent={() => null} sx={timeSx('38px')} MenuProps={timeMenu}>
                      {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => <MenuItem key={h} value={h} sx={{ fontSize: '12px' }}>{h}</MenuItem>)}
                    </Select>
                    <Typography sx={{ color: '#ffffff', fontSize: '12px' }}>:</Typography>
                    <Select size="small" value={editData?.time ? t.format("mm") : "00"} onChange={(e) => setTime(t.format("hh"), e.target.value, t.format("A"))}
                      IconComponent={() => null} sx={timeSx('38px')} MenuProps={timeMenu}>
                      {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => <MenuItem key={m} value={m} sx={{ fontSize: '12px' }}>{m}</MenuItem>)}
                    </Select>
                    <Select size="small" value={editData?.time ? t.format("A") : "AM"} onChange={(e) => setTime(t.format("hh"), t.format("mm"), e.target.value)}
                      IconComponent={() => null} sx={timeSx('55px')} MenuProps={timeMenu}>
                      <MenuItem value="AM" sx={{ fontSize: '12px' }}>AM</MenuItem>
                      <MenuItem value="PM" sx={{ fontSize: '12px' }}>PM</MenuItem>
                    </Select>
                  </Box>
                </Box>
              </Box>
            );
          })()}
        </DialogContent>

        <Box sx={{ display: 'flex', flexWrap: { xs: 'wrap', sm: 'nowrap' }, justifyContent: 'center', gap: { xs: 1, sm: 1.2 }, px: { xs: 1.5, sm: 2.5 }, pt: 0.5, pb: { xs: 1.5, sm: 2.5 }, bgcolor: PANEL_BG, width: '100%', boxSizing: 'border-box' }}>
          {canEditTxn && <Button onClick={handleDelete} sx={{ ...glassBtn('#b23b3b', '36px'), flex: { xs: '1 1 calc(50% - 8px)', sm: '1 1 0' }, px: { xs: 2, sm: 1 } }}>DELETE</Button>}
          <Button onClick={handleWhatsAppReceipt} disabled={waBusy} startIcon={waBusy ? <CircularProgress size={14} color="inherit" /> : null}
            sx={{ ...glassBtn('#90ee90', '36px'), flex: { xs: '1 1 calc(50% - 8px)', sm: '1 1 0' }, px: { xs: 2, sm: 1 } }}>
            WHATSAPP
          </Button>
          <Button onClick={() => setEditOpen(false)} sx={{ ...glassBtn('#ff0000', '36px'), flex: { xs: '1 1 calc(50% - 8px)', sm: '1 1 0' }, px: { xs: 2, sm: 1 } }}>CLOSE</Button>
          {canEditTxn && !blockUpdate && <Button onClick={handleUpdate} sx={{ ...glassBtn('#00be0d', '36px'), flex: { xs: '1 1 calc(50% - 8px)', sm: '1 1 0' }, px: { xs: 2, sm: 1 } }}>UPDATE</Button>}
        </Box>
      </Dialog>

      {/* Row double click: what to open */}
      <Dialog
        open={!!chooseRow}
        onClose={() => setChooseRow(null)}
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', width: { xs: '94vw', sm: '420px' }, maxWidth: '94vw', m: 1, border: PANEL_BORDER, borderRadius: '4px' } }}
      >
        <Box sx={{ px: 2, pt: 2, textAlign: 'center' }}>
          <Typography sx={{ color: '#FFD700', fontWeight: 'bold', fontSize: '14px' }}>
            {[(chooseRow?.payment_type || '').toUpperCase().includes('RESERVATION') ? '' : chooseRow?.room_number, chooseRow?.check_in_guest_name || chooseRow?.guest_name].filter(Boolean).join(' - ')}
          </Typography>
          <Typography sx={{ color: LABEL_COLOR, fontSize: '12px', mt: 0.5 }}>
            {cleanPaymentType(chooseRow?.payment_type).toUpperCase()}{chooseRow?.receipt_no ? ` | ${chooseRow.receipt_no}` : ''}
          </Typography>
        </Box>
        {/* row 1: Transactions Edit Page (full width); row 2: Vocher | Receipt | Print side by side */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.2, p: 2.5, '& .MuiButton-root': { whiteSpace: 'nowrap', width: '100%', minWidth: 0 } }}>
          <Button onClick={() => { const item = chooseRow; setChooseRow(null); handleEditClick(item); }}
            sx={{ ...glassBtn('#00be0d', '36px'), px: 2.5, gridColumn: '1 / -1' }}>
            Transactions Edit Page
          </Button>
          <Button disabled={voucherSaving || !canMakeVoucher(chooseRow)} onClick={() => openVoucher(chooseRow)}
            sx={{ ...glassBtn('#0eceff', '36px'), px: 2.5 }}>
            Vocher
          </Button>
          <Button onClick={() => { const item = chooseRow; setChooseRow(null); openReceipt(item); }}
            sx={{ ...glassBtn('#df27ff', '36px'), px: 2.5 }}>
            Receipt
          </Button>
          {/* Print: the same cash receipt as the Edit Page PRINT button, printed straight from here */}
          <Button disabled={!chooseRow || !!chooseRow?.is_no_show || /^(NS|STK)-/.test(String(chooseRow?.id || ""))}
            onClick={() => { const item = chooseRow; setChooseRow(null); handleEditClick(item, false); setPrintPending(true); }}
            sx={{ ...glassBtn('#ffc400', '36px'), px: 2.5 }}>
            Print
          </Button>
        </Box>
        {chooseRow && !canMakeVoucher(chooseRow) && (
          <Typography sx={{ color: '#ffb74d', fontSize: '12px', textAlign: 'center', px: 2, pb: 2 }}>
            This transaction has no amount, so no voucher.
          </Typography>
        )}
      </Dialog>

      {/* Receipt: money received from the guest of the chosen row, saved as a Payment Receipt */}
      <Dialog
        open={!!receipt}
        onClose={() => !voucherSaving && setReceipt(null)}
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', width: { xs: '94vw', sm: '480px' }, m: 1, border: PANEL_BORDER, borderRadius: '0px' } }}
      >
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#fff', fontWeight: '500', fontSize: '15px' }}>Receipt</Typography>
        </Box>
        <DialogContent sx={{ p: { xs: 1.5, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 1.2 }}>
          {receipt && [
            { label: 'Room No:', value: receipt.room, color: '#FFD700' },
            { label: 'Guest Name:', value: receipt.name },
            { label: 'Booking ID:', value: receipt.booking_id, color: '#FFD700' },
            { label: 'Company Name:', value: receipt.company_name },
            { label: 'Receipt Amount:', field: 'amount' },
            { label: 'Payment Mode:', field: 'pay_mode', options: ['CASH', 'UPI', 'CARD', 'BANK', 'CHEQUE'] },
            ...(receipt.pay_mode && receipt.pay_mode !== 'CASH' ? [
              { label: 'Account Name:', field: 'account_id', options: receiptAccounts.map((a) => ({ value: a.id, label: a.account_name })) },
            ] : []),
            { label: 'Remarks:', field: 'remarks' },
          ].map((f) => popupField(f, receipt, setReceipt))}
        </DialogContent>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, p: 2 }}>
          <Button onClick={() => setReceipt(null)} disabled={voucherSaving} sx={{ ...glassBtn('#ff0000', '36px'), px: 2.5, minWidth: '90px' }}>CLOSE</Button>
          <Button onClick={handleReceiptSave} disabled={voucherSaving} sx={{ ...glassBtn('#00be0d', '36px'), px: 2.5, minWidth: '90px' }}>SAVE</Button>
        </Box>
      </Dialog>

      {/* Refund voucher of the chosen payment: saved to the Refund Report and to Expenses */}
      <Dialog
        open={!!voucher}
        onClose={() => !voucherSaving && setVoucher(null)}
        PaperProps={{ sx: { bgcolor: PANEL_BG, color: '#e0e6f0', width: { xs: '94vw', sm: '480px' }, m: 1, border: PANEL_BORDER, borderRadius: '0px' } }}
      >
        <Box sx={{ ...headBar, py: 0.6, px: 2 }}>
          <Typography sx={{ color: '#fff', fontWeight: '500', fontSize: '15px' }}>Vocher (Refund){voucher?.voucher_id ? ` - ${voucher.voucher_id}` : ''}</Typography>
        </Box>
        <DialogContent sx={{ p: { xs: 1.5, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 1.2 }}>
          {voucher && [
            { label: 'Room No:', value: (voucher.payment_type || '').toUpperCase().includes('RESERVATION') ? '-' : voucher.room_number, color: '#FFD700' },
            { label: 'Guest Name:', value: voucher.check_in_guest_name || voucher.guest_name },
            { label: 'Booking ID:', value: voucher.booking_id, color: '#FFD700' },
            { label: 'Company Name:', value: voucher.company_name },
            { label: 'Payment Type:', value: cleanPaymentType(voucher.payment_type).toUpperCase() },
            ...(voucher.paid !== null ? [{ label: parseFloat(voucher.credit) > 0 ? 'Credit Amount:' : 'Paid Amount:', value: voucher.paid.toFixed(2), color: '#5cff60' }] : []),
            { label: 'Refund Amount:', field: 'refund_amount' },
            { label: 'Refund Mode:', field: 'pay_mode', options: ['CASH', 'UPI'] },
            ...(accountsWith(voucher.pay_mode).length > 0 ? [
              { label: 'Account Name:', field: 'expense_account_id', options: accountsWith(voucher.pay_mode).map((a) => ({ value: a.id, label: a.account_name })) },
            ] : []),
            ...(voucher.pay_mode !== 'CASH' ? [
              { label: 'Phone/UPI No:', field: 'phone_pay_number' },
              { label: 'Paid To:', field: 'phone_pay_name' },
            ] : []),
            { label: 'Remarks:', field: 'remarks' },
          ].map((f) => popupField(f, voucher, changeVoucher))}
        </DialogContent>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.5, p: 2 }}>
          {(voucher?.refund_id ? [
            { label: 'DELETE', onClick: handleVoucherDelete, bg: '#b23b3b' },
            { label: 'CLOSE', onClick: () => setVoucher(null), bg: '#ff0000' },
            { label: 'UPDATE', onClick: handleVoucherSave, bg: '#00be0d' },
          ] : [
            { label: 'CLOSE', onClick: () => setVoucher(null), bg: '#ff0000' },
            { label: 'SAVE', onClick: handleVoucherSave, bg: '#00be0d' },
          ]).map((b) => (
            <Button key={b.label} onClick={b.onClick} disabled={voucherSaving} 
              sx={{ ...glassBtn(b.bg, '36px'), px: 2.5, minWidth: '90px' }}>
              {b.label}
            </Button>
          ))}
        </Box>
      </Dialog>

      {/* Beverages row edit: pay mode and UPI account only */}
      <Dialog
        open={!!bevEdit}
        onClose={() => setBevEdit(null)}
        PaperProps={{ sx: { bgcolor: '#0e1729', color: '#e0e6f0', width: { xs: '94vw', sm: '460px' }, m: 1, border: '1px solid #4D5E69', borderRadius: '0px' } }}
      >
        <Box sx={{ bgcolor: '#008080', py: 1, px: 2, borderBottom: '2px solid #000' }}>
          <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '16px' }}>Beverages Payment Edit</Typography>
        </Box>
        <DialogContent sx={{ p: { xs: 1.5, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {(() => {
            const lbl = { width: '130px', color: '#8faac8', fontSize: '12px', textAlign: 'right', mr: 2, flexShrink: 0 };
            const row = { display: 'flex', alignItems: 'center' };
            const box = {
              flex: 1, bgcolor: '#223344', border: '1px solid #4D5E69', height: '35px', boxSizing: 'border-box',
              '& .MuiOutlinedInput-notchedOutline': { border: 'none !important' },
              '& .MuiOutlinedInput-root': { height: '32px', borderRadius: 0, fontSize: '12px', fontWeight: 'normal' },
              '& .MuiInputBase-input': { color: '#e0e6f0 !important', WebkitTextFillColor: '#e0e6f0 !important', padding: '4px 8px' },
              '& .MuiSvgIcon-root': { color: '#ffffff' },
            };
            const menu = { PaperProps: { sx: { bgcolor: '#1a2035', color: '#fff', border: '1px solid #3a4a6b', borderRadius: 0, '& .MuiMenuItem-root': { fontSize: '12px' }, '& .Mui-selected': { bgcolor: '#4B90FC !important' } } } };
            const ro = (label, value, color) => (
              <Box sx={row}>
                <Typography sx={lbl}>{label}</Typography>
                <TextField size="small" disabled value={value || '-'} sx={{ ...box, '& .MuiInputBase-input': { ...box['& .MuiInputBase-input'], color: `${color || '#e0e6f0'} !important`, WebkitTextFillColor: `${color || '#e0e6f0'} !important` } }} />
              </Box>
            );
            return (
              <>
                {ro('Item:', bevEdit?.payment_type, '#FFD700')}
                {ro('Room No:', bevEdit?.room_number)}
                {ro('Amount:', bevEdit?.old_amount, '#FFD700')}
                {ro('Date:', bevEdit?.date ? dayjs(bevEdit.date).format('DD-MM-YYYY') : '')}
                <Box sx={row}>
                  <Typography sx={lbl}>Pay Mode:</Typography>
                  <TextField select size="small" value={bevEdit?.pay_mode || ''} disabled={!canEditTxn}
                    onChange={(e) => setBevEdit(p => ({ ...p, pay_mode: e.target.value, account_name: e.target.value === 'UPI' ? (p.account_name || '') : '' }))}
                    SelectProps={{ MenuProps: menu }} sx={box}>
                    {['CASH', 'UPI', 'CARD'].map(m => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                  </TextField>
                </Box>
                {bevEdit?.pay_mode === 'UPI' && (
                  <Box sx={row}>
                    <Typography sx={lbl}>Account Name:</Typography>
                    <TextField select size="small" value={bevEdit?.account_name || ''} disabled={!canEditTxn}
                      onChange={(e) => setBevEdit(p => ({ ...p, account_name: e.target.value }))}
                      SelectProps={{ displayEmpty: true, MenuProps: menu }} sx={box}>
                      <MenuItem value=""><em>-- Select --</em></MenuItem>
                      {[...new Set([...accountNames.map(a => (a.account_name || '').trim()).filter(Boolean), bevEdit?.account_name].filter(Boolean))].map(a => (
                        <MenuItem key={a} value={a}>{a} UPI</MenuItem>
                      ))}
                    </TextField>
                  </Box>
                )}
              </>
            );
          })()}
        </DialogContent>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, p: 2 }}>
          <Button onClick={() => setBevEdit(null)} variant="contained" sx={{ bgcolor: '#008080', '&:hover': { bgcolor: '#006666' }, fontWeight: 'bold', px: 4, borderRadius: '0px', height: '36px' }}>CLOSE</Button>
          {canEditTxn && <Button onClick={handleBevUpdate} variant="contained" sx={{ bgcolor: '#008000', '&:hover': { bgcolor: '#006600' }, fontWeight: 'bold', px: 4, borderRadius: '0px', height: '36px' }}>UPDATE</Button>}
        </Box>
      </Dialog>
    </Box>
  );
}
