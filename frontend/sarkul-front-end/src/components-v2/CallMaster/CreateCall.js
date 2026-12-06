import React, { useState, useEffect } from 'react';
import {
  Box, Card, CardContent, Typography, TextField,
  Grid, Button, MenuItem, Stack, Divider, Autocomplete, IconButton
} from '@mui/material';
import { Add as AddIcon, Close as CloseIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import PageHeader from '../shared/PageHeader';
import api from '../../services/api';

const CreateCall = () => {
  const [formData, setFormData] = useState({
    serialNumber: '',
    customerName: '',
    customerCode: '',
    userName: '',
    contactNumber: '',
    customerEmail: '',
    customerAddress: '',
    category: '',
    itemName: '',
    itemModelNumber: '',
    problemDescription: '',
    priority: 'medium'
  });
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]);
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [addingGroupLoading, setAddingGroupLoading] = useState(false);

  const fetchGroups = async () => {
    try {
      const res = await api.get('/group');
      let temp = [];
      let groupList = res?.data?.data?.data || (Array.isArray(res?.data?.data) ? (res.data.data[0]?.data || res.data.data) : []);
      (Array.isArray(groupList) ? groupList : []).forEach((item) => {
        if (item?.groupName && !item.groupName.includes('test') && !item.groupName.includes('Test')) {
          temp.push(item.groupName);
        }
      });
      setGroups(temp);
    } catch (err) {
      console.error("Failed to load groups");
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleAddGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error('Please enter a group name');
      return;
    }
    setAddingGroupLoading(true);
    try {
      await api.post('/group', { groupName: newGroupName.trim() });
      toast.success('Group added successfully');
      await fetchGroups();
      setFormData((prev) => ({ ...prev, itemName: newGroupName.trim() }));
      setNewGroupName('');
      setIsAddingGroup(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add group');
    } finally {
      setAddingGroupLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/call', formData);
      toast.success('Call logged successfully! Call No: ' + res.data.data);
      setFormData({
        serialNumber: '', customerName: '', customerCode: '', userName: '',
        contactNumber: '', customerEmail: '', customerAddress: '', category: '',
        itemName: '', itemModelNumber: '', problemDescription: '', priority: 'medium'
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to log call');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <PageHeader title="Call Log" />

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <Typography variant="h6" color="primary" gutterBottom>
              Customer Details
            </Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Serial Number" name="serialNumber" value={formData.serialNumber} onChange={handleChange} size="small" />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="User Name" name="userName" value={formData.userName} onChange={handleChange} required size="small" />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Customer Name" name="customerName" value={formData.customerName} onChange={handleChange} required size="small" />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth label="Customer Code" name="customerCode" value={formData.customerCode} onChange={handleChange} required size="small" />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Contact Number" type="number" name="contactNumber" value={formData.contactNumber} onChange={handleChange} required size="small" />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Email ID" type="email" name="customerEmail" value={formData.customerEmail} onChange={handleChange} helperText="Closure confirmation email will be sent here" size="small" />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Address" name="customerAddress" value={formData.customerAddress} onChange={handleChange} required size="small" />
              </Grid>
            </Grid>

            <Divider sx={{ mb: 3 }} />

            <Typography variant="h6" color="primary" gutterBottom>
              Call Details
            </Typography>
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={4}>
                <TextField select fullWidth label="Category" name="category" value={formData.category} onChange={handleChange} required size="small">
                  <MenuItem value="">-- Select --</MenuItem>
                  <MenuItem value="desktop">Desktop</MenuItem>
                  <MenuItem value="laptop">Laptop</MenuItem>
                  <MenuItem value="printer">Printer</MenuItem>
                  <MenuItem value="plotter">Plotter</MenuItem>
                  <MenuItem value="scanner">Scanner</MenuItem>
                  <MenuItem value="server">Server</MenuItem>
                  <MenuItem value="UPS">UPS</MenuItem>
                  <MenuItem value="cctv">CCTV</MenuItem>
                  <MenuItem value="activity">Activity</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                {!isAddingGroup ? (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Autocomplete
                      fullWidth
                      options={groups}
                      value={formData.itemName}
                      onChange={(e, newValue) => setFormData({ ...formData, itemName: newValue || '' })}
                      renderInput={(params) => <TextField {...params} label="Group" required size="small" />}
                    />
                    <IconButton
                      color="primary"
                      title="Add new group"
                      onClick={() => setIsAddingGroup(true)}
                      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 0.8 }}
                    >
                      <AddIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ) : (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <TextField
                      fullWidth
                      label="New Group Name"
                      size="small"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      placeholder="Enter group name"
                      autoFocus
                    />
                    <Button
                      variant="contained"
                      size="small"
                      onClick={handleAddGroup}
                      disabled={addingGroupLoading || !newGroupName.trim()}
                      sx={{ minWidth: '70px', height: '40px' }}
                    >
                      {addingGroupLoading ? 'Adding...' : 'Add'}
                    </Button>
                    <IconButton
                      size="small"
                      title="Cancel"
                      onClick={() => {
                        setIsAddingGroup(false);
                        setNewGroupName('');
                      }}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                )}
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth label="Model Number" name="itemModelNumber" value={formData.itemModelNumber} onChange={handleChange} required size="small" />
              </Grid>
              <Grid item xs={12} md={12}>
                <TextField fullWidth label="Problem Description" name="problemDescription" value={formData.problemDescription} onChange={handleChange} multiline rows={3} required size="small" />
              </Grid>
            </Grid>

            <Stack direction="row" justifyContent="flex-end" spacing={2}>
              <Button variant="outlined" color="secondary" type="button" onClick={() => setFormData({
                serialNumber: '', customerName: '', customerCode: '', userName: '',
                contactNumber: '', customerEmail: '', customerAddress: '', category: '',
                itemName: '', itemModelNumber: '', problemDescription: '', priority: 'medium'
              })}>
                Reset
              </Button>
              <Button variant="contained" color="primary" type="submit" disabled={loading}>
                {loading ? 'Submitting...' : 'Submit'}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default CreateCall;
