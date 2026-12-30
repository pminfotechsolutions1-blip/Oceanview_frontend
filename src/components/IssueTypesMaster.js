import { useState, useEffect } from "react";
import { 
  Box, Typography, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Paper, 
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  IconButton, CircularProgress, Select, MenuItem, FormControl, InputLabel
} from "@mui/material";
import { Edit, Delete, Add } from "@mui/icons-material";
import API from "../API/API";
import { toast } from "react-toastify";
import { appConfirm } from "./common/ConfirmDialog";

const api = new API();

const darkField = {
    bgcolor: "#1a2035", borderRadius: '4px', border: '1px solid #3a4a6b',
    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '& .MuiOutlinedInput-root': { color: '#e0e6f0', height: '36px', fontSize: '13px', bgcolor: '#1a2035' },
    '& .MuiInputBase-input': { padding: '8px 12px' },
};

export default function IssueTypesMaster() {
  const [data, setData] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("active");
  const [departmentId, setDepartmentId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchData();
    fetchDepartments();
    fetchCategories();
  }, []);

  const fetchDepartments = async () => {
    try {
      const res = await api.get("api/departments");
      if (res && res.data) setDepartments(res.data.data || res.data || []);
    } catch (error) { console.error(error); }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get("api/categories");
      if (res && res.data) setCategories(res.data.data || res.data || []);
    } catch (error) { console.error(error); }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get("api/issue-types");
      if (res && res.data) {
        setData(res.data.data || res.data || []);
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to fetch sub categories");
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = (item = null) => {
    if (item) {
      setEditId(item.id);
      setName(item.name || "");
      setStatus(item.status || "active");
      setDepartmentId(item.department_id || "");
      setCategoryId(item.category_id || "");
    } else {
      setEditId(null);
      setName("");
      setStatus("active");
      setDepartmentId("");
      setCategoryId("");
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setName("");
    setStatus("active");
    setDepartmentId("");
    setCategoryId("");
    setEditId(null);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Sub Category Name is required");
      return;
    }
    if (!departmentId) {
      toast.error("Department is required");
      return;
    }
    if (!categoryId) {
      toast.error("Category is required");
      return;
    }

    setLoading(true);
    const payload = {
        name: name.toUpperCase(),
        status: status,
        department_id: departmentId,
        category_id: categoryId
    };

    try {
      if (editId) {
        await api.put(`api/issue-types/${editId}`, payload);
        toast.success("Sub Category updated successfully");
      } else {
        await api.post("api/issue-types", payload);
        toast.success("Sub Category added successfully");
      }
      handleClose();
      fetchData();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (await appConfirm("Are you sure you want to delete this sub category?")) {
      setLoading(true);
      try {
        await api.delete(`api/issue-types/${id}`);
        toast.success("Sub Category deleted successfully");
        fetchData();
      } catch (error) {
        console.error(error);
        toast.error("Failed to delete sub category");
        setLoading(false);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 3, alignItems: 'center' }}>
        <Typography variant="h6" fontWeight="bold">Sub Categories Management</Typography>
        <Button variant="contained" onClick={() => handleOpen()} color="primary" startIcon={<Add />}>
            Add Sub Category
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ bgcolor: '#1a2035', color: '#fff', borderRadius: '12px', border: '1px solid #253050' }}>
        <Table>
          <TableHead sx={{ bgcolor: "#0d1321" }}>
            <TableRow>
              <TableCell sx={{ color: '#8899bb', fontWeight: 'bold' }}>ID</TableCell>
              <TableCell sx={{ color: '#8899bb', fontWeight: 'bold' }}>Department</TableCell>
              <TableCell sx={{ color: '#8899bb', fontWeight: 'bold' }}>Category</TableCell>
              <TableCell sx={{ color: '#8899bb', fontWeight: 'bold' }}>Sub Category Name</TableCell>
              <TableCell align="right" sx={{ color: '#8899bb', fontWeight: 'bold' }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && data.length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 5 }}><CircularProgress size={24} /></TableCell></TableRow>
            ) : data.length > 0 ? (
                data.map((row) => (
                <TableRow key={row.id} sx={{ '& td': { color: '#e0e6f0', borderBottom: '1px solid #253050' } }}>
                  <TableCell>{row.id}</TableCell>
                  <TableCell>{row.department?.department_name || departments.find(d => d.id === row.department_id)?.department_name || "-"}</TableCell>
                  <TableCell>{row.category?.category_name || categories.find(c => c.id === row.category_id)?.category_name || "-"}</TableCell>
                  <TableCell sx={{ fontWeight: '500' }}>{row.name}</TableCell>
                  <TableCell align="right">
                    <IconButton onClick={() => handleOpen(row)} color="primary" sx={{ mr: 1 }} size="small"><Edit fontSize="small" /></IconButton>
                    <IconButton onClick={() => handleDelete(row.id)} color="error" size="small"><Delete fontSize="small" /></IconButton>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 5, color: '#8899bb' }}>No Sub Categories Found</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs" PaperProps={{ sx: { bgcolor: '#0e1729', color: '#fff' } }}>
        <DialogTitle sx={{ borderBottom: '1px solid #253050' }}>{editId ? "Edit Sub Category" : "Add Sub Category"}</DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <FormControl fullWidth size="small" sx={{ 
              mb: 2,
              '& .MuiOutlinedInput-notchedOutline': { borderColor: '#3a4a6b' },
              '& .MuiInputLabel-root': { color: '#8899bb' },
              '& .MuiSelect-select': { color: '#fff', bgcolor: '#1a2035' }
          }}>
            <InputLabel>Department</InputLabel>
            <Select 
                value={departmentId} 
                label="Department" 
                onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setCategoryId("");
                }}
            >
                {departments.map((dept) => (
                    <MenuItem key={dept.id} value={dept.id}>{dept.department_name}</MenuItem>
                ))}
            </Select>
          </FormControl>

          <FormControl fullWidth size="small" sx={{ 
              mb: 2,
              '& .MuiOutlinedInput-notchedOutline': { borderColor: '#3a4a6b' },
              '& .MuiInputLabel-root': { color: '#8899bb' },
              '& .MuiSelect-select': { color: '#fff', bgcolor: '#1a2035' }
          }}>
            <InputLabel>Category</InputLabel>
            <Select 
                value={categoryId} 
                label="Category" 
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!departmentId}
            >
                {categories
                    .filter(cat => cat.department_id === departmentId)
                    .map((cat) => (
                    <MenuItem key={cat.id} value={cat.id}>{cat.category_name}</MenuItem>
                ))}
            </Select>
          </FormControl>
          <TextField
            margin="dense" label="Sub Category Name (e.g. AC GAS FILLING)" fullWidth variant="outlined" size="small"
            value={name} onChange={(e) => setName(e.target.value.toUpperCase())}
            sx={{ mb: 2, '& .MuiOutlinedInput-root': { color: '#fff', '& fieldset': { borderColor: '#3a4a6b' } } }}
            InputLabelProps={{ sx: { color: '#8899bb' } }}
          />

        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid #253050' }}>
          <Button onClick={handleClose} sx={{ color: '#8899bb' }}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary" disabled={loading}>
            {loading ? "Processing..." : (editId ? "Update" : "Save")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
