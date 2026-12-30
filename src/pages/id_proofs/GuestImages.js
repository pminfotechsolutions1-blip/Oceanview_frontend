import React, { useState, useEffect } from "react";
import {
  Paper,
  Typography,
  TextField,
  Button,
  Box,
  CircularProgress,
  Autocomplete,
  useMediaQuery,
  useTheme,
  Dialog,
  DialogContent,
  IconButton,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useLocation, useNavigate } from "react-router-dom";
import API from "../../API/API";
import { BASE_URL } from "../../API/Constants";
import { getImageUrl } from "../../utils/imageHelper";
import { toast } from "react-toastify";
import dayjs from "dayjs";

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
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 0 }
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
  "& .MuiInputBase-input.Mui-disabled": { color: "#8faac8 !important", WebkitTextFillColor: "#8faac8 !important", fontSize: "13px" },
  "& .MuiInputLabel-root": { color: "#8faac8", fontSize: "12px" },
  "& .MuiSvgIcon-root": { color: "#8899bb" },
};

const labelStyle = {
  color: "#8faac8",
  fontSize: "11px",
  mb: 0.4,
  display: "block",
  fontWeight: 600,
};

export default function GuestImages() {
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));
  const location = useLocation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    phone_number: "",
    room_number: "",
    guest_name: "",
    company_name: "",
    booking_id: "",
    status: "waiting",
    created_at: "",
  });

  const [images, setImages] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [pastRecords, setPastRecords] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const [loading, setLoading] = useState(false);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [fetchingRooms, setFetchingRooms] = useState(false);
  const [autoLookupLoading, setAutoLookupLoading] = useState(false);

  const [editId, setEditId] = useState(null);
  const [openImage, setOpenImage] = useState(null);
  const [openSourceDialog, setOpenSourceDialog] = useState(false);

  const cameraInputRef = React.useRef(null);
  const galleryInputRef = React.useRef(null);

  useEffect(() => {
    fetchAvailableRooms();
  }, []);

  useEffect(() => {
    if (location.state && location.state.editItem) {
      const item = location.state.editItem;
      setEditId(item.id);
      const rmStr = item.room_number ? String(item.room_number) : "";
      const phoneStr = item.phone_number ? String(item.phone_number) : "";
      setFormData({
        phone_number: phoneStr,
        room_number: rmStr,
        guest_name: item.guest_name || "",
        company_name: item.company_name || "",
        booking_id: item.booking_id || "",
        status: item.status || "waiting",
        created_at: item.created_at ? dayjs(item.created_at).format("YYYY-MM-DDTHH:mm:ss") : "",
      });
      setImages([]);
      setExistingImages(item.images || []);

      if (rmStr) {
        setAvailableRooms((prev) => {
          const exists = prev.some((r) => String(r.room_number) === rmStr);
          if (!exists) {
            return [{ room_number: rmStr, id: `auto-${rmStr}` }, ...prev];
          }
          return prev;
        });
      }

      if (phoneStr.length === 10) {
        handlePhoneAutoLookup(phoneStr, true);
      }
    }
  }, [location.state]);

  const fetchAvailableRooms = async () => {
    setFetchingRooms(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await api.get("api/room-masters/available-rooms", { date: today });
      if (response && response.data) {
        const rooms = Array.isArray(response.data) ? response.data : [];
        setAvailableRooms((prev) => {
          const currentEditRoom = location.state?.editItem?.room_number || formData.room_number;
          if (currentEditRoom) {
            const roomStr = String(currentEditRoom);
            const exists = rooms.some((r) => String(r.room_number) === roomStr);
            if (!exists) {
              return [{ room_number: roomStr, id: `auto-${roomStr}` }, ...rooms];
            }
          }
          return rooms;
        });
      }
    } catch (error) {
      console.error("Error fetching available rooms:", error);
    } finally {
      setFetchingRooms(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePhoneAutoLookup = async (phone, isEdit = false) => {
    setAutoLookupLoading(true);
    try {
      const res = await api.get(`api/guest-images?phone_number=${phone}`);
      const records = res?.data?.data || res?.data || [];
      const list = Array.isArray(records) ? records : [];
      setPastRecords(list);

      if (list.length > 0) {
        setPastRecords(list);
        if (isEdit) {
          const latestRec = list[0];
          setFormData((prev) => ({
            ...prev,
            guest_name: prev.guest_name || latestRec.guest_name || "",
            company_name: prev.company_name || latestRec.company_name || "",
            booking_id: prev.booking_id || latestRec.booking_id || "",
          }));
        }

        if (!isEdit) {
          setExistingImages([]);
        }
        toast.info(
          `✅ Found ${list.length} previous submission(s). Click or drag images down to add!`,
          { autoClose: 3500 }
        );
      } else {
        if (!isEdit) {
          setExistingImages([]);
        }
        toast.info("No previous record found for this number.", { autoClose: 2000 });
      }
    } catch (e) {
      // ignore
    } finally {
      setAutoLookupLoading(false);
    }
  };

  const addExistingImage = (img) => {
    if (!existingImages.includes(img)) {
      setExistingImages(prev => [...prev, img]);
      toast.success("Image added to submission!", { autoClose: 1500 });
    } else {
      toast.info("Image already added.", { autoClose: 1200 });
    }
  };

  const addAllExistingImages = () => {
    const all = [...existingImages];
    pastRecords.forEach(rec => {
      if (rec.images && Array.isArray(rec.images)) {
        rec.images.forEach(img => {
          if (img && !all.includes(img)) all.push(img);
        });
      }
    });
    setExistingImages(all);
    toast.success("Added past images to submission!", { autoClose: 1500 });
  };

  const handleDragStart = (e, img) => {
    e.dataTransfer.setData("text/plain", img);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const img = e.dataTransfer.getData("text/plain");
    if (img) {
      addExistingImage(img);
    }
  };

  const handleFileChange = (e) => {
    const newFiles = Array.from(e.target.files);
    setImages(prev => [...prev, ...newFiles]);
  };

  const removeSelectedImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (index) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setEditId(null);
    setFormData({
      phone_number: "",
      room_number: "",
      guest_name: "",
      company_name: "",
      booking_id: "",
      status: "waiting",
      created_at: "",
    });
    setImages([]);
    setExistingImages([]);
    setPastRecords([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const data = new FormData();
      data.append("phone_number", formData.phone_number);
      data.append("room_number", formData.room_number);
      if (formData.guest_name) data.append("guest_name", formData.guest_name);
      if (formData.company_name) data.append("company_name", formData.company_name);
      if (formData.booking_id) data.append("booking_id", formData.booking_id);
      data.append("status", formData.status);
      if (editId && formData.created_at) {
        const formattedDate = dayjs(formData.created_at).isValid()
          ? dayjs(formData.created_at).format("YYYY-MM-DD HH:mm:ss")
          : formData.created_at;
        data.append("created_at", formattedDate);
      }

      if (images.length > 0) {
        images.forEach((image) => {
          data.append("images[]", image);
        });
      }

      if (existingImages.length > 0) {
        data.append("existing_images", JSON.stringify(existingImages));

        if (!editId) {
          for (let i = 0; i < existingImages.length; i++) {
            const imgPath = existingImages[i];
            try {
              const fullUrl = getImageUrl(imgPath);
              const res = await fetch(fullUrl);
              const blob = await res.blob();
              const filename = imgPath.split('/').pop() || `existing_image_${i}.jpg`;
              const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
              data.append("images[]", file);
            } catch (err) {
              console.warn("Error converting existing image to file blob:", imgPath, err);
            }
          }
        }
      }

      data.isMultipart = true;

      let response;
      if (editId) {
        data.append("_method", "PUT");
        response = await api.post(`api/guest-images/${editId}`, data);
      } else {
        response = await api.post("api/guest-images", data);
      }

      if (response) {
        toast.success(editId ? "Guest images updated successfully!" : "Guest images saved successfully!");
        resetForm();
        navigate("/saved-submissions");
      }
    } catch (error) {
      console.error("Error saving guest images:", error);
      toast.error("Failed to save guest images.");
    } finally {
      setLoading(false);
    }
  };

  const isFormValid =
    formData.phone_number.length === 10 &&
    Boolean(formData.room_number) &&
    (images.length > 0 || existingImages.length > 0);

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ width: '100%', minHeight: 'calc(100vh - 70px)', bgcolor: '#0E1729', py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 2 }, color: '#ffffff' }}>
        
        {/* Main Card Container */}
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Paper
            elevation={0}
            sx={{
              bgcolor: '#0b1120',
              border: '1px solid #4D5E69',
              borderRadius: '0px',
              width: '100%',
              maxWidth: { xs: '100%', md: 540 },
              overflow: 'hidden'
            }}
          >
            {/* Teal Header Bar */}
            <Box sx={{ bgcolor: '#2C8D8D', py: 0.8, px: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #4D5E69' }}>
              <Typography sx={{ color: '#ffffff', fontSize: { xs: '13px', sm: '14px' }, fontWeight: '600', letterSpacing: 0.3 }}>
                {editId ? "Edit Guest Entry" : "Add Guest Details & ID Proofs"}
              </Typography>

              <Button
                variant="contained"
                size="small"
                startIcon={<FormatListBulletedIcon sx={{ fontSize: '0.85rem !important' }} />}
                onClick={() => navigate("/saved-submissions")}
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
                Saved Submissions
              </Button>
            </Box>

            <Box component="form" onSubmit={handleSubmit} sx={{ p: { xs: 1.5, sm: 2.5 } }}>
              {editId && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                  <Button
                    size="small"
                    variant="text"
                    color="error"
                    startIcon={<ArrowBackIcon sx={{ fontSize: '0.85rem !important' }} />}
                    onClick={() => { resetForm(); navigate("/saved-submissions"); }}
                    sx={{ textTransform: 'none', fontSize: '11px', py: 0, height: '24px' }}
                  >
                    Cancel Edit
                  </Button>
                </Box>
              )}

              {(() => {
                const isLocked = Boolean(editId) && formData.status?.toLowerCase() !== "waiting";
                return (
                  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, mb: 1.5, alignItems: 'flex-start' }}>
                    
                    {/* Phone Number Field */}
                    <Box sx={{ flex: 1, width: '100%' }}>
                      <Typography sx={labelStyle}>Phone Number *</Typography>
                      <TextField
                        fullWidth
                        size="small"
                        name="phone_number"
                        value={formData.phone_number}
                        disabled={isLocked}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          if (val.length <= 10) {
                            handleInputChange({ target: { name: 'phone_number', value: val } });
                            if (val.length === 10) {
                              handlePhoneAutoLookup(val, Boolean(editId));
                            } else if (val.length < 10) {
                              if (!editId) setExistingImages([]);
                              setPastRecords([]);
                            }
                          }
                        }}
                        onClick={() => {
                          if (formData.phone_number.length === 10 && pastRecords.length === 0) {
                            handlePhoneAutoLookup(formData.phone_number, Boolean(editId));
                          }
                        }}
                        placeholder="10 digit number"
                        inputProps={{ maxLength: 10, inputMode: 'numeric' }}
                        InputProps={{
                          endAdornment: autoLookupLoading ? (
                            <CircularProgress size={14} sx={{ color: '#00d7d7', mr: 0.5 }} />
                          ) : null,
                        }}
                        sx={darkField}
                      />
                      <Typography sx={{ color: formData.phone_number.length === 10 ? '#4caf50' : '#8faac8', fontSize: '10px', mt: 0.3 }}>
                        {autoLookupLoading
                          ? "Looking up guest..."
                          : formData.phone_number.length === 10
                            ? "✓ Phone number complete"
                            : `${formData.phone_number.length}/10 digits`}
                      </Typography>
                    </Box>

                    {/* Room Number Field - Static 140px Width */}
                    <Box sx={{ width: { xs: '100%', sm: '140px' }, flexShrink: 0 }}>
                      <Typography sx={labelStyle}>Room Number *</Typography>
                      <Autocomplete
                        fullWidth
                        size="small"
                        disabled={isLocked}
                        options={availableRooms}
                        getOptionLabel={(option) => (option && option.room_number ? String(option.room_number) : "")}
                        value={
                          availableRooms.find(r => String(r.room_number) === String(formData.room_number)) ||
                          (formData.room_number ? { room_number: String(formData.room_number) } : null)
                        }
                        onChange={(event, newValue) => {
                          setFormData(prev => ({ ...prev, room_number: newValue ? String(newValue.room_number) : "" }));
                        }}
                        loading={fetchingRooms}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            placeholder="Select"
                            sx={darkField}
                            InputProps={{
                              ...params.InputProps,
                              endAdornment: (
                                <React.Fragment>
                                  {fetchingRooms ? <CircularProgress color="inherit" size={14} /> : null}
                                  {params.InputProps.endAdornment}
                                </React.Fragment>
                              ),
                            }}
                          />
                        )}
                        PaperComponent={({ children }) => (
                          <Paper sx={{ bgcolor: '#223344', color: '#ffffff', borderRadius: 0, border: '1px solid #4D5E69' }}>
                            {children}
                          </Paper>
                        )}
                      />
                    </Box>

                  </Box>
                );
              })()}

              {Boolean(editId) && (
                <Box sx={{ mb: 1.5 }}>
                  <Typography sx={labelStyle}>Created At Date & Time</Typography>
                  <TextField
                    fullWidth
                    size="small"
                    type="datetime-local"
                    name="created_at"
                    value={formData.created_at || ""}
                    onChange={(e) => {
                      setFormData(prev => ({ ...prev, created_at: e.target.value }));
                    }}
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ step: 1 }}
                    sx={darkField}
                  />
                </Box>
              )}

              {/* Past Submissions Table */}
              {pastRecords.length > 0 && (
                <Box sx={{ mt: 1, mb: 1.5, border: '1px solid #4D5E69', borderRadius: 0, overflow: 'hidden', bgcolor: '#111927' }}>
                  <Box sx={{ bgcolor: '#1a2738', px: 1.2, py: 0.5, borderBottom: '1px solid #4D5E69', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '11px', color: '#00d7d7' }}>
                      📋 Previous Submissions ({pastRecords.length})
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={addAllExistingImages}
                      sx={{ fontSize: '10px', height: '22px', px: 0.8, color: '#00d7d7', borderColor: '#4D5E69', borderRadius: 0, fontWeight: 700 }}
                    >
                      + Add All
                    </Button>
                  </Box>
                  <TableContainer sx={{ maxH: 180, overflowY: 'auto' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#131B2E' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, py: 0.5, px: 1, color: '#8faac8', fontSize: '10px', whiteSpace: 'nowrap' }}>MOBILE NO</TableCell>
                          <TableCell sx={{ width: '80px', fontWeight: 700, py: 0.5, px: 1, color: '#8faac8', fontSize: '10px', whiteSpace: 'nowrap' }}>ROOM</TableCell>
                          <TableCell sx={{ fontWeight: 700, py: 0.5, px: 1, color: '#8faac8', fontSize: '10px', whiteSpace: 'nowrap' }}>IMAGES</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {pastRecords.map((rec, index) => (
                          <TableRow key={index} sx={{ bgcolor: index % 2 === 0 ? '#111927' : '#172233' }}>
                            <TableCell sx={{ fontWeight: 700, fontSize: '11px', color: '#ffffff', py: 0.5, px: 1, whiteSpace: 'nowrap' }}>
                              {rec.phone_number}
                            </TableCell>
                            <TableCell sx={{ width: '80px', fontWeight: 700, fontSize: '11px', color: '#ef5350', py: 0.5, px: 1, whiteSpace: 'nowrap' }}>
                              {rec.room_number || '-'}
                            </TableCell>
                            <TableCell sx={{ py: 0.5, px: 1 }}>
                              {rec.images && rec.images.length > 0 ? (
                                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                                  {rec.images.map((img, i) => {
                                    const isAdded = existingImages.includes(img);
                                    return (
                                      <Tooltip key={i} title={isAdded ? "Added ✓" : "Click to add"}>
                                        <Box
                                          draggable
                                          onDragStart={(e) => handleDragStart(e, img)}
                                          onClick={() => addExistingImage(img)}
                                          sx={{ position: 'relative', cursor: 'pointer' }}
                                        >
                                          <Box
                                            component="img"
                                            src={getImageUrl(img)}
                                            sx={{
                                              width: 32,
                                              height: 32,
                                              borderRadius: 0,
                                              objectFit: 'cover',
                                              border: isAdded ? '2px solid #4caf50' : '1px solid #4D5E69',
                                              opacity: isAdded ? 0.7 : 1,
                                            }}
                                          />
                                        </Box>
                                      </Tooltip>
                                    );
                                  })}
                                </Box>
                              ) : (
                                <Typography variant="caption" sx={{ color: '#8faac8', fontSize: '10px' }}>No images</Typography>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}

              {/* Upload Dropzone */}
              <Box
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                sx={{
                  mt: 1,
                  mb: 1.5,
                  p: 0.5,
                  borderRadius: 0,
                  bgcolor: isDragOver ? '#1f3347' : '#142233',
                  border: isDragOver ? '2px dashed #00d7d7' : '1.5px dashed #4D5E69',
                  transition: 'all 0.2s ease'
                }}
              >
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={() => setOpenSourceDialog(true)}
                  sx={{
                    py: 0.8,
                    height: '36px',
                    fontSize: '12px',
                    textTransform: 'none',
                    borderColor: 'transparent',
                    color: (images.length > 0 || existingImages.length > 0) ? '#00d7d7' : '#8faac8',
                    '&:hover': { borderColor: 'transparent', bgcolor: 'transparent' }
                  }}
                >
                  {isDragOver ? "📥 Drop Image Here to Add" : editId ? "+ Add More Guest Images" : "📷 Select Guest Images or Drag Saved Images Here"}
                </Button>

                <input
                  type="file"
                  hidden
                  ref={cameraInputRef}
                  onChange={(e) => { handleFileChange(e); setOpenSourceDialog(false); }}
                  accept="image/*"
                  capture="environment"
                />
                <input
                  type="file"
                  multiple
                  hidden
                  ref={galleryInputRef}
                  onChange={(e) => { handleFileChange(e); setOpenSourceDialog(false); }}
                  accept="image/*"
                />

                {(images.length > 0 || existingImages.length > 0) && (
                  <Box sx={{ mt: 0.5, display: 'flex', gap: 0.8, overflowX: 'auto', py: 0.5, px: 0.5 }}>
                    {existingImages.map((img, idx) => (
                      <Box key={`ex-${idx}`} sx={{ position: 'relative', minWidth: 46 }}>
                        <Box
                          component="img"
                          src={getImageUrl(img)}
                          sx={{
                            width: 46, height: 46, borderRadius: 0, objectFit: 'cover',
                            border: '1px solid #4D5E69', cursor: 'pointer',
                          }}
                          onClick={() => setOpenImage(getImageUrl(img))}
                        />
                        <IconButton
                          size="small"
                          onClick={(e) => { e.stopPropagation(); removeExistingImage(idx); }}
                          sx={{ position: 'absolute', top: -5, right: -5, bgcolor: '#ef5350', color: 'white', width: 15, height: 15, p: 0 }}
                        >
                          <CloseIcon sx={{ fontSize: 10 }} />
                        </IconButton>
                      </Box>
                    ))}

                    {images.map((file, idx) => (
                      <Box key={`new-${idx}`} sx={{ position: 'relative', minWidth: 46 }}>
                        <Box
                          component="img"
                          src={URL.createObjectURL(file)}
                          sx={{
                            width: 46, height: 46, borderRadius: 0, objectFit: 'cover',
                            border: '1.5px solid #00d7d7', cursor: 'pointer',
                          }}
                          onClick={() => setOpenImage(URL.createObjectURL(file))}
                        />
                        <IconButton
                          size="small"
                          onClick={(e) => { e.stopPropagation(); removeSelectedImage(idx); }}
                          sx={{ position: 'absolute', top: -5, right: -5, bgcolor: '#ef5350', color: 'white', width: 15, height: 15, p: 0 }}
                        >
                          <CloseIcon sx={{ fontSize: 10 }} />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>

              {/* Status Message */}
              {!loading && (
                <Box sx={{ mt: 0.5, mb: 1, textAlign: 'center' }}>
                  {formData.phone_number.length < 10 ? (
                    <Typography sx={{ color: '#ef5350', fontSize: '11px', fontWeight: 600 }}>
                      ⚠️ Enter 10-digit phone number
                    </Typography>
                  ) : !formData.room_number ? (
                    <Typography sx={{ color: '#ef5350', fontSize: '11px', fontWeight: 600 }}>
                      ⚠️ Select a room number
                    </Typography>
                  ) : (images.length === 0 && existingImages.length === 0) ? (
                    <Typography sx={{ color: '#ff9800', fontSize: '11px', fontWeight: 600 }}>
                      ⚠️ Upload at least 1 guest image to enable Save
                    </Typography>
                  ) : (
                    <Typography sx={{ color: '#4caf50', fontSize: '11px', fontWeight: 700 }}>
                      ✓ All details complete! Click below to submit.
                    </Typography>
                  )}
                </Box>
              )}

              {/* Action Buttons - Sleek Fixed Height (32px) */}
              <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'center', gap: 2 }}>
                <Button
                  onClick={() => navigate("/room-master")}
                  sx={{
                    bgcolor: '#ef5350', color: '#fff', border: '1px solid #ef5350', px: 3, height: '32px',
                    fontWeight: 'bold', fontSize: '13px', borderRadius: '0px', textTransform: 'none',
                    minWidth: '100px', '&:hover': { bgcolor: '#b71c1c' }
                  }}
                >
                  Close
                </Button>
                <Button
                  type="submit"
                  disabled={!isFormValid || loading}
                  sx={{
                    bgcolor: editId ? '#4caf50' : '#00d7d7',
                    color: editId ? '#ffffff' : '#0e1729',
                    border: editId ? '1px solid #4caf50' : '1px solid #00d7d7',
                    px: 3, height: '32px', fontWeight: 'bold', fontSize: '13px', borderRadius: '0px', textTransform: 'none',
                    minWidth: '130px',
                    opacity: (isFormValid && !loading) ? 1 : 0.45,
                    '&:hover': { bgcolor: editId ? '#388e3c' : '#00b3b3' },
                    '&.Mui-disabled': { bgcolor: '#4D5E69', color: '#8faac8' }
                  }}
                >
                  {loading ? <CircularProgress size={16} color="inherit" /> : (editId ? "Update Submission" : "Save Submission")}
                </Button>
              </Box>

            </Box>
          </Paper>
        </Box>

        {/* Image Modal */}
        <Dialog open={Boolean(openImage)} onClose={() => setOpenImage(null)} maxWidth="md" fullWidth PaperProps={{ sx: { bgcolor: '#0b1120', border: '1px solid #4D5E69', borderRadius: 0 } }}>
          <IconButton onClick={() => setOpenImage(null)} sx={{ position: 'absolute', right: 4, top: 4, color: 'white' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <DialogContent sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
            {openImage && <Box component="img" src={openImage} sx={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }} />}
          </DialogContent>
        </Dialog>

        {/* Upload Dialog */}
        <Dialog
          open={openSourceDialog}
          onClose={() => setOpenSourceDialog(false)}
          PaperProps={{ sx: { bgcolor: '#0b1120', border: '1px solid #4D5E69', borderRadius: 0, width: '90%', maxWidth: 300, p: 1 } }}
        >
          <DialogContent sx={{ p: 2, color: '#ffffff' }}>
            <Typography variant="subtitle1" align="center" gutterBottom sx={{ fontWeight: 700, mb: 2, color: '#00d7d7' }}>
              Upload Image Source
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Box
                  onClick={() => cameraInputRef.current?.click()}
                  sx={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, p: 1.5,
                    bgcolor: '#1a2236', border: '1px solid #4D5E69', cursor: 'pointer',
                    '&:hover': { bgcolor: '#223344', borderColor: '#00d7d7' }
                  }}
                >
                  <Box sx={{ fontSize: '1.8rem' }}>📷</Box>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#00d7d7' }}>CAMERA</Typography>
                </Box>
              </Grid>
              <Grid item xs={6}>
                <Box
                  onClick={() => galleryInputRef.current?.click()}
                  sx={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, p: 1.5,
                    bgcolor: '#1a2236', border: '1px solid #4D5E69', cursor: 'pointer',
                    '&:hover': { bgcolor: '#223344', borderColor: '#00d7d7' }
                  }}
                >
                  <Box sx={{ fontSize: '1.8rem' }}>📁</Box>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#00d7d7' }}>GALLERY</Typography>
                </Box>
              </Grid>
            </Grid>
            <Button
              fullWidth
              size="small"
              onClick={() => setOpenSourceDialog(false)}
              sx={{ mt: 2, color: '#8faac8', fontSize: '11px', height: '28px' }}
            >
              Cancel
            </Button>
          </DialogContent>
        </Dialog>
      </Box>
    </ThemeProvider>
  );
}
