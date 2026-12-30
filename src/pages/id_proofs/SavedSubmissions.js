import React, { useState, useEffect } from "react";
import {
  Paper,
  Typography,
  Button,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  useMediaQuery,
  useTheme,
  Chip,
  Dialog,
  DialogContent,
  IconButton,
  TextField,
  InputAdornment,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import SwipeLeftIcon from "@mui/icons-material/SwipeLeft";
import { useNavigate } from "react-router-dom";
import API from "../../API/API";
import { BASE_URL } from "../../API/Constants";
import { getImageUrl } from "../../utils/imageHelper";
import { toast } from "react-toastify";
import dayjs from "dayjs";
import { appConfirm } from "../../components/common/ConfirmDialog";

const api = new API();

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#00d7d7', contrastText: '#ffffff' },
    secondary: { main: '#8faac8', contrastText: '#ffffff' },
    error: { main: '#ef5350' },
    warning: { main: '#ff9800' },
    info: { main: '#29b6f6' },
    success: { main: '#4caf50' },
    background: { default: '#0E1729', paper: '#0b1120' },
    text: { primary: '#ffffff', secondary: '#8faac8' }
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', borderRadius: 0, fontWeight: 600 },
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 0, backgroundImage: 'none' }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 0, fontWeight: 600 }
      }
    }
  }
});

const darkField = {
  bgcolor: "#223344",
  borderRadius: "0px",
  border: "1px solid #4D5E69",
  "& .MuiOutlinedInput-notchedOutline": { border: "none" },
  "& .MuiOutlinedInput-root": { color: "#ffffff !important", height: "32px", fontSize: "13px", borderRadius: "0px" },
  "& .MuiInputBase-input": { padding: "4px 8px", color: "#ffffff !important", WebkitTextFillColor: "#ffffff !important", fontSize: "13px" },
  "& .MuiInputLabel-root": { color: "#8faac8", fontSize: "12px" },
  "& .MuiSvgIcon-root": { color: "#8899bb" },
};

