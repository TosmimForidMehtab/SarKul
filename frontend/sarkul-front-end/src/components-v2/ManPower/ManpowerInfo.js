import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Autocomplete,
  TextField,
  Avatar,
  Divider,
  Chip,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  Alert,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import PersonIcon from '@mui/icons-material/Person';
import CakeIcon from '@mui/icons-material/Cake';
import HomeIcon from '@mui/icons-material/Home';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import DescriptionIcon from '@mui/icons-material/Description';
import BadgeIcon from '@mui/icons-material/Badge';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import WorkIcon from '@mui/icons-material/Work';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

import PageHeader from '../shared/PageHeader';
import StatusBadge from '../shared/StatusBadge';
import EmptyState from '../shared/EmptyState';
import { CardSkeleton } from '../shared/LoadingSkeleton';
import api from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { toast } from 'react-toastify';
import { formatDate } from '../../utils/formatDate';

const toDateInputValue = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'active':
      return 'success';
    case 'inactive':
      return 'error';
    case 'resigned':
      return 'warning';
    default:
      return 'default';
  }
};

const ManpowerInfo = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const updateSectionRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [options, setOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeDetails, setEmployeeDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState(null);

  // Update flow state
  const [isEditing, setIsEditing] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [confirmResignOpen, setConfirmResignOpen] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [skillInput, setSkillInput] = useState('');
  const [editForm, setEditForm] = useState({
    status: 'active',
    resignedAt: '',
    incrementDueDate: '',
    increementAmount: '',
    revisedSalary: '',
    revisedDesignation: '',
    remarks: '',
    employeeName: '',
    employeeContact: '',
    employeeEmail: '',
    employeeAddress: '',
    qualification: '',
    experience: '',
    reference: '',
    skills: []
  });

  const populateEditForm = useCallback((emp) => {
    if (!emp) return;
    setEditForm({
      status: (emp.status || 'active').toLowerCase(),
      resignedAt: toDateInputValue(emp.resignedAt),
      incrementDueDate: toDateInputValue(emp.incrementDueDate),
      increementAmount: emp.increementAmount || '',
      revisedSalary: emp.salary != null ? String(emp.salary) : '',
      revisedDesignation: emp.employeeDesignation || '',
      remarks: emp.remarks || '',
      employeeName: emp.employeeName || '',
      employeeContact: emp.employeeContact || '',
      employeeEmail: emp.employeeEmail || '',
      employeeAddress: emp.employeeAddress || '',
      qualification: emp.qualification || '',
      experience: emp.experience || '',
      reference: emp.reference || '',
      skills: Array.isArray(emp.skills) ? emp.skills : []
    });
    setFormErrors({});
    setSkillInput('');
  }, []);

  // Fetch options for Autocomplete
  useEffect(() => {
    let active = true;
    const fetchOptions = async () => {
      setLoadingOptions(true);
      try {
        const res = await api.get('/engineer', {
          params: { limit: 100, search: debouncedSearch || undefined }
        });
        if (!active) return;
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : (res.data?.data?.data || []);
        setOptions(list);
      } catch (err) {
        console.error('Failed to fetch employee lookup data', err);
      } finally {
        if (active) setLoadingOptions(false);
      }
    };
    fetchOptions();
    return () => {
      active = false;
    };
  }, [debouncedSearch]);

  const fetchEmployeeDetails = useCallback(async (code) => {
    if (!code) return;
    setLoadingDetails(true);
    setDetailsError(null);
    try {
      const res = await api.get(`/engineer/${encodeURIComponent(code)}`);
      const emp = res.data?.data;
      setEmployeeDetails(emp);
      populateEditForm(emp);
      setSelectedEmployee((prev) => {
        if (String(prev?.employeeCode) === String(emp?.employeeCode)) return prev;
        return {
          employeeCode: emp.employeeCode,
          employeeName: emp.employeeName
        };
      });
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to fetch employee details';
      setDetailsError(message);
      setEmployeeDetails(null);
      toast.error(message);
    } finally {
      setLoadingDetails(false);
    }
  }, [populateEditForm]);

  // Sync with URL ?code=
  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const urlCode = queryParams.get('code');
    if (urlCode) {
      if (String(employeeDetails?.employeeCode) !== String(urlCode)) {
        fetchEmployeeDetails(urlCode);
      }
    } else {
      setEmployeeDetails(null);
      setSelectedEmployee(null);
      setDetailsError(null);
      setIsEditing(false);
    }
  }, [location.search, employeeDetails?.employeeCode, fetchEmployeeDetails]);

  const handleAutocompleteChange = (event, newValue) => {
    setSelectedEmployee(newValue);
    setIsEditing(false);
    setShowProfileEdit(false);
    if (newValue?.employeeCode) {
      navigate(`/v2/man-power/info?code=${encodeURIComponent(newValue.employeeCode)}`);
    } else {
      setEmployeeDetails(null);
      setDetailsError(null);
      navigate('/v2/man-power/info', { replace: true });
    }
  };

  const handleOpenEdit = () => {
    populateEditForm(employeeDetails);
    setIsEditing(true);
    setTimeout(() => {
      updateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleCancelEdit = () => {
    populateEditForm(employeeDetails);
    setIsEditing(false);
    setShowProfileEdit(false);
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'status' && value === 'active') {
        next.resignedAt = '';
      }
      return next;
    });
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleAddSkill = (e) => {
    if (e.key === 'Enter' && skillInput.trim()) {
      e.preventDefault();
      const trimmed = skillInput.trim();
      if (!editForm.skills.includes(trimmed)) {
        setEditForm((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
      }
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove) => {
    setEditForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove)
    }));
  };

  const validateForm = () => {
    const errors = {};
    if (!editForm.status) {
      errors.status = 'Status is required';
    }
    if (editForm.status === 'resigned' && !editForm.resignedAt) {
      errors.resignedAt = 'Resign date is required when status is Resigned';
    }
    if (editForm.resignedAt && employeeDetails?.joinDate) {
      const joinDate = new Date(employeeDetails.joinDate);
      const resignDate = new Date(editForm.resignedAt);
      if (resignDate < joinDate) {
        errors.resignedAt = 'Resign date cannot be before joining date';
      }
    }
    if (editForm.increementAmount !== '' && (Number.isNaN(Number(editForm.increementAmount)) || Number(editForm.increementAmount) < 0)) {
      errors.increementAmount = 'Increment amount must be 0 or greater';
    }
    if (editForm.revisedSalary !== '' && (Number.isNaN(Number(editForm.revisedSalary)) || Number(editForm.revisedSalary) < 0)) {
      errors.revisedSalary = 'New CTC must be 0 or greater';
    }
    if (showProfileEdit) {
      if (!editForm.employeeName.trim()) {
        errors.employeeName = 'Name is required';
      }
      if (!editForm.employeeEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.employeeEmail.trim())) {
        errors.employeeEmail = 'Valid email is required';
      }
      if (!editForm.employeeContact.trim() || editForm.employeeContact.trim().length < 7) {
        errors.employeeContact = 'Valid contact number is required';
      }
      if (!editForm.employeeAddress.trim()) {
        errors.employeeAddress = 'Address is required';
      }
      if (!editForm.qualification.trim()) {
        errors.qualification = 'Qualification is required';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const executeUpdate = async () => {
    setUpdating(true);
    try {
      const payload = {
        status: editForm.status,
        resignedAt: editForm.status === 'active' && !editForm.resignedAt ? '' : editForm.resignedAt,
        incrementDueDate: editForm.incrementDueDate,
        increementAmount: editForm.increementAmount,
        revisedSalary: editForm.revisedSalary,
        revisedDesignation: editForm.revisedDesignation,
        remarks: editForm.remarks
      };

      if (showProfileEdit) {
        payload.employeeName = editForm.employeeName;
        payload.employeeContact = editForm.employeeContact;
        payload.employeeEmail = editForm.employeeEmail;
        payload.employeeAddress = editForm.employeeAddress;
        payload.qualification = editForm.qualification;
        payload.experience = editForm.experience;
        payload.reference = editForm.reference;
        payload.skills = editForm.skills;
      }

      const res = await api.patch(
        `/engineer/${encodeURIComponent(employeeDetails.employeeCode)}`,
        payload
      );

      const updatedEmp = res.data?.data;
      if (updatedEmp) {
        setEmployeeDetails(updatedEmp);
        populateEditForm(updatedEmp);
      } else {
        await fetchEmployeeDetails(employeeDetails.employeeCode);
      }

      toast.success('Employee details updated successfully!');
      setConfirmResignOpen(false);
      setIsEditing(false);
      setShowProfileEdit(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update employee details');
    } finally {
      setUpdating(false);
    }
  };

  const handleSubmitUpdate = (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please fix the highlighted validation errors');
      return;
    }

    const hasAssignedCalls = Array.isArray(employeeDetails?.assignedTo) && employeeDetails.assignedTo.length > 0;
    const changingToResignedOrInactive =
      (editForm.status === 'resigned' || editForm.status === 'inactive') &&
      (employeeDetails?.status || 'active').toLowerCase() !== editForm.status;

    if (changingToResignedOrInactive && hasAssignedCalls) {
      setConfirmResignOpen(true);
      return;
    }

    executeUpdate();
  };

  const currentStatus = employeeDetails?.status || 'active';

  return (
    <Box>
      <PageHeader
        title="Employee Information"
        breadcrumbs={[
          { label: 'Dashboard', path: '/v2/dashboard' },
          { label: 'ManPower', path: '/v2/man-power/all' },
          { label: 'Info' }
        ]}
        actionButton={{
          label: 'All Employees',
          icon: <ArrowBackIcon />,
          onClick: () => navigate('/v2/man-power/all')
        }}
      />

      {/* Search Bar */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Autocomplete
            options={options}
            getOptionLabel={(option) =>
              option?.employeeName ? `${option.employeeName} (${option.employeeCode})` : ''
            }
            isOptionEqualToValue={(option, value) =>
              String(option?.employeeCode) === String(value?.employeeCode)
            }
            value={selectedEmployee}
            onChange={handleAutocompleteChange}
            onInputChange={(event, newInputValue, reason) => {
              if (reason === 'input' || reason === 'clear') {
                setSearchQuery(newInputValue);
              }
            }}
            loading={loadingOptions}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Search Employee"
                variant="outlined"
                placeholder="Type employee name or code..."
                size="small"
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <React.Fragment>
                      {loadingOptions ? <CircularProgress color="inherit" size={20} /> : null}
                      {params.InputProps.endAdornment}
                    </React.Fragment>
                  ),
                }}
              />
            )}
          />
        </CardContent>
      </Card>

      {/* Loading State */}
      {loadingDetails && (
        <Box my={3}>
          <CardSkeleton count={2} />
        </Box>
      )}

      {/* Error State */}
      {!loadingDetails && detailsError && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                const code = new URLSearchParams(location.search).get('code') || selectedEmployee?.employeeCode;
                if (code) fetchEmployeeDetails(code);
              }}
            >
              Retry
            </Button>
          }
        >
          {detailsError}
        </Alert>
      )}

      {/* Empty State */}
      {!loadingDetails && !detailsError && !employeeDetails && (
        <EmptyState
          title="No Employee Selected"
          description="Search for an employee above or pick one from All Employees to view and update their profile."
          actionButton={{
            label: 'Browse All Employees',
            onClick: () => navigate('/v2/man-power/all')
          }}
        />
      )}

      {/* Details + Update View */}
      {!loadingDetails && employeeDetails && (
        <>
          <Grid container spacing={3} sx={{ mb: 3 }}>
            {/* Profile Card */}
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', textAlign: 'center' }}>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Avatar
                    sx={{ width: 96, height: 96, mx: 'auto', mb: 2, bgcolor: 'primary.main' }}
                  >
                    <AccountCircleIcon sx={{ fontSize: 60 }} />
                  </Avatar>
                  <Typography variant="h5" fontWeight="bold" gutterBottom>
                    {employeeDetails.employeeName}
                  </Typography>
                  <Typography variant="subtitle1" color="text.secondary" gutterBottom>
                    Code: {employeeDetails.employeeCode}
                  </Typography>
                  <Box mb={2}>
                    <StatusBadge
                      status={currentStatus}
                      customColor={getStatusColor(currentStatus)}
                    />
                  </Box>
                  <Typography variant="body1" color="primary" fontWeight="medium" gutterBottom>
                    {employeeDetails.employeeDesignation || 'No Designation'}
                  </Typography>

                  <Box display="flex" justifyContent="center" flexWrap="wrap" gap={1} mt={2} mb={3}>
                    {Array.isArray(employeeDetails.skills) && employeeDetails.skills.length > 0 ? (
                      employeeDetails.skills.map((skill, index) => (
                        <Chip key={index} label={skill} size="small" variant="outlined" color="primary" />
                      ))
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        No skills listed
                      </Typography>
                    )}
                  </Box>

                  <Box mt="auto">
                    <Button
                      variant={isEditing ? 'outlined' : 'contained'}
                      color="primary"
                      fullWidth
                      startIcon={isEditing ? <CancelIcon /> : <EditIcon />}
                      onClick={isEditing ? handleCancelEdit : handleOpenEdit}
                    >
                      {isEditing ? 'Close Update Form' : 'Update Employee Details'}
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Details Card */}
            <Grid item xs={12} md={8}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom display="flex" alignItems="center">
                    <PersonIcon sx={{ mr: 1 }} color="primary" /> Personal Details
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <EmailIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>Email:</Typography>
                        <Typography variant="body2">{employeeDetails.employeeEmail || 'N/A'}</Typography>
                      </Box>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <PhoneIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>Contact:</Typography>
                        <Typography variant="body2">{employeeDetails.employeeContact || 'N/A'}</Typography>
                      </Box>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <CakeIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>DOB:</Typography>
                        <Typography variant="body2">{formatDate(employeeDetails.employeeDOB)}</Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box display="flex" alignItems="flex-start" gap={1} mb={1}>
                        <HomeIcon color="action" fontSize="small" sx={{ mt: 0.2 }} />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>Address:</Typography>
                        <Typography variant="body2">{employeeDetails.employeeAddress || 'N/A'}</Typography>
                      </Box>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <WorkIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>Reference:</Typography>
                        <Typography variant="body2">{employeeDetails.reference || 'N/A'}</Typography>
                      </Box>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <DescriptionIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 95 }}>Qualification:</Typography>
                        <Typography variant="body2">{employeeDetails.qualification || 'N/A'}</Typography>
                      </Box>
                    </Grid>
                  </Grid>

                  <Typography variant="h6" gutterBottom display="flex" alignItems="center" sx={{ mt: 4 }}>
                    <WorkIcon sx={{ mr: 1 }} color="primary" /> Employment & Appraisal Details
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Box display="flex" gap={1} mb={1}>
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Join Date:</Typography>
                        <Typography variant="body2">{formatDate(employeeDetails.joinDate)}</Typography>
                      </Box>
                      <Box display="flex" gap={1} mb={1}>
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Current CTC:</Typography>
                        <Typography variant="body2" fontWeight="bold">₹{employeeDetails.salary ?? 'N/A'}</Typography>
                      </Box>
                      <Box display="flex" gap={1} mb={1}>
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Experience:</Typography>
                        <Typography variant="body2">{employeeDetails.experience ? `${employeeDetails.experience} Years` : 'N/A'}</Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Box display="flex" gap={1} mb={1}>
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Increment Due:</Typography>
                        <Typography variant="body2">
                          {employeeDetails.incrementDueDate ? formatDate(employeeDetails.incrementDueDate) : 'Not set'}
                        </Typography>
                      </Box>
                      <Box display="flex" gap={1} mb={1}>
                        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Increment Amount:</Typography>
                        <Typography variant="body2">
                          {employeeDetails.increementAmount ? `₹${employeeDetails.increementAmount}` : 'N/A'}
                        </Typography>
                      </Box>
                      {employeeDetails.resignedAt && (
                        <Box display="flex" gap={1} mb={1}>
                          <Typography variant="body2" color="text.secondary" sx={{ minWidth: 135 }}>Resigned At:</Typography>
                          <Typography variant="body2" color="error" fontWeight="medium">
                            {formatDate(employeeDetails.resignedAt)}
                          </Typography>
                        </Box>
                      )}
                    </Grid>
                    {employeeDetails.remarks && (
                      <Grid item xs={12}>
                        <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                          <Typography variant="caption" color="text.secondary" display="block">
                            Remarks
                          </Typography>
                          <Typography variant="body2">{employeeDetails.remarks}</Typography>
                        </Box>
                      </Grid>
                    )}
                    {Array.isArray(employeeDetails.assignedTo) && employeeDetails.assignedTo.length > 0 && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                          Active Assigned Calls ({employeeDetails.assignedTo.length})
                        </Typography>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          {employeeDetails.assignedTo.map((callId) => (
                            <Chip
                              key={callId}
                              label={`#${callId}`}
                              size="small"
                              color="primary"
                              variant="outlined"
                              onClick={() => navigate(`/v2/call-master/details?id=${encodeURIComponent(callId)}`)}
                              sx={{ cursor: 'pointer' }}
                            />
                          ))}
                        </Stack>
                      </Grid>
                    )}
                  </Grid>

                  <Typography variant="h6" gutterBottom display="flex" alignItems="center" sx={{ mt: 4 }}>
                    <DescriptionIcon sx={{ mr: 1 }} color="primary" /> Documents
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                  <Box display="flex" gap={2} flexWrap="wrap">
                    {employeeDetails.idProof ? (
                      <Button
                        variant="outlined"
                        startIcon={<BadgeIcon />}
                        component="a"
                        href={employeeDetails.idProof}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View ID Proof
                      </Button>
                    ) : (
                      <Typography variant="body2" color="text.secondary">No ID Proof uploaded</Typography>
                    )}

                    {employeeDetails.certificate ? (
                      <Button
                        variant="outlined"
                        startIcon={<DescriptionIcon />}
                        component="a"
                        href={employeeDetails.certificate}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View Certificate
                      </Button>
                    ) : (
                      <Typography variant="body2" color="text.secondary">No Certificate uploaded</Typography>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Update Employee Information Section */}
          <Card ref={updateSectionRef}>
            <CardContent>
              {!isEditing ? (
                <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
                  <Box>
                    <Typography variant="h6" fontWeight="bold">
                      Update Employee Information
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Update employment status, resignation date, salary/designation revision, increment schedule, or personal details.
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<EditIcon />}
                    onClick={handleOpenEdit}
                  >
                    Update Employee Details
                  </Button>
                </Box>
              ) : (
                <form onSubmit={handleSubmitUpdate} noValidate>
                  <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
                    <Typography variant="h6" fontWeight="bold" color="primary">
                      Update Employee Information — {employeeDetails.employeeName} ({employeeDetails.employeeCode})
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      endIcon={showProfileEdit ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                      onClick={() => setShowProfileEdit((prev) => !prev)}
                    >
                      {showProfileEdit ? 'Hide Personal & Skills Fields' : 'Also Edit Personal & Skills Info'}
                    </Button>
                  </Box>
                  <Divider sx={{ mb: 3 }} />

                  <Grid container spacing={2.5}>
                    <Grid item xs={12} md={4}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Status"
                        name="status"
                        value={editForm.status}
                        onChange={handleFieldChange}
                        error={Boolean(formErrors.status)}
                        helperText={formErrors.status}
                        disabled={updating}
                      >
                        <MenuItem value="active">Active</MenuItem>
                        <MenuItem value="inactive">Inactive</MenuItem>
                        <MenuItem value="resigned">Resigned</MenuItem>
                      </TextField>
                    </Grid>

                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="date"
                        label="Resign Date"
                        name="resignedAt"
                        value={editForm.resignedAt}
                        onChange={handleFieldChange}
                        InputLabelProps={{ shrink: true }}
                        required={editForm.status === 'resigned'}
                        error={Boolean(formErrors.resignedAt)}
                        helperText={formErrors.resignedAt || (editForm.status === 'resigned' ? 'Required when status is Resigned' : '')}
                        disabled={updating}
                      />
                    </Grid>

                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="date"
                        label="Increment Due Date"
                        name="incrementDueDate"
                        value={editForm.incrementDueDate}
                        onChange={handleFieldChange}
                        InputLabelProps={{ shrink: true }}
                        disabled={updating}
                      />
                    </Grid>

                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="Increment Amount (₹)"
                        name="increementAmount"
                        value={editForm.increementAmount}
                        onChange={handleFieldChange}
                        error={Boolean(formErrors.increementAmount)}
                        helperText={formErrors.increementAmount}
                        disabled={updating}
                      />
                    </Grid>

                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label="New CTC / Salary (₹)"
                        name="revisedSalary"
                        value={editForm.revisedSalary}
                        onChange={handleFieldChange}
                        error={Boolean(formErrors.revisedSalary)}
                        helperText={formErrors.revisedSalary}
                        disabled={updating}
                      />
                    </Grid>

                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        label="New Designation"
                        name="revisedDesignation"
                        value={editForm.revisedDesignation}
                        onChange={handleFieldChange}
                        disabled={updating}
                      />
                    </Grid>

                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        size="small"
                        label="Remarks"
                        name="remarks"
                        value={editForm.remarks}
                        onChange={handleFieldChange}
                        multiline
                        rows={3}
                        disabled={updating}
                      />
                    </Grid>
                  </Grid>

                  <Collapse in={showProfileEdit}>
                    <Divider sx={{ my: 3 }} />
                    <Typography variant="subtitle1" fontWeight="bold" gutterBottom color="secondary">
                      Personal & Skills Details
                    </Typography>
                    <Grid container spacing={2.5} mt={0.5}>
                      <Grid item xs={12} md={4}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Full Name"
                          name="employeeName"
                          value={editForm.employeeName}
                          onChange={handleFieldChange}
                          error={Boolean(formErrors.employeeName)}
                          helperText={formErrors.employeeName}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={4}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Contact Number"
                          name="employeeContact"
                          value={editForm.employeeContact}
                          onChange={handleFieldChange}
                          error={Boolean(formErrors.employeeContact)}
                          helperText={formErrors.employeeContact}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={4}>
                        <TextField
                          fullWidth
                          size="small"
                          type="email"
                          label="Email"
                          name="employeeEmail"
                          value={editForm.employeeEmail}
                          onChange={handleFieldChange}
                          error={Boolean(formErrors.employeeEmail)}
                          helperText={formErrors.employeeEmail}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Residential Address"
                          name="employeeAddress"
                          value={editForm.employeeAddress}
                          onChange={handleFieldChange}
                          error={Boolean(formErrors.employeeAddress)}
                          helperText={formErrors.employeeAddress}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={2}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Qualification"
                          name="qualification"
                          value={editForm.qualification}
                          onChange={handleFieldChange}
                          error={Boolean(formErrors.qualification)}
                          helperText={formErrors.qualification}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={2}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Experience (Years)"
                          name="experience"
                          value={editForm.experience}
                          onChange={handleFieldChange}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12} md={2}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Reference"
                          name="reference"
                          value={editForm.reference}
                          onChange={handleFieldChange}
                          disabled={updating}
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Add Skill (Type and press Enter)"
                          value={skillInput}
                          onChange={(e) => setSkillInput(e.target.value)}
                          onKeyDown={handleAddSkill}
                          disabled={updating}
                        />
                        <Box sx={{ mt: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          {editForm.skills.map((skill, idx) => (
                            <Chip
                              key={idx}
                              label={skill}
                              size="small"
                              color="primary"
                              variant="outlined"
                              onDelete={updating ? undefined : () => handleRemoveSkill(skill)}
                            />
                          ))}
                        </Box>
                      </Grid>
                    </Grid>
                  </Collapse>

                  <Stack direction="row" justifyContent="flex-end" spacing={2} mt={3}>
                    <Button
                      variant="outlined"
                      color="inherit"
                      startIcon={<CancelIcon />}
                      onClick={handleCancelEdit}
                      disabled={updating}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      startIcon={updating ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                      disabled={updating}
                    >
                      {updating ? 'Updating...' : 'Submit Update'}
                    </Button>
                  </Stack>
                </form>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Confirmation Dialog if employee has active assigned calls */}
      <Dialog
        open={confirmResignOpen}
        onClose={() => !updating && setConfirmResignOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Confirm Status Change</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            <strong>{employeeDetails?.employeeName}</strong> currently has{' '}
            <strong>{employeeDetails?.assignedTo?.length || 0}</strong> active assigned call(s).
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Are you sure you want to mark this employee as <strong>{editForm.status}</strong>?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmResignOpen(false)} disabled={updating}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={executeUpdate}
            disabled={updating}
          >
            {updating ? 'Updating...' : 'Yes, Update Status'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ManpowerInfo;
