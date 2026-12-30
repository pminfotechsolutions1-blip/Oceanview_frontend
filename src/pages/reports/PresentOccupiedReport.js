import React, { useState, useEffect, useCallback } from "react";
import {
    Box,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TableContainer,
    Button,
    CircularProgress,
    TextField,
    Paper
} from "@mui/material";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import API from "../../API/API";
import { Print } from "@mui/icons-material";

const api = new API();

const headerCellStyle = {
    bgcolor: "#0b1120",
    color: "#00d7d7",
    fontSize: "12px",
    fontWeight: "bold",
    border: "1px solid #1c2b4d",
    textAlign: "left",
    py: 1.5,
    px: 2
};

const bodyCellStyle = {
    color: "#fff",
    fontSize: "12px",
    fontWeight: "500",
    border: "1px solid #1c2b4d",
    textAlign: "left",
    py: 1.5,
    px: 2
};

export default function PresentOccupiedReport() {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));

    const fetchData = useCallback(async (date) => {
        setLoading(true);
        try {
            const res = await api.get(`api/reports/occupancy-data?date=${date}`);
            const payload = res?.data?.data || res?.data;

            let combined = [];
            if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
                // It's a grouped object (continue, check_in, check_out)
                const cont = Array.isArray(payload.continue) ? payload.continue : [];
                const chkin = Array.isArray(payload.check_in) ? payload.check_in : [];
                const chkout = Array.isArray(payload.check_out) ? payload.check_out : [];
                combined = [...cont, ...chkin, ...chkout];
            } else if (Array.isArray(payload)) {
                combined = payload;
            }
            setData(combined);
        } catch (e) {
            toast.error("Failed to fetch occupancy data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData(selectedDate);
    }, [selectedDate, fetchData]);

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        const content = `
      <html>
        <head>
          <title>Present Guest Occupancy Data - ${selectedDate}</title>
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            body { font-family: 'Arial', sans-serif; padding: 20px; color: #000; background: #fff; }
            .header-container { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 5px; }
            .logo { height: 60px; object-fit: contain; }
            .date-display { font-size: 14px; font-weight: bold; }
            .report-title { font-size: 18px; font-weight: bold; border-bottom: 2px solid #000; padding: 5px 0; margin-bottom: 10px; width: 100%; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #000; padding: 10px; text-align: left; font-size: 11px; vertical-align: top; }
            th { background: #f0f4f8; font-weight: bold; text-transform: none; }
            .rno-cell { line-height: 1.4; }
            .company { display: block; font-weight: bold; margin-bottom: 2px; }
            .room { display: block; font-weight: bold; }
            .address-cell { line-height: 1.4; }
            .sub-text { display: block; color: #333; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header-container">
            <img src="/hotel_logo.png" class="logo" onerror="this.style.display='none'" />
            <div class="date-display">${selectedDate}</div>
          </div>
          <div class="report-title">Present Guest Occupancy Data</div>
          
          <table>
            <thead>
              <tr>
                <th style="width: 70px">Room No</th>
                <th style="width: 150px">Company / Booking ID</th>
                <th style="width: 170px">Booking Guest Name / Ph No</th>
                <th style="width: 170px">Check-In Guest Name / Ph No</th>
                <th style="width: 200px">Address</th>
                <th style="width: 120px">Check-In / Out Date</th>
                <th style="width: 140px">ID Proof Type / ID No</th>
              </tr>
            </thead>
            <tbody>
              ${(Array.isArray(data) ? data : []).map((item) => {
                const state = (item.state || '').trim().toUpperCase();
                const district = (item.district || '').trim().toUpperCase();
                const address = (item.address || '').trim().toUpperCase();
                const locationStr = [state, district].filter(Boolean).join(", ");

                const idType = (item.id_proof_type || '').trim().toUpperCase();
                const idNo = (item.id_proof_no || '').trim().toUpperCase();

                const chkInDt = item.check_in_date ? dayjs(item.check_in_date).format("DD-MM-YYYY") : 'N/A';
                const chkOutDt = item.check_out_date ? dayjs(item.check_out_date).format("DD-MM-YYYY") : 'N/A';

                const bGuestName = (item.booking_guest_name || item.guest_name || 'N/A').toUpperCase();
                const bPhoneNo = item.booking_phone_no || item.phone_no || 'N/A';
                const cGuestName = (item.guest_name || 'N/A').toUpperCase();
                const cPhoneNo = item.phone_no || 'N/A';

                return `
                <tr>
                  <td>
                    <span class="room">${item.room_no || item.room_number || 'N/A'}</span>
                  </td>
                  <td class="rno-cell">
                    <span class="company">${item.company_name || 'WALKIN'}</span>
                    <span class="sub-text">${item.booking_id || '-'}</span>
                  </td>
                  <td>
                    <span style="font-weight: bold; display: block;">${bGuestName}</span>
                    <span class="sub-text">${bPhoneNo}</span>
                  </td>
                  <td>
                    <span style="font-weight: bold; display: block;">${cGuestName}</span>
                    <span class="sub-text">${cPhoneNo}</span>
                  </td>
                  <td class="address-cell">
                    <span class="sub-text" style="font-weight: bold;">${locationStr || (address ? '' : 'N/A')}</span>
                    ${address ? `<span class="sub-text" style="font-size: 10px;">${address}</span>` : ''}
                  </td>
                  <td>
                    <span style="display: block;">${chkInDt}</span>
                    <span style="font-weight: bold; display: block;">${chkOutDt}</span>
                  </td>
                  <td class="address-cell">
                    <span class="company">${idType || (idNo ? '' : 'N/A')}</span>
                    ${idNo ? `<span class="room">${idNo}</span>` : ''}
                  </td>
                </tr>
              `;
              }).join('')}
              ${(!Array.isArray(data) || data.length === 0) ? '<tr><td colspan="7" style="text-align:center">No Data Found</td></tr>' : ''}
            </tbody>
          </table>

          <script>
            window.onload = () => {
              window.print();
              window.close();
            };
          </script>
        </body>
      </html>
    `;
        printWindow.document.write(content);
        printWindow.document.close();
    };

    return (
        <Box sx={{ bgcolor: "#0b1120", minHeight: "100vh", p: 3 }}>
            <Box sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 3,
                bgcolor: "#111c31",
                p: 2,
                borderRadius: "8px",
                border: "1px solid #1c2b4d"
            }}>
                <Box>
                    <Typography sx={{ color: "#ffd700", fontWeight: "900", fontSize: "18px", letterSpacing: "1px" }}>
                        PRESENT GUEST OCCUPANCY DATA
                    </Typography>
                    <Typography sx={{ color: "#8faac8", fontSize: "11px" }}>
                        Detailed list of currently checked-in guests.
                    </Typography>
                </Box>
                <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                    <TextField
                        type="date"
                        size="small"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        sx={{
                            backgroundColor: "#1a2035",
                            borderRadius: "4px",
                            "& .MuiInputBase-input": { color: "#fff", py: 1, fontSize: '13px' },
                            "& .MuiOutlinedInput-notchedOutline": { borderColor: "#3a4a6b" }
                        }}
                    />
                    <Button
                        variant="contained"
                        startIcon={<Print />}
                        onClick={handlePrint}
                        disabled={data.length === 0}
                        sx={{ bgcolor: "#28a745", fontWeight: 'bold', "&:hover": { bgcolor: "#218838" } }}
                    >
                        PRINT
                    </Button>
                </Box>
            </Box>

            <Paper sx={{ bgcolor: "#111c31", border: "1px solid #1c2b4d", borderRadius: "8px", overflow: "hidden" }}>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={headerCellStyle}>Room No</TableCell>
                                <TableCell sx={headerCellStyle}>Company / Booking ID</TableCell>
                                <TableCell sx={headerCellStyle}>Booking Guest Name / Ph No</TableCell>
                                <TableCell sx={headerCellStyle}>Check-In Guest Name / Ph No</TableCell>
                                <TableCell sx={headerCellStyle}>Address</TableCell>
                                <TableCell sx={headerCellStyle}>Check-In / Out Date</TableCell>
                                <TableCell sx={headerCellStyle}>ID Proof Type / ID No</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                                        <CircularProgress size={30} sx={{ color: "#ffd700" }} />
                                    </TableCell>
                                </TableRow>
                            ) : (!Array.isArray(data) || data.length === 0) ? (
                                <TableRow>
                                    <TableCell colSpan={7} align="center" sx={{ py: 5, color: "#8faac8" }}>
                                        No guests found for this date.
                                    </TableCell>
                                </TableRow>
                            ) : (Array.isArray(data) ? data : []).map((item, index) => {
                                const state = (item.state || '').trim().toUpperCase();
                                const district = (item.district || '').trim().toUpperCase();
                                const address = (item.address || '').trim().toUpperCase();
                                const locationStr = [state, district].filter(Boolean).join(", ");

                                const idType = (item.id_proof_type || '').trim().toUpperCase();
                                const idNo = (item.id_proof_no || '').trim().toUpperCase();

                                const bGuestName = (item.booking_guest_name || item.guest_name || 'N/A').toUpperCase();
                                const bPhoneNo = item.booking_phone_no || item.phone_no || 'N/A';
                                const cGuestName = (item.guest_name || 'N/A').toUpperCase();
                                const cPhoneNo = item.phone_no || 'N/A';

                                return (
                                    <TableRow key={item.id || index} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                                        <TableCell sx={{ ...bodyCellStyle, fontWeight: 'bold' }}>
                                            {item.room_no || item.room_number || 'N/A'}
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', fontWeight: 'bold', color: '#00d7d7' }}>
                                                    {item.company_name || 'WALKIN'}
                                                </Typography>
                                                <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>
                                                    {item.booking_id || '-'}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', fontWeight: '500' }}>
                                                    {bGuestName}
                                                </Typography>
                                                <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>
                                                    {bPhoneNo}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', fontWeight: '500' }}>
                                                    {cGuestName}
                                                </Typography>
                                                <Typography sx={{ fontSize: '11px', color: '#8faac8' }}>
                                                    {cPhoneNo}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', fontWeight: '500' }}>
                                                    {locationStr || (address ? '' : 'N/A')}
                                                </Typography>
                                                {address && <Typography sx={{ fontSize: '10px', color: '#8faac8', mt: 0.2 }}>{address}</Typography>}
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', color: '#fff' }}>
                                                    {item.check_in_date ? dayjs(item.check_in_date).format("DD-MM-YYYY") : "N/A"}
                                                </Typography>
                                                <Typography sx={{ fontSize: '11px', color: '#ffd700', fontWeight: 'bold' }}>
                                                    {item.check_out_date ? dayjs(item.check_out_date).format("DD-MM-YYYY") : "N/A"}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={bodyCellStyle}>
                                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                                <Typography sx={{ fontSize: '11px', fontWeight: 'bold' }}>
                                                    {idType || (idNo ? '' : 'N/A')}
                                                </Typography>
                                                {idNo && <Typography sx={{ fontSize: '11px', color: '#00e5ff' }}>{idNo}</Typography>}
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>
        </Box>
    );
}
