import React from "react";
import { Box, Typography, TextField, Button, Select, MenuItem, Checkbox } from "@mui/material";
import dayjs from "dayjs";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { getImageUrl } from "../../utils/getImageUrl";
import { colorBtn } from "./mobileButton";

// Phone layout of the Check-In Update page, in the look of the mobile Reservation form (MobileReservationForm).
// All data, calculations and popups stay in CheckinUpdate; this file only draws the fields.
const darkFieldBase = {
  bgcolor: '#223344',
  color: '#ffffff',
  borderRadius: '0px',
  border: '1px solid #4D5E69',
  boxSizing: 'border-box',
  height: '35px',
  width: '100%',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '& .MuiOutlinedInput-root': {
    color: '#ffffff !important',
    height: '33px',
    fontSize: '13px',
    borderRadius: '0px',
    '&.Mui-disabled': {
      bgcolor: '#1a2633',
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiInputBase-input': {
    padding: '4px 8px',
    color: '#ffffff !important',
    WebkitTextFillColor: '#ffffff !important',
    fontSize: '13px',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiSelect-select': {
    padding: '4px 8px !important',
    fontSize: '13px !important',
    display: 'flex',
    alignItems: 'center',
    color: '#ffffff !important',
    '&.Mui-disabled': {
      color: '#8faac8 !important',
      WebkitTextFillColor: '#8faac8 !important',
    }
  },
  '& .MuiSvgIcon-root': { color: '#8899bb' },
};

// ---------- look of the mobile Check Out page (MobileCheckoutForm) ----------
// border bright in the middle of every side, fading dull towards the corners
const edgeGlow = (bright, dull) => `radial-gradient(ellipse at 50% 50%, ${bright} 0%, ${bright} 62%, ${dull} 100%) border-box`;
const card = {
  background: `linear-gradient(#081a23, #081a23) padding-box, ${edgeGlow('#1d5680', '#08263a')}`,
  border: '2px solid transparent',
  borderRadius: '3px',
  boxShadow: '0 0 4px rgba(10,84,131,0.45)',
};
// glossy navy field: lighter steel band in the middle, dark edges, blue glowing border
const darkField = {
  ...darkFieldBase,
  bgcolor: 'transparent',
  background: [
    'linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.35) 100%) padding-box',
    'linear-gradient(90deg, #070b16 0%, #161d2c 28%, #262e3e 50%, #161d2c 72%, #070b16 100%) padding-box',
    edgeGlow('#4a9fd8', '#1a5a85'),
  ].join(', '),
  border: '1.5px solid transparent',
  borderRadius: '3px',
  boxShadow: '0 0 5px rgba(124,195,255,0.35), inset 0 0 6px rgba(0,0,0,0.9)',
  height: '40px',
  '& .MuiOutlinedInput-root': { ...darkFieldBase['& .MuiOutlinedInput-root'], height: '37px', borderRadius: '3px', background: 'transparent' },
  '& .MuiInputBase-input': {
    ...darkFieldBase['& .MuiInputBase-input'],
    padding: '4px 10px', fontSize: '14px', fontWeight: 'bold',
    color: '#f4f2ff !important', WebkitTextFillColor: '#f4f2ff !important', textShadow: '0 0 4px rgba(180,170,255,0.35)',
  },
  '& .MuiSelect-select': { ...darkFieldBase['& .MuiSelect-select'], fontWeight: 'bold', padding: '4px 10px !important' },
  '& .MuiSvgIcon-root': { color: '#8faac8' },
};

const labelStyle = {
  color: '#dfe8f4',
  fontSize: '12px',
  fontWeight: '500',
  mb: 0.3,
  display: 'block',
  textShadow: '0 1px 2px rgba(0,0,0,0.8)'
};

const rightAlign = { ...darkField, '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right' } };
const balanceField = {
  ...darkField,
  '& .MuiInputBase-input': { ...darkField['& .MuiInputBase-input'], textAlign: 'right', color: '#FFAE5F !important', WebkitTextFillColor: '#FFAE5F !important' },
};
// several fields in one line
const row = {
  display: 'flex', gap: 1, mb: 1.5, alignItems: 'flex-end',
  '& .MuiSelect-select': { fontSize: '12px !important', padding: '4px 4px 4px 8px !important' },
  '& .MuiSelect-icon': { right: 2 },
};
const cell = (flex = 1) => ({ flex, minWidth: 0 });
const dateBox = (locked) => ({
  ...darkField, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
  color: '#f4f2ff', fontSize: '14px', fontWeight: 'bold',
  ...(locked ? { pointerEvents: 'none', opacity: 0.7 } : {}),
});
const showDate = (d) => (d ? dayjs(d).format("DD-MM-YYYY") : "");
const ID_PROOF_TYPES = ['AADHAR', 'VOTER ID', 'PASSPORT', 'DL'];

