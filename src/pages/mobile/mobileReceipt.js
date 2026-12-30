import dayjs from "dayjs";
import html2canvas from "html2canvas";
import { toast } from "react-toastify";

// Cash receipt for the mobile Day Amount Transaction page: same receipt as the web
// Day Amount Transactions edit form (PRINT / WHATSAPP), copied here so the web page is untouched.

export const numberToWords = (num) => {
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

export const cleanPaymentType = (type) => {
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

export const getLogoDataUrl = (url) => new Promise((resolve) => {
  if (!url) return resolve('');
  fetch(url, { mode: 'cors' })
    .then(r => r.blob())
    .then(blob => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    })
    .catch(() => resolve(url));
});

// editData: the row being edited (same fields as the web edit form); hotelData: { name, address, email, phone, gstin, logoUrl }
export const buildReceiptHtml = (editData, hotelData, logoDataUrl, withPrintScript) => {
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
              width: 35%;
            }
            /* each address line stays on one line (two address lines, not four) */
            .addr-cell div {
              white-space: nowrap;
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
              width: 65%;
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
              /* baseline: a two-line value ("Two Thousand ... / Rupees Only") starts level with its label,
                 and the bigger amount text sits on the same line as "Amount:" */
              vertical-align: baseline;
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

export const printReceipt = async (editData, hotelData) => {
  if (!editData) return;
  toast.info('Preparing cash receipt...', { autoClose: 1500 });
  const logoDataUrl = await getLogoDataUrl(hotelData?.logoUrl);
  const printWindow = window.open('', '_blank');
  if (!printWindow) { toast.error('Allow pop-ups to print'); return; }
  printWindow.document.write(buildReceiptHtml(editData, hotelData, logoDataUrl, true));
  printWindow.document.close();
};

// receipt page for the in-page preview (iframe srcDoc), logo inlined
// The receipt is laid out for 650px; on a phone it is drawn at that width and scaled down to fit,
// so the logo / address / rows keep the same alignment as the printed receipt.
const PREVIEW_FIT = `
  <style>
    html, body { overflow: hidden !important; }
    body { display: block !important; padding: 8px !important; box-sizing: border-box !important; }
    .receipt-outer { width: 650px !important; max-width: none !important; transform-origin: top left; }
    /* bigger text: the page is scaled down to about half on a phone */
    .addr-cell { font-size: 14px !important; }
    .receipt-title { font-size: 30px !important; }
    .details-table td { font-size: 21px !important; padding-top: 11px !important; padding-bottom: 11px !important; }
    /* gap between every label and its value ("Receipt No:  1403", "Date:  11-Dec-2026") */
    .details-table td.label, .details-table td.label-date { padding-right: 16px !important; }
    .details-table td.label-date { padding-left: 16px !important; }
    .amount-val { font-size: 24px !important; }
    .foot-cell { font-size: 18px !important; }
    .logo-img { max-height: 90px !important; }
  </style>
  <script>
    (function () {
      function fit() {
        var o = document.querySelector('.receipt-outer');
        if (!o) return;
        var s = Math.min(1, (document.documentElement.clientWidth - 16) / 650);
        o.style.transform = 'scale(' + s + ')';
        // the scaled receipt's real height (a CSS transform does not shrink the layout box)
        var h = Math.ceil(o.getBoundingClientRect().height) + 16;
        document.body.style.setProperty('height', h + 'px', 'important');
        document.body.setAttribute('data-fit-height', h);
      }
      window.addEventListener('load', fit);
      window.addEventListener('resize', fit);
      fit();
    })();
  </script>`;

export const receiptPreviewHtml = async (editData, hotelData) =>
  buildReceiptHtml(editData, hotelData, await getLogoDataUrl(hotelData?.logoUrl), false)
    .replace('</body>', `${PREVIEW_FIT}</body>`);

// DOWNLOAD PDF: the same receipt as an A4 PDF file
export const downloadReceiptPdf = async (editData, hotelData) => {
  if (!editData) return;
  try {
    const canvas = await renderReceiptCanvas(editData, hotelData);
    const { default: html2pdf } = await import("html2pdf.js");
    const fileName = `Receipt_${(editData.receipt_no || editData.id || 'cash').toString().replace(/[^\w-]+/g, '_')}.pdf`;
    await html2pdf().set({
      margin: 10,
      filename: fileName,
      image: { type: 'jpeg', quality: 0.98 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    }).from(canvas, 'canvas').save();
  } catch (e) {
    console.error('Receipt PDF failed', e);
    toast.error('Could not create the PDF');
  }
};

const renderReceiptImage = async (editData, hotelData) => {
  const canvas = await renderReceiptCanvas(editData, hotelData);
  return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
};

const renderReceiptCanvas = async (editData, hotelData) => {
  const logoDataUrl = await getLogoDataUrl(hotelData?.logoUrl);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:720px;height:900px;border:0;';
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    doc.open();
    doc.write(buildReceiptHtml(editData, hotelData, logoDataUrl, false));
    doc.close();
    await new Promise((resolve) => {
      const imgs = Array.from(doc.images).filter((img) => !img.complete);
      if (!imgs.length) return resolve();
      let left = imgs.length;
      imgs.forEach((img) => { img.onload = img.onerror = () => { if (--left === 0) resolve(); }; });
    });
    return await html2canvas(doc.querySelector('.receipt-inner'), { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  } finally {
    frame.remove();
  }
};

// Phone: share sheet with the receipt image -> WhatsApp; otherwise download + open the guest's chat
export const whatsappReceipt = async (editData, hotelData) => {
  if (!editData) return;
  let blob;
  try {
    blob = await renderReceiptImage(editData, hotelData);
    if (!blob) throw new Error('Empty image');
  } catch (e) {
    toast.error('Could not create the receipt image');
    return;
  }
  const fileName = `Receipt_${(editData.receipt_no || editData.id || 'cash').toString().replace(/[^\w-]+/g, '_')}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  const digits = String(editData.guest_phone_no || editData.phone_number || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  window.open(phone ? `https://wa.me/${phone}` : 'https://web.whatsapp.com/', '_blank');
  toast.info('Receipt image downloaded. Attach it in the WhatsApp chat and Send.', { autoClose: 8000 });
};