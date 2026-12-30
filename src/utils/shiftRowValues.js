// Display values of one User Shift row (shift details / login History use the same rules)

export const safeNum = (val) => {
  if (val === null || val === undefined || val === "" || val === "null" || val === "undefined") return 0;
  const n = parseFloat(val);
  return isNaN(n) ? 0 : n;
};

export const getShiftRowValues = (tr) => {
  const statusUpper = ((tr.payment_type || tr.status || "")).toUpperCase();
  const isCreditCheckIn = statusUpper.includes("CHECK IN (CREDIT)") || statusUpper.includes("CHECKIN (CREDIT)") || statusUpper.includes("CHECK-IN (CREDIT)") || ((tr.status === "CHECK IN" || tr.status === "CHECK-IN" || tr.status === "CHECK IN (DAY BEFORE)") && (tr.is_credit || tr.old_pay_mode?.toUpperCase() === "CREDIT"));
  const isReservationUpdateAdvance = tr.status === "RESERVATION_UPDATE_ADVANCE" || tr.payment_type === "RESERVATION UPDATE ADVANCE" || (tr.record_type === "DAY_AMOUNT_TRANSACTION" && !tr.room_number);
  const isReservationUpdateAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_UPDATE_ADVANCE";
  const isReservationAdvanceRow = (tr.status || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE" || (tr.payment_type || "").toUpperCase().replace(/ /g, "_") === "RESERVATION_ADVANCE";
  const pTypeStr = (tr.payment_type || tr.status || tr.adv_type || "").toUpperCase();
  const isAdvanceTx = pTypeStr.includes("ADVANCE") || isReservationUpdateAdvanceRow || isReservationAdvanceRow || isReservationUpdateAdvance;
  const statusStr = (tr.status || tr.payment_type || "").toUpperCase();
  const isPureCheckInRow = (statusStr === "CHECK IN" || statusStr === "CHECK-IN" || statusStr === "CHECKIN" || statusStr.startsWith("CHECK IN (") || statusStr.startsWith("CHECKIN (") || statusStr.startsWith("CHECK-IN (")) && !pTypeStr.includes("ADVANCE");
  const explicitPay = safeNum(tr.cash) + safeNum(tr.upi) + safeNum(tr.card) + safeNum(tr.bank) + safeNum(tr.cheque);
  const singlePay = explicitPay > 0 ? explicitPay : safeNum(tr.old_amount);
  const rawPayment = isAdvanceTx
    ? singlePay
    : (isPureCheckInRow
      ? (explicitPay > 0 ? explicitPay : safeNum(tr.payment || tr.payment_amt || tr.old_amount || 0))
      : ((tr.payment !== undefined && tr.payment !== null && tr.payment !== "")
        ? safeNum(tr.payment)
        : (tr.cumulative_payment !== undefined && tr.cumulative_payment !== null && tr.cumulative_payment !== ""
          ? safeNum(tr.cumulative_payment)
          : singlePay)));
  const payment = isCreditCheckIn ? 0 : rawPayment;
  const gross = safeNum(tr.total_gross || tr.total_charges || tr.gross_amount || tr.old_amount || 0);
  const isCredit = tr.old_pay_mode?.toUpperCase() === "CREDIT" || tr.is_credit || isCreditCheckIn;
  const rawAdvanceVal = isPureCheckInRow ? 0 : safeNum(tr.single_advance !== undefined && tr.single_advance !== null ? tr.single_advance : (tr.advance !== undefined && tr.advance !== null ? tr.advance : (isAdvanceTx ? singlePay : 0)));
  const advanceVal = isCreditCheckIn ? 0 : rawAdvanceVal;
  const backendBal = safeNum(tr.balance_amt !== undefined && tr.balance_amt !== null && tr.balance_amt !== "" ? tr.balance_amt : tr.balance);
  // Check In row: the backend sends the LIVE balance of the stay (0 once checked out or fully
  // paid, same as User Date Wise); gross - payment only as a fallback when it sends none
  const hasBackendBal = (tr.balance_amt !== undefined && tr.balance_amt !== null && tr.balance_amt !== "")
    || (tr.balance !== undefined && tr.balance !== null && tr.balance !== "");
  const balance = isAdvanceTx
    ? 0
    : (isPureCheckInRow
      ? (isCredit ? 0 : (hasBackendBal ? Math.max(0, backendBal) : Math.max(0, gross - payment)))
      : safeNum((tr.balance_amt !== undefined && tr.balance_amt !== null && tr.balance_amt !== "") ? tr.balance_amt : (isCredit ? 0 : gross - payment)));
  let displayPayMode = (isCreditCheckIn || (payment === 0 && advanceVal === 0)) ? "" : (tr.pay_mode || tr.old_pay_mode || "");

  // Refund rows: match User Date Wise Entry Report (gross = refund amount, no payment/advance/balance, mode shown in status)
  const isRefundRow = (tr.payment_type || tr.status || "").toUpperCase() === "REFUND";
  if (isRefundRow) displayPayMode = "";

  return {
    isReservationUpdateAdvanceRow,
    isReservationAdvanceRow,
    rowGross: isRefundRow ? safeNum(tr.refund) : gross,
    // Room Advance: everything paid for the room so far (the Advance column shows this payment)
    rowPayment: isRefundRow ? 0 : (safeNum(tr.paid_so_far) > 0 ? safeNum(tr.paid_so_far) : payment),
    rowAdvance: isRefundRow ? 0 : advanceVal,
    rowBalance: isRefundRow ? 0 : balance,
    displayPayMode,
  };
};

// Room No as User Shift shows it ("--" for reservation rows)
export const getShiftRowRoomNo = (tr, values) =>
  (tr.record_type === "RESERVATION_CREATED" || tr.status === "CONFIRMED" || values.isReservationUpdateAdvanceRow || values.isReservationAdvanceRow)
    ? "--"
    : (tr.room_number || "--");