// the mobile Expenses page (MobileExpenses) uses the same look
export { card, darkField, labelStyle, row, cell };

export default function MobileCheckinUpdate({
  formData, setFormData, handleInputChange, handleDateChange, isFieldDisabled, isUserRole,
  lists, TIME_OPTIONS, shownCheckInTime, timeLabel, onCheckInTimeChange,
  isShortStay, onShortStayDateClick,
  guestImages, imageInputRefs, uploadingImg, handleImageUpload, onImageOpen,
  onNewCreditCompany, isInvoiceGenAllowed, missingAfterCompanyChange, handleUpdate, onClose,
}) {
  const valueOf = (name) => {
    let v = formData[name];
    const empty = v === undefined || v === null || v === "";
    if (empty && name === 'remark') v = formData.remarks;
    if (empty && name === 'child') v = formData.childs;
    return v === undefined || v === null ? "" : String(v);
  };

  const text = (name, label, sx = darkField) => (
    <>
      <Typography noWrap sx={labelStyle}>{label}</Typography>
      <TextField
        fullWidth size="small" name={name} value={valueOf(name)} onChange={handleInputChange}
        disabled={isFieldDisabled(name)} autoComplete="off" sx={sx}
      />
    </>
  );

  const select = (name, label, options = []) => {
    const value = valueOf(name).toUpperCase();
    const opts = options.map(o => String(o).toUpperCase());
    // a saved value that is no longer in the master still shows
    if (value && !opts.includes(value)) opts.unshift(value);
    return (
      <>
        <Typography noWrap sx={labelStyle}>{label}</Typography>
        <Select fullWidth size="small" name={name} value={value} onChange={handleInputChange} disabled={isFieldDisabled(name)} sx={darkField}>
          <MenuItem value="" sx={{ fontSize: '13px' }}><em>-- SELECT --</em></MenuItem>
          {opts.map((o, i) => <MenuItem key={i} value={o} sx={{ fontSize: '13px' }}>{o}</MenuItem>)}
        </Select>
      </>
    );
  };

  const timeSelect = (name, value, onChange) => (
    <>
      <Typography sx={labelStyle}>{name === 'check_in_time' ? 'In Time' : 'Out Time'}</Typography>
      <Select fullWidth size="small" name={name} value={value} onChange={onChange} disabled={isFieldDisabled(name)} sx={darkField}>
        {!TIME_OPTIONS.some(o => o.value === value) && <MenuItem value={value} sx={{ fontSize: '13px' }}>{timeLabel(value)}</MenuItem>}
        {TIME_OPTIONS.map((o) => <MenuItem key={o.value} value={o.value} sx={{ fontSize: '13px' }}>{o.label}</MenuItem>)}
      </Select>
    </>
  );

  const outLocked = isFieldDisabled('check_out_date');
  const firstOutDate = isUserRole && (formData.original_check_out_date || formData.check_out_date)
    ? dayjs(formData.original_check_out_date || formData.check_out_date).toDate()
    : (formData.check_in_date ? dayjs(formData.check_in_date).toDate() : dayjs().toDate());
  const images = Array.isArray(guestImages) ? guestImages : [];

  return (
    <Box sx={{ width: '100%', minHeight: '100%', bgcolor: '#06151d', color: '#e0e6f0', p: '6px', boxSizing: 'border-box' }}>
      <Box sx={{ ...card, boxSizing: 'border-box', width: '100%' }}>

        {/* Top Header */}
        <Box sx={{
          background: 'linear-gradient(180deg, #33a3a3 0%, #237a7a 100%)', py: 0.9, px: 2,
          borderBottom: '1px solid #1d5680', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
        }}>
          <Typography sx={{ fontSize: '18px', color: '#ffffff', fontWeight: '500' }}>Check-In Update</Typography>
        </Box>

        <Box sx={{ px: 2, py: 2 }}>
          {/* ---------- guest ---------- */}
          <Box sx={row}>
            <Box sx={cell(0.5)}>{text('room_number', 'Room No')}</Box>
            <Box sx={cell(1.5)}>{text('booking_guest_name', 'Booking Guest Name')}</Box>
          </Box>
          <Box sx={{ mb: 1.5 }}>{text('check_in_guest_name', 'Check In Guest Name')}</Box>
          <Box sx={row}>
            <Box sx={cell()}>{text('booking_phone_no', 'Booking Phone No')}</Box>
            <Box sx={cell()}>{text('guest_phone_no', 'Check In Phone No')}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell(0.8)}>{select('id_proof_type', 'ID Proof Type', ID_PROOF_TYPES)}</Box>
            <Box sx={cell(1.2)}>{text('id_proof_no', 'ID Proof No')}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{select('state', 'State', lists.states)}</Box>
            <Box sx={cell()}>{select('district_name', 'City', lists.districts)}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{text('address', 'Address')}</Box>
            <Box sx={cell()}>{select('visiting_purpose', 'Visiting Purpose', lists.visitingPurposes)}</Box>
          </Box>

          {/* ---------- booking ---------- */}
          <Box sx={{ mb: 1.5 }}>{select('company_name', 'Company Name', lists.companies)}</Box>
          <Box sx={{ mb: 1.5 }}>{text('booking_id', 'Booking ID')}</Box>
          {/* labels of room_type / booking_type are swapped, same as the web page */}
          <Box sx={row}>
            <Box sx={cell(1.3)}>{select('room_type', 'Booking Type', lists.roomTypes)}</Box>
            <Box sx={cell(1.3)}>{select('booking_type', 'Room Type', lists.bookingTypes)}</Box>
            <Box sx={cell(0.8)}>{select('ep_cp_plan', 'Food Plan', lists.foodPlans)}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>
              <Typography noWrap sx={labelStyle}>Shifted to Today</Typography>
              <Select
                fullWidth size="small" disabled={isFieldDisabled('breakfast_shifted_to_today')} sx={darkField}
                value={formData.breakfast_shifted_to_today ? "YES" : "NO"}
                onChange={(e) => setFormData(p => ({ ...p, breakfast_shifted_to_today: e.target.value === "YES" }))}
              >
                <MenuItem value="NO" sx={{ fontSize: '13px' }}>NO</MenuItem>
                <MenuItem value="YES" sx={{ fontSize: '13px' }}>YES</MenuItem>
              </Select>
            </Box>
            <Box sx={cell()}>{select('citizenship', 'Citizen Ship', lists.citizenships)}</Box>
            <Box sx={cell()}>{select('country_name', 'Country', lists.countries)}</Box>
          </Box>

          {/* ---------- stay ---------- */}
          <Box sx={{ ...row, '& .react-datepicker-wrapper': { width: '100%' } }}>
            <Box sx={cell()}>
              <Typography sx={labelStyle}>Check In Date</Typography>
              <DatePicker
                disabled={isFieldDisabled('check_in_date')}
                selected={formData.check_in_date ? dayjs(formData.check_in_date).toDate() : null}
                onChange={(d) => handleDateChange('check_in_date', d)}
                customInput={<Box sx={dateBox(isFieldDisabled('check_in_date'))}>{showDate(formData.check_in_date)}</Box>}
              />
            </Box>
            <Box sx={cell()}>{timeSelect('check_in_time', shownCheckInTime, onCheckInTimeChange)}</Box>
          </Box>
          <Box sx={{ ...row, '& .react-datepicker-wrapper': { width: '100%' } }}>
            <Box sx={cell()}>
              <Typography sx={labelStyle}>Check Out Date</Typography>
              {/* day use / hourly: no calendar, a popup explains why */}
              {isShortStay ? (
                <Box onClick={() => { if (!outLocked) onShortStayDateClick(); }} sx={dateBox(outLocked)}>{showDate(formData.check_out_date)}</Box>
              ) : (
                <DatePicker
                  disabled={outLocked}
                  selected={formData.check_out_date ? dayjs(formData.check_out_date).toDate() : null}
                  onChange={(d) => handleDateChange('check_out_date', d)}
                  minDate={firstOutDate}
                  customInput={<Box sx={dateBox(outLocked)}>{showDate(formData.check_out_date)}</Box>}
                />
              )}
            </Box>
            <Box sx={cell()}>{timeSelect('check_out_time', formData.check_out_time || "11:00:00", handleInputChange)}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{text('no_of_nights', 'No of Nights')}</Box>
            <Box sx={cell()}>{text('no_of_guests', 'No of Adults')}</Box>
            <Box sx={cell()}>{text('child', 'Childs')}</Box>
          </Box>

          {/* ---------- GST / credit / remark ---------- */}
          <Box sx={row}>
            <Box sx={cell()}>{text('cust_gst_company', 'Guest GST Company')}</Box>
            <Box sx={cell()}>{text('customer_gst_no', 'Guest GST No')}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{select('credit_company', 'Credit Company', lists.creditCompanies)}</Box>
            <Button onClick={onNewCreditCompany} disabled={isFieldDisabled('credit_company')} sx={{ ...colorBtn('#00be0d'), flex: 'none' }}>New Add</Button>
          </Box>
          <Box sx={{ mb: 1.5 }}>{text('reference', 'Reference Name')}</Box>
          <Box sx={{ mb: 1.5 }}>{text('remark', 'Remark')}</Box>

          {/* ---------- guest ID photos: tap an empty box to add, a photo to enlarge ---------- */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mb: 1.5 }}>
            {[0, 1, 2].map((proof) => (
              <Box key={proof} sx={{ minWidth: 0 }}>
                <Typography noWrap sx={labelStyle}>{`ID Proof ${proof + 1}`}</Typography>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  {[proof * 2, proof * 2 + 1].map((idx) => {
                    const url = images[idx] ? getImageUrl(images[idx]) : null;
                    return (
                      <Box key={idx} sx={{ flex: 1, minWidth: 0 }}>
                        <input
                          type="file" accept="image/*" ref={imageInputRefs[idx]} style={{ display: 'none' }}
                          onChange={(e) => e.target.files[0] && handleImageUpload(idx, e.target.files[0])}
                        />
                        <Box
                          onClick={() => (url ? onImageOpen(url) : imageInputRefs[idx].current?.click())}
                          sx={{ ...darkField, height: '52px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer' }}
                        >
                          {url ? (
                            <img src={url} alt={`Guest ID ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <>
                              <Typography sx={{ fontSize: '15px', lineHeight: 1.1 }}>📷</Typography>
                              <Typography sx={{ color: '#8faac8', fontSize: '9px' }}>{uploadingImg[idx] ? '...' : (idx % 2 === 0 ? 'Front' : 'Back')}</Typography>
                            </>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            ))}
          </Box>

          {/* ---------- amounts ---------- */}
          <Box sx={row}>
            <Box sx={cell()}>{text('room_charges', 'Room Charge', rightAlign)}</Box>
            <Box sx={cell()}>{text('total_charges', 'Total Charges', rightAlign)}</Box>
            <Box sx={cell()}>{text('total_tax', 'Tax', rightAlign)}</Box>
          </Box>
          <Box sx={row}>
            <Box sx={cell()}>{text('total_gross', 'Gross Amount', rightAlign)}</Box>
            <Box sx={cell()}>{text('advance_amt', 'Advance', rightAlign)}</Box>
            <Box sx={cell()}>{text('balance_amt', 'Balance', balanceField)}</Box>
          </Box>

          {isInvoiceGenAllowed && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 0.8 }}>
              <Checkbox
                size="small" disabled={isFieldDisabled('print_bill_checkbox')} checked={!!formData.print_bill_checkbox}
                onChange={(e) => setFormData(p => ({ ...p, print_bill_checkbox: e.target.checked }))}
                sx={{ color: '#4CAF50', '&.Mui-checked': { color: '#4CAF50' }, p: 0 }}
              />
              <Typography sx={{ ...labelStyle, mb: 0 }}>Print Bill</Typography>
              {formData.print_bill_checkbox && (formData.invoice_no || formData.next_invoice_no) && (
                <Typography sx={{ fontSize: '12px', color: '#8bc34a', fontWeight: 'bold' }}>
                  {formData.invoice_no ? `Invoice No: ${formData.invoice_no}` : `Next Invoice No: ${formData.next_invoice_no}`}
                </Typography>
              )}
            </Box>
          )}

          {missingAfterCompanyChange.length > 0 && (
            <Typography sx={{ color: '#ff6b6b', fontSize: '12px', fontWeight: 'bold', textAlign: 'center', mt: 1 }}>
              {`Company changed: enter ${missingAfterCompanyChange.join(", ")}`}
            </Typography>
          )}

          {/* ---------- buttons ---------- */}
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button onClick={onClose} sx={colorBtn('#ff0000')}>Close</Button>
            <Button onClick={handleUpdate} disabled={missingAfterCompanyChange.length > 0} sx={colorBtn('#00be0d')}>Update</Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
