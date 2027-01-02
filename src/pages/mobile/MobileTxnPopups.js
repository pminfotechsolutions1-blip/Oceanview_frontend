import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress, Dialog, Button } from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { colorBtn } from "./mobileButton";
import { cleanPaymentType } from "./mobileReceipt";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

// Popups of the mobile Day Amount Transaction list. Same options, checks and API calls as the web
// Day Amount Transactions page: the row options (Transactions Edit Page | Vocher | Receipt | Print),
// the refund voucher and the new payment receipt. Shown to admin / super admin only.

// ---------- shared look (the edit form of the list uses it too) ----------
export const fInp = { width: '100%', height: '38px', background: '#223344', color: '#ffffff', border: '1px solid #4D5E69', padding: '0 8px', fontSize: '15px', fontWeight: 'bold', boxSizing: 'border-box', colorScheme: 'dark', borderRadius: 0 };
export const fRo = { ...fInp, background: '#1a2633', color: '#8faac8' };
// index.css gives every dialog a white !important border; "mdt-dlg" (two-class rule in the list page) removes it here only
export const dlgPaper = { className: 'mdt-dlg', sx: { bgcolor: '#0e1729', color: '#e0e6f0', width: '94vw', maxWidth: '460px', m: 1, border: 'none', outline: 'none', boxShadow: 'none', backgroundImage: 'none', borderRadius: 0 } };
export const dlgHead = (t) => (
  <Box sx={{ bgcolor: '#008080', py: 1, px: 2, borderBottom: '2px solid #000' }}>
    <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '16px' }}>{t}</Typography>
  </Box>
);
// label + field (outside the page component so inputs keep focus while typing)
export const Row = ({ label, children }) => (
  <Box sx={{ mb: 1.2, flex: 1, minWidth: 0 }}>
    <Typography sx={{ color: '#8faac8', fontSize: '12px', mb: '3px' }}>{label}</Typography>
    {children}
  </Box>
);
const Two = ({ children }) => <Box sx={{ display: 'flex', gap: 1 }}>{children}</Box>;
const Ro = ({ label, value, color }) => (
  <Row label={label}><input disabled value={value || '-'} style={{ ...fRo, fontSize: '13px', ...(color ? { color } : {}) }} /></Row>
);
const amountText = (v) => v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

// ---------- row helpers ----------
const PAID_COLS = ['cash', 'upi', 'card', 'bank', 'cheque', 'credit'];
// amount of this row that a voucher can refund (credit rows too)
const paidAmount = (item) => PAID_COLS.reduce((t, k) => t + (parseFloat(item?.[k]) || 0), 0);
export const isRefundRow = (item) => parseFloat(item?.refund) > 0;
const canMakeVoucher = (item) => paidAmount(item) > 0 && !isRefundRow(item);
// voucher number of a REFUND row (receipt VOC-0003-UPI 100/-  ->  3)
export const refundIdOf = (item) => parseInt((/^VOC-(\d+)/i.exec(String(item?.receipt_no || "")) || [])[1], 10) || 0;
const isReservation = (item) => String(item?.payment_type || '').toUpperCase().includes('RESERVATION');
const guestOf = (item) => item?.check_in_guest_name || item?.guest_name || '';

// ---------- row options ----------
export function MobileTxnChooser({ item, onClose, onEdit, onVoucher, onReceipt, onPrint }) {
  const pick = (fn) => () => { onClose(); fn(item); };
  return (
    <Dialog open={!!item} onClose={onClose} PaperProps={dlgPaper}>
      <Box sx={{ px: 2, pt: 2, textAlign: 'center' }}>
        <Typography sx={{ color: '#FFD700', fontWeight: 'bold', fontSize: '15px' }}>
          {[isReservation(item) ? '' : item?.room_number, guestOf(item)].filter(Boolean).join(' - ')}
        </Typography>
        <Typography sx={{ color: '#8faac8', fontSize: '12px', mt: 0.5 }}>
          {cleanPaymentType(item?.payment_type).toUpperCase()}{item?.receipt_no ? ` | ${item.receipt_no}` : ''}
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, p: 2 }}>
        <Button sx={{ ...colorBtn('#00be0d', '42px'), gridColumn: '1 / -1' }} onClick={pick(onEdit)}>Transactions Edit Page</Button>
        <Button sx={colorBtn('#0eceff', '42px')} disabled={!canMakeVoucher(item)} onClick={pick(onVoucher)}>Vocher</Button>
        <Button sx={colorBtn('#df27ff', '42px')} onClick={pick(onReceipt)}>Receipt</Button>
        <Button sx={colorBtn('#ffc400', '42px')} onClick={pick(onPrint)}>Print</Button>
        <Button sx={{ ...colorBtn('#ff0000', '38px'), gridColumn: '1 / -1' }} onClick={onClose}>Close</Button>
      </Box>
      {item && !canMakeVoucher(item) && (
        <Typography sx={{ color: '#ffb74d', fontSize: '12px', textAlign: 'center', px: 2, pb: 2 }}>
          This transaction has no amount, so no voucher.
        </Typography>
      )}
    </Dialog>
  );
}

