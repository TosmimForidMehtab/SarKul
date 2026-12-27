import React, { useState, useEffect, useCallback } from 'react';
import { 
  Box, Card, CardContent, Typography, TextField, 
  Grid, Autocomplete, CircularProgress, Stack, Divider, Chip,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert
} from '@mui/material';
import { useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageHeader from '../shared/PageHeader';
import StatusBadge from '../shared/StatusBadge';
import EmptyState from '../shared/EmptyState';
import api from '../../services/api';
import { formatDateTime } from '../../utils/formatDate';

const formatActionText = (val) => {
  if (!val) return 'N/A';
  const mapping = {
    serviceAndClose: 'Service and Close',
    cancelAndClose: 'Cancel and Close',
    customerDependence: 'Customer Dependence',
    oemPending: 'OEM Pending',
    replace: 'Part Replace',
    required: 'Part Required',
    pending: 'Part Pending',
    chargeable: 'Chargeable'
  };
  return mapping[val] || val;
};

const CallDetails = () => {
  const location = useLocation();
  const [callOptions, setCallOptions] = useState([]);
  const [selectedCall, setSelectedCall] = useState(null);
  const [callDetails, setCallDetails] = useState(null);
  const [callsLoading, setCallsLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState(null);

  const [engineers, setEngineers] = useState([]);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedEngineer, setSelectedEngineer] = useState(null);
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const fetchCallDetails = useCallback(async (callId) => {
    if (!callId) return;
    setDetailsLoading(true);
    setDetailsError(null);
    try {
      const res = await api.get(`/call/${encodeURIComponent(callId)}`);
      const details = res.data?.data || res.data;
      setCallDetails(details);
      if (details?.callId) {
        setSelectedCall({ callId: details.callId, customerName: details.customerName });
      }
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to fetch call details';
      setDetailsError(msg);
      setCallDetails(null);
      toast.error(msg);
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const urlCallId = queryParams.get('id') || queryParams.get('callId');
    if (urlCallId) {
      fetchCallDetails(urlCallId);
    }
  }, [location.search, fetchCallDetails]);

  useEffect(() => {
    const fetchEngineers = async () => {
      try {
        const res = await api.get('/engineer?status=active&limit=1000');
        let engData = res.data.data || res.data;
        if (engData && !Array.isArray(engData) && Array.isArray(engData.data)) engData = engData.data;
        setEngineers(Array.isArray(engData) ? engData : []);
      } catch (err) {
        console.error('Failed to load engineers');
      }
    };
    fetchEngineers();
  }, []);

  const fetchCalls = async (query) => {
    if (!query) return;
    setCallsLoading(true);
    try {
      const res = await api.get(`/call/lookup?q=${query}`);
      let calls = res.data.data || res.data;
      if (calls && !Array.isArray(calls) && Array.isArray(calls.data)) calls = calls.data;
      if (!Array.isArray(calls)) calls = [];
      setCallOptions(calls);
    } catch (err) {
      console.error(err);
    } finally {
      setCallsLoading(false);
    }
  };

  const handleCallSelect = (newValue) => {
    setSelectedCall(newValue);
    setDetailsError(null);
    if (newValue) {
      fetchCallDetails(newValue.callId);
    } else {
      setCallDetails(null);
    }
  };

  const handleAssign = async () => {
    if (!selectedEngineer) {
      toast.error('Please select an engineer');
      return;
    }
    setAssignSubmitting(true);
    try {
      await api.post('/call/assign', {
        callId: callDetails.callId,
        engineerName: selectedEngineer.employeeName,
        engineerCode: selectedEngineer.employeeCode
      });
      toast.success('Call assigned successfully');
      setAssignModalOpen(false);
      fetchCallDetails(callDetails.callId);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to assign call');
    } finally {
      setAssignSubmitting(false);
    }
  };

  return (
    <Box>
      <PageHeader title="Call Details" />
      
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Autocomplete
            options={callOptions}
            getOptionLabel={(option) => `${option.callId} - ${option.customerName}`}
            onInputChange={(e, value) => fetchCalls(value)}
            onChange={(e, newValue) => handleCallSelect(newValue)}
            value={selectedCall}
            loading={callsLoading}
            renderInput={(params) => (
              <TextField 
                {...params} 
                label="Search Call Number" 
                size="small"
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <React.Fragment>
                      {callsLoading ? <CircularProgress color="inherit" size={20} /> : null}
                      {params.InputProps.endAdornment}
                    </React.Fragment>
                  ),
                }}
              />
            )}
          />
        </CardContent>
      </Card>

      {detailsLoading && <Box display="flex" justifyContent="center" mt={5}><CircularProgress /></Box>}

      {!detailsLoading && detailsError && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            selectedCall?.callId && (
              <Button color="inherit" size="small" onClick={() => fetchCallDetails(selectedCall.callId)}>
                Retry
              </Button>
            )
          }
        >
          {detailsError}
        </Alert>
      )}

      {!detailsLoading && !detailsError && !callDetails && (
        <EmptyState
          title="No Call Selected"
          description="Search for a call number above to inspect its full details and timeline."
        />
      )}

      {!detailsLoading && callDetails && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={8}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography variant="h5" color="primary">
                    Call #{callDetails.callId}
                  </Typography>
                  <StatusBadge status={callDetails.status} />
                </Stack>
                <Divider sx={{ mb: 2 }} />
                
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Customer Name</Typography>
                    <Typography variant="body1">{callDetails.customerName}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Contact Number</Typography>
                    <Typography variant="body1">{callDetails.contactNumber}</Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="text.secondary">Address</Typography>
                    <Typography variant="body1">{callDetails.customerAddress || 'N/A'}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Category</Typography>
                    <Chip label={callDetails.category} size="small" />
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Group</Typography>
                    <Typography variant="body1" color="primary" fontWeight="bold">
                      {callDetails.itemName || callDetails.group || callDetails.groupName || 'N/A'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Model / Serial</Typography>
                    <Typography variant="body2">
                      {[callDetails.itemModelNumber, callDetails.serialNumber].filter(Boolean).join(' / ') || 'N/A'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Action</Typography>
                    <Typography variant="body1" fontWeight="bold" color="primary">
                      {formatActionText(callDetails.action || callDetails.itemStatus)}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="subtitle2" color="text.secondary">Priority</Typography>
                    <Chip label={callDetails.priority || 'Medium'} size="small" color={callDetails.priority === 'high' ? 'error' : 'default'} />
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="text.secondary">Problem Description (Call Log)</Typography>
                    <Typography variant="body2">{callDetails.problemDescription || 'N/A'}</Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="text.secondary">Remarks</Typography>
                    <Typography variant="body2">{callDetails.engineerRemark || callDetails.customerRemark || 'No remarks provided.'}</Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h6" color="primary" gutterBottom>Assigned Engineer</Typography>
                <Divider sx={{ mb: 2 }} />
                {callDetails.engineersAssigned && callDetails.engineersAssigned.length > 0 ? (
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">Name</Typography>
                    <Typography variant="body1" gutterBottom>{callDetails.engineersAssigned[0].employeeName}</Typography>
                    
                    <Typography variant="subtitle2" color="text.secondary">Code</Typography>
                    <Typography variant="body1">{callDetails.engineersAssigned[0].employeeCode}</Typography>
                  </Box>
                ) : (
                  <Box>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      No engineer has been assigned to this call yet.
                    </Typography>
                    {callDetails.status === 'pending' && (
                      <Button variant="outlined" size="small" fullWidth onClick={() => setAssignModalOpen(true)}>
                        Assign Engineer
                      </Button>
                    )}
                  </Box>
                )}
                
                <Box mt={4}>
                  <Typography variant="h6" color="primary" gutterBottom>Timeline</Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Stack spacing={2}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Call Log Date</Typography>
                      <Typography variant="body2">{formatDateTime(callDetails.createdAt)}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Close Date</Typography>
                      <Typography variant="body2">
                        {callDetails.closedAt 
                          ? formatDateTime(callDetails.closedAt) 
                          : (callDetails.status === 'completed' ? formatDateTime(callDetails.updatedAt) : 'Pending')}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Last Updated</Typography>
                      <Typography variant="body2">{formatDateTime(callDetails.updatedAt)}</Typography>
                    </Box>
                  </Stack>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Assign Engineer Modal */}
      <Dialog open={assignModalOpen} onClose={() => setAssignModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Engineer - {callDetails?.callId}</DialogTitle>
        <DialogContent dividers>
          <Autocomplete
            options={engineers}
            getOptionLabel={(option) => `${option.employeeName} (${option.employeeCode})`}
            onChange={(e, val) => setSelectedEngineer(val)}
            value={selectedEngineer}
            renderInput={(params) => <TextField {...params} label="Select Engineer" margin="normal" />}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignModalOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAssign} disabled={assignSubmitting}>
            {assignSubmitting ? 'Assigning...' : 'Assign'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CallDetails;