export default function SavedSubmissions() {
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));
  const navigate = useNavigate();

  const userRole = (localStorage.getItem("role") || "").toLowerCase();
  const isUser = userRole === "user";

  const [dataList, setDataList] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [openImage, setOpenImage] = useState(null);

  useEffect(() => {
    fetchData(selectedDate);
  }, [selectedDate]);

  const fetchData = async (dateParam = selectedDate) => {
    setFetching(true);
    try {
      const params = dateParam ? { date: dateParam } : {};
      const response = await api.get("api/guest-images", params);
      if (response && response.data) {
        const responseData = response.data;
        if (Array.isArray(responseData)) {
          setDataList(responseData);
        } else if (responseData.data && Array.isArray(responseData.data)) {
          setDataList(responseData.data);
        } else if (responseData.guest_images && Array.isArray(responseData.guest_images)) {
          setDataList(responseData.guest_images);
        }
      }
    } catch (error) {
      console.error("Error fetching guest images:", error);
    } finally {
      setFetching(false);
    }
  };

  const handleEdit = (item) => {
    navigate("/guest-images", { state: { editItem: item } });
  };

  const handleDelete = async (id) => {
    if (!await appConfirm("Are you sure you want to delete this record?")) return;

    try {
      const response = await api.delete(`api/guest-images/${id}`);
      if (response) {
        toast.success("Record deleted successfully!");
        fetchData();
      }
    } catch (error) {
      console.error("Error deleting record:", error);
    }
  };

  const renderImages = (itemImages) => {
    if (!itemImages || itemImages.length === 0) return <Typography variant="caption" sx={{ color: '#8faac8' }}>No images</Typography>;

    return (
      <Box sx={{ display: 'flex', gap: 0.6, flexWrap: 'nowrap', alignItems: 'center' }}>
        {itemImages.map((img, i) => (
          <Box
            key={i}
            sx={{ cursor: 'pointer', flexShrink: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              setOpenImage(getImageUrl(img));
            }}
          >
            <Box
              component="img"
              src={getImageUrl(img)}
              sx={{
                width: 34,
                height: 34,
                borderRadius: 0,
                objectFit: 'cover',
                border: '1px solid #4D5E69',
                transition: 'transform 0.2s',
                '&:hover': { transform: 'scale(1.1)', borderColor: '#00d7d7' }
              }}
              onError={(e) => { e.target.src = 'https://via.placeholder.com/60?text=Error'; }}
            />
          </Box>
        ))}
      </Box>
    );
  };

  const getStatusChipStyle = (statusStr) => {
    const status = (statusStr || '').toLowerCase().replace(/[^a-z]/g, '');
    if (status.includes('checkin') || status.includes('checkedin') || status.includes('completed') || status.includes('approved')) {
      return {
        bgcolor: '#ef5350',
        color: '#ffffff',
        fontWeight: 700,
      };
    }
    if (status.includes('waiting') || status.includes('pending')) {
      return {
        bgcolor: '#0288d1',
        color: '#ffffff',
        fontWeight: 700,
      };
    }
    return {
      bgcolor: '#616161',
      color: '#ffffff',
      fontWeight: 700,
    };
  };

  const filteredData = dataList.filter((item) => {
    const query = searchQuery.toLowerCase();
    const formattedDate = item.created_at ? dayjs(item.created_at).format("DD-MM-YYYY hh:mm A").toLowerCase() : "";
    return (
      (item.phone_number && item.phone_number.toString().toLowerCase().includes(query)) ||
      (item.guest_name && item.guest_name.toLowerCase().includes(query)) ||
      (item.company_name && item.company_name.toLowerCase().includes(query)) ||
      (item.booking_id && item.booking_id.toLowerCase().includes(query)) ||
      (item.user_name && item.user_name.toLowerCase().includes(query)) ||
      (item.username && item.username.toLowerCase().includes(query)) ||
      (item.room_number && item.room_number.toString().toLowerCase().includes(query)) ||
      (item.status && item.status.toLowerCase().includes(query)) ||
      formattedDate.includes(query)
    );
  });

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ width: '100%', minHeight: 'calc(100vh - 70px)', bgcolor: '#0E1729', py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 2 }, color: '#ffffff' }}>

        {/* Outer Card */}
        <Paper elevation={0} sx={{ bgcolor: '#0b1120', border: '1px solid #4D5E69', borderRadius: 0, minHeight: 450, overflow: 'hidden' }}>

          {/* Teal Header Bar */}
          <Box sx={{ bgcolor: '#2C8D8D', py: 0.8, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #4D5E69' }}>
            <Typography sx={{ color: '#ffffff', fontSize: { xs: '13px', sm: '14px' }, fontWeight: '600', letterSpacing: 0.3 }}>
              Saved Submissions & ID Proofs History
            </Typography>

            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon sx={{ fontSize: '0.85rem !important' }} />}
              onClick={() => navigate("/guest-images")}
              sx={{
                bgcolor: '#1a2236',
                color: '#00d7d7',
                border: '1px solid #4D5E69',
                fontSize: '11px',
                height: '28px',
                px: 1.2,
                borderRadius: '0px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                '&:hover': { bgcolor: '#223344' }
              }}
            >
              Add New Entry
            </Button>
          </Box>

          <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            {/* Controls: Search Bar & Date Picker in a Single Row */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, width: '100%' }}>
              <TextField
                size="small"
                placeholder="Search phone, room, guest, user..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ flex: 1, minWidth: 0, ...darkField }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: '#8899bb' }} />
                    </InputAdornment>
                  ),
                }}
              />

              <TextField
                type="date"
                size="small"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                sx={{ width: { xs: 130, sm: 150 }, flexShrink: 0, ...darkField }}
              />
            </Box>

            {fetching ? (
              <Box display="flex" justifyContent="center" alignItems="center" height={250}>
                <CircularProgress size={28} sx={{ color: '#00d7d7' }} />
              </Box>
            ) : (
              /* Horizontal Scrollable Table for All Devices */
              <TableContainer
                sx={{
                  overflowX: 'auto',
                  borderRadius: 0,
                  border: '1px solid #4D5E69',
                  WebkitOverflowScrolling: 'touch',
                  '&::-webkit-scrollbar': { height: 6 },
                  '&::-webkit-scrollbar-thumb': { backgroundColor: '#4D5E69', borderRadius: 0 }
                }}
              >
                <Table sx={{ minWidth: 850 }} size="small">
                  <TableHead sx={{ bgcolor: '#131B2E' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        CH-IN NAME / PH NO
                      </TableCell>
                      <TableCell sx={{ width: '90px', minWidth: '90px', fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        ROOM NO
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        ID IMAGES
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        COMPANY
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        PERSONS
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        ROOM STATUS
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        USER NAME
                      </TableCell>
                      <TableCell sx={{ fontWeight: 700, py: 0.8, px: 1.5, color: '#8faac8', fontSize: '11px', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: '1px solid #4D5E69' }}>
                        ACTION
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredData.length > 0 ? (
                      filteredData.map((item, index) => (
                        <TableRow
                          key={index}
                          sx={{
                            bgcolor: index % 2 === 0 ? '#0b1120' : '#111927',
                            '&:hover': { bgcolor: '#1a2738' }
                          }}
                        >
                          {/* Ch-In Name / Ph No */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Typography
                              onClick={() => handleEdit(item)}
                              sx={{
                                fontWeight: 700,
                                fontSize: '13px',
                                color: '#00d7d7',
                                cursor: 'pointer',
                                lineHeight: 1.2,
                                '&:hover': { textDecoration: 'underline' }
                              }}
                            >
                              {item.phone_number || '-'}
                            </Typography>
                            {item.guest_name && (
                              <Typography sx={{ fontSize: '11px', fontWeight: 600, color: '#ffffff', lineHeight: 1.2, mt: 0.3, textTransform: 'uppercase' }}>
                                {item.guest_name}
                              </Typography>
                            )}
                          </TableCell>

                          {/* Room No - Static Width */}
                          <TableCell sx={{ width: '90px', minWidth: '90px', py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Box
                              sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid #ef5350',
                                borderRadius: '0px',
                                px: 1.2,
                                height: '24px',
                                minWidth: 42,
                                bgcolor: '#142233',
                                color: '#ef5350',
                                fontWeight: 800,
                                fontSize: '1.1rem'
                              }}
                            >
                              {item.room_number || '-'}
                            </Box>
                          </TableCell>

                          {/* ID Images */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            {renderImages(item.images)}
                          </TableCell>

                          {/* Company / Booking ID */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#ffffff', lineHeight: 1.2, textTransform: 'uppercase' }}>
                              {item.company_name || '-'}
                            </Typography>
                            {item.booking_id && (
                              <Typography sx={{ fontSize: '10px', color: '#8faac8', lineHeight: 1.2, mt: 0.2 }}>
                                {item.booking_id}
                              </Typography>
                            )}
                          </TableCell>

                          {/* No of Persons (adults + children of the stay) */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', textAlign: 'center', borderBottom: '1px solid #1d2a3a' }}>
                            <Typography sx={{ fontSize: '15px', fontWeight: 800, color: '#ffffff', lineHeight: 1.2 }}>
                              {item.no_of_persons !== null && item.no_of_persons !== undefined && item.no_of_persons !== '' ? item.no_of_persons : '-'}
                            </Typography>
                            {Number(item.no_of_child) > 0 && (
                              <Typography sx={{ fontSize: '10px', color: '#8faac8', lineHeight: 1.2, mt: 0.2 }}>
                                + {item.no_of_child} Child
                              </Typography>
                            )}
                          </TableCell>

                          {/* Room Status */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Typography sx={{ fontSize: '11px', color: '#8faac8', mb: 0.2 }}>
                              {item.created_at ? dayjs(item.created_at).format("DD-MM-YYYY hh:mm A") : "-"}
                            </Typography>
                            <Chip
                              label={item.status || 'waiting'}
                              size="small"
                              sx={{
                                height: 18,
                                fontSize: '9px',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                px: 0.4,
                                borderRadius: 0,
                                ...getStatusChipStyle(item.status)
                              }}
                            />
                          </TableCell>

                          {/* User Name */}
                          <TableCell sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Typography sx={{ fontSize: '12px', fontWeight: 700, color: '#00d7d7', textTransform: 'uppercase' }}>
                              {item.user_name || item.username || '-'}
                            </Typography>
                          </TableCell>

                          {/* Action Buttons */}
                          <TableCell align="center" sx={{ py: 0.8, px: 1.5, whiteSpace: 'nowrap', borderBottom: '1px solid #1d2a3a' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={<EditIcon sx={{ fontSize: '0.8rem !important' }} />}
                                onClick={() => handleEdit(item)}
                                sx={{
                                  bgcolor: '#1a2236',
                                  color: '#00d7d7',
                                  border: '1px solid #4D5E69',
                                  height: '26px',
                                  px: 1.2,
                                  borderRadius: 0,
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  '&:hover': { bgcolor: '#223344' }
                                }}
                              >
                                Edit
                              </Button>
                              {!isUser && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="error"
                                  startIcon={<DeleteIcon sx={{ fontSize: '0.8rem !important' }} />}
                                  onClick={() => handleDelete(item.id)}
                                  sx={{
                                    bgcolor: '#ef5350',
                                    color: '#ffffff',
                                    height: '26px',
                                    px: 1.2,
                                    borderRadius: 0,
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    '&:hover': { bgcolor: '#b71c1c' }
                                  }}
                                >
                                  DELETE
                                </Button>
                              )}
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 4, color: '#8faac8', fontSize: '12px' }}>
                          No submissions found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Paper>

        {/* Image Preview Modal */}
        <Dialog open={Boolean(openImage)} onClose={() => setOpenImage(null)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: '#0b1120', border: '1px solid #4D5E69', borderRadius: 0 } }}>
          <IconButton onClick={() => setOpenImage(null)} sx={{ position: 'absolute', right: 4, top: 4, color: 'white' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <DialogContent sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
            {openImage && <Box component="img" src={openImage} sx={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }} />}
          </DialogContent>
        </Dialog>
      </Box>
    </ThemeProvider>
  );
}