// ---------- refund voucher: saved to the Refund Report and to Expenses ----------
// Expenses accounts that have this pay mode; the payment's own account is chosen first
const accountsWith = (mode, list) => list.filter((a) => (a.pay_mode || '').split(',').some((m) => m.trim() === mode));
const defaultAccount = (mode, name, list) => {
  const options = accountsWith(mode, list);
  return (options.find((a) => a.account_name === (name || '').trim().toUpperCase()) || (options.length === 1 ? options[0] : null))?.id || '';
};

// onNoVoucher: a REFUND row without a Refund Report entry (only the row itself can be opened)
export function MobileVoucher({ item, onClose, onSaved, onNoVoucher }) {
  const [voucher, setVoucher] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setVoucher(null);
    if (!item) return;
    let alive = true;
    (async () => {
      const refund = isRefundRow(item);
      const refundId = refund ? refundIdOf(item) : 0;
      let list = [];
      let saved = null;
      try {
        const [acc, res] = await Promise.all([
          api.get('api/expense-accounts', null, true).catch(() => null),
          api.get(refundId ? `api/refund-reports?voucher_id=${refundId}` : `api/refund-reports?transaction_id=${item.id}`),
        ]);
        list = Array.isArray(acc?.data) ? acc.data : [];
        const found = Array.isArray(res?.data) ? res.data : [];
        // a voucher already made for this payment opens with its own values, for UPDATE / DELETE
        saved = (refundId ? found.find((r) => Number(r.id) === refundId) : found[0]) || null;
      } catch (e) {
        if (!alive) return;
        if (!e?.response?.data?.message) toast.error("Voucher could not be opened");
        onClose();
        return;
      }
      if (!alive) return;
      if (refundId && !saved) { onClose(); onNoVoucher(item); return; }
      // refunds are given only in cash or UPI
      const own = parseFloat(item.upi) > 0 ? 'UPI' : 'CASH';
      const mode = !saved ? own : (String(saved.pay_mode || own).toUpperCase() === 'UPI' ? 'UPI' : 'CASH');
      setAccounts(list);
      setVoucher({
        ...item,
        // REFUND row: the payment it was made against (null = check-out refund, or payment deleted)
        paid: refund ? (parseFloat(saved?.paid_amount) || null) : paidAmount(item),
        payment_type: refund ? (saved?.paid_type || item.payment_type) : item.payment_type,
        refund_id: saved?.id || null,
        voucher_id: saved?.voucher_id || '',
        refund_amount: (saved ? parseFloat(saved.refund_amount) || 0 : paidAmount(item)).toFixed(2),
        pay_mode: mode,
        phone_pay_number: saved ? (saved.phone_pay_number || '') : (item.guest_phone_no || item.phone_number || ''),
        phone_pay_name: saved ? (saved.phone_pay_name || '') : guestOf(item),
        remarks: String(saved?.remarks || "").replace(/^AGAINST RCP-\d+(:\s*)?/i, "").replace(/\s*\[ADV [\d.]+\]\s*$/i, ""),
        expense_account_id: accountsWith(mode, list).find((a) => a.id === saved?.expense_account_id)?.id || defaultAccount(mode, item.account_name, list),
      });
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const set = (k, v) => setVoucher((p) => ({ ...p, [k]: v }));
  // a mode change also changes the account list
  const setMode = (mode) => setVoucher((p) => ({
    ...p, pay_mode: mode,
    expense_account_id: accountsWith(mode, accounts).some((a) => a.id === p.expense_account_id) ? p.expense_account_id : defaultAccount(mode, p.account_name, accounts),
  }));
  const options = voucher ? accountsWith(voucher.pay_mode, accounts) : [];

  const save = async () => {
    if (!voucher || busy) return;
    const amount = parseFloat(voucher.refund_amount) || 0;
    if (amount <= 0) { toast.error("Enter the refund amount"); return; }
    if (voucher.paid !== null && amount > voucher.paid) {
      toast.error(`Refund cannot be more than the transaction amount (${voucher.paid.toFixed(2)})`);
      return;
    }
    if (options.length > 0 && !voucher.expense_account_id) { toast.error("Select the Account Name"); return; }
    setBusy(true);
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
      onSaved();
    } catch (e) {
      // the API helper already shows the server's message
      if (!e?.response?.data?.message) toast.error("Voucher could not be saved");
    } finally {
      setBusy(false);
    }
  };

  // removes only the voucher (Refund Report entry + REFUND row), never the payment
  const remove = async () => {
    if (!voucher?.refund_id || busy) return;
    if (!await appConfirm(`Are you sure you want to delete voucher ${voucher.voucher_id}?`)) return;
    setBusy(true);
    try {
      await api.delete(`api/refund-reports/${voucher.refund_id}`);
      toast.success(`Voucher ${voucher.voucher_id} deleted`);
      onSaved();
    } catch (e) {
      if (!e?.response?.data?.message) toast.error("Voucher could not be deleted");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!item} onClose={() => !busy && onClose()} PaperProps={dlgPaper}>
      {dlgHead(`Vocher (Refund)${voucher?.voucher_id ? ` - ${voucher.voucher_id}` : ''}`)}
      {!voucher ? (
        <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress size={26} sx={{ color: '#7cc3ff' }} /></Box>
      ) : (
        <Box sx={{ p: 1.5, maxHeight: '68vh', overflowY: 'auto' }}>
          <Two>
            <Ro label="Room No" value={isReservation(voucher) ? '-' : voucher.room_number} color="#FFD700" />
            <Ro label="Guest Name" value={guestOf(voucher)} />
          </Two>
          <Two>
            <Ro label="Booking ID" value={voucher.booking_id} color="#FFD700" />
            <Ro label="Company Name" value={voucher.company_name} />
          </Two>
          <Two>
            <Ro label="Payment Type" value={cleanPaymentType(voucher.payment_type).toUpperCase()} />
            {voucher.paid !== null && <Ro label={parseFloat(voucher.credit) > 0 ? 'Credit Amount' : 'Paid Amount'} value={voucher.paid.toFixed(2)} color="#5cff60" />}
          </Two>
          <Two>
            <Row label="Refund Amount">
              <input inputMode="decimal" value={voucher.refund_amount} onChange={(e) => set('refund_amount', amountText(e.target.value))} style={{ ...fInp, color: '#FFD700' }} />
            </Row>
            <Row label="Refund Mode">
              <select value={voucher.pay_mode} onChange={(e) => setMode(e.target.value)} style={fInp}>
                {['CASH', 'UPI'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Row>
          </Two>
          {options.length > 0 && (
            <Row label="Account Name">
              <select value={voucher.expense_account_id || ''} onChange={(e) => set('expense_account_id', Number(e.target.value) || '')} style={fInp}>
                <option value="">-- Select --</option>
                {options.map((a) => <option key={a.id} value={a.id}>{a.account_name}</option>)}
              </select>
            </Row>
          )}
          {voucher.pay_mode !== 'CASH' && (
            <Two>
              <Row label="Phone/UPI No"><input value={voucher.phone_pay_number} onChange={(e) => set('phone_pay_number', e.target.value)} style={fInp} /></Row>
              <Row label="Paid To"><input value={voucher.phone_pay_name} onChange={(e) => set('phone_pay_name', e.target.value)} style={fInp} /></Row>
            </Two>
          )}
          <Row label="Remarks"><input value={voucher.remarks} onChange={(e) => set('remarks', e.target.value)} style={fInp} /></Row>
        </Box>
      )}
      <Box sx={{ display: 'flex', gap: 1, p: 1.5, pt: 0.5 }}>
        {voucher?.refund_id && <Button sx={colorBtn('#0eceff')} disabled={busy} onClick={remove}>Delete</Button>}
        <Button sx={colorBtn('#ff0000')} disabled={busy} onClick={onClose}>Close</Button>
        <Button sx={colorBtn('#00be0d')} disabled={busy || !voucher} onClick={save}>{voucher?.refund_id ? 'Update' : 'Save'}</Button>
      </Box>
    </Dialog>
  );
}

// ---------- Receipt: a new Payment Receipt in the guest's name (amount and mode always start empty) ----------
export function MobileNewReceipt({ item, onClose, onSaved }) {
  const empty = { amount: '', pay_mode: '', account_id: '', remarks: '' };
  const [f, setF] = useState(empty);
  const [accounts, setAccounts] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item) return;
    let alive = true;
    setF(empty);
    const today = dayjs().format('YYYY-MM-DD');
    api.get('api/payment-receipts', { from: today, to: today }, true)
      .then((res) => { if (alive) setAccounts(res?.data?.accounts || []); })
      .catch(() => { if (alive) toast.error('Accounts could not be loaded'); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const room = isReservation(item) ? '' : (item?.room_number || '');

  const save = async () => {
    if (!item || busy) return;
    const name = guestOf(item);
    const amount = parseFloat(f.amount) || 0;
    if (!name.trim()) { toast.error('This row has no guest name'); return; }
    if (amount <= 0) { toast.error('Enter the receipt amount'); return; }
    if (!f.pay_mode) { toast.error('Select the Payment Mode'); return; }
    if (f.pay_mode === 'UPI' && !f.account_id) { toast.error('Select the UPI account'); return; }
    setBusy(true);
    try {
      const res = await api.post('api/payment-receipts', {
        name,
        description: ['RECEIPT', room && `ROOM ${room}`, item.booking_id, f.remarks.trim()].filter(Boolean).join(' - '),
        receipt_date: dayjs().format('YYYY-MM-DD'),
        receipt_time: dayjs().format('HH:mm'),
        amount,
        pay_mode: f.pay_mode,
        account_id: f.pay_mode === 'CASH' ? null : (f.account_id || null),
      }, true);
      toast.success(res?.data?.message || 'Receipt saved');
      onSaved();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Receipt could not be saved');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!item} onClose={() => !busy && onClose()} PaperProps={dlgPaper}>
      {dlgHead('Receipt')}
      <Box sx={{ p: 1.5, maxHeight: '68vh', overflowY: 'auto' }}>
        <Two>
          <Ro label="Room No" value={room} color="#FFD700" />
          <Ro label="Guest Name" value={guestOf(item)} />
        </Two>
        <Two>
          <Ro label="Booking ID" value={item?.booking_id} color="#FFD700" />
          <Ro label="Company Name" value={item?.company_name} />
        </Two>
        <Two>
          <Row label="Receipt Amount">
            <input inputMode="decimal" value={f.amount} onChange={(e) => set('amount', amountText(e.target.value))} style={{ ...fInp, color: '#FFD700' }} />
          </Row>
          <Row label="Payment Mode">
            <select value={f.pay_mode} onChange={(e) => set('pay_mode', e.target.value)} style={fInp}>
              <option value="">-- Select --</option>
              {['CASH', 'UPI', 'CARD', 'BANK', 'CHEQUE'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Row>
        </Two>
        {f.pay_mode && f.pay_mode !== 'CASH' && (
          <Row label="Account Name">
            <select value={f.account_id} onChange={(e) => set('account_id', Number(e.target.value) || '')} style={fInp}>
              <option value="">-- Select --</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.account_name}</option>)}
            </select>
          </Row>
        )}
        <Row label="Remarks"><input value={f.remarks} onChange={(e) => set('remarks', e.target.value)} style={fInp} /></Row>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, p: 1.5, pt: 0.5 }}>
        <Button sx={colorBtn('#ff0000')} disabled={busy} onClick={onClose}>Close</Button>
        <Button sx={colorBtn('#00be0d')} disabled={busy} onClick={save}>Save</Button>
      </Box>
    </Dialog>
  );
}
