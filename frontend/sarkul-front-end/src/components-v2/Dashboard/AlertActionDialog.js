import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Chip,
  Button,
  Stack,
  Divider,
  TextField,
  Autocomplete,
  MenuItem,
  CircularProgress,
  Collapse,
  Paper,
  Alert
} from '@mui/material';
import {
  ArrowForward as ArrowForwardIcon,
  Check as CheckIcon,
  Build as BuildIcon,
  DeleteOutline as ScrapIcon,
  Add as AddIcon,
  TrendingUp as IncrementIcon,
  Autorenew as RenewIcon,
  OpenInNew as OpenInNewIcon
} from '@mui/icons-material';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { formatDate } from '../../utils/formatDate';

const toDateInput = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const AlertActionDialog = ({
  alert,
  severityMeta,
  onClose,
  onNavigate,
  onActionSuccess
}) => {
  const [activeEngineers, setActiveEngineers] = useState([]);
  const [engineersLoading, setEngineersLoading] = useState(false);
  const [engineersError, setEngineersError] = useState(null);

  // Per-row selected engineer for unassigned-calls
  const [callEngineers, setCallEngineers] = useState({});
  // Active inline action key (e.g. "repair-123", "scrap-123", "inc-390108", "add-printer", "amc-456")
  const [activePanel, setActivePanel] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  // Inline form states
  const [repairAmount, setRepairAmount] = useState('');
  const [stockForm, setStockForm] = useState({
    itemPart: '',
    modelNumber: '',
    serialNumber: '',
    price: '',
    condition: 'new'
  });
  const [incrementForm, setIncrementForm] = useState({
    increementAmount: '',
    revisedSalary: '',
    revisedDesignation: '',
    incrementDueDate: '',
    remarks: ''
  });
  const [amcForm, setAmcForm] = useState({
    amcStartDate: '',
    amcEndDate: '',
    price: ''
  });

  useEffect(() => {
    setActivePanel(null);
    setBusyKey(null);
    setCallEngineers({});
    setRepairAmount('');
  }, [alert?.id]);

  // Fetch active engineers when unassigned-calls alert is open
  useEffect(() => {
    if (!alert || alert.id !== 'unassigned-calls') return;
    let mounted = true;
    const loadEngineers = async () => {
      setEngineersLoading(true);
      setEngineersError(null);
      try {
        const res = await api.get('/engineer', {
          params: { status: 'active', limit: 1000 }
        });
        if (!mounted) return;
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : (res.data?.data?.data || []);
        setActiveEngineers(list);
      } catch (err) {
        if (mounted) {
          setEngineersError(err?.response?.data?.message || 'Failed to load active engineers');
        }
      } finally {
        if (mounted) setEngineersLoading(false);
      }
    };
    loadEngineers();
    return () => {
      mounted = false;
    };
  }, [alert]);

  if (!alert) return null;

  const meta = severityMeta || {};
  const items = Array.isArray(alert.items) ? alert.items : [];

  const handleAssignCall = async (callId) => {
    const eng = callEngineers[callId];
    if (!eng) {
      toast.error('Please select an engineer first');
      return;
    }
    setBusyKey(`assign-${callId}`);
    try {
      await api.post('/call/assign', {
        callId,
        engineerName: eng.employeeName,
        engineerCode: eng.employeeCode
      });
      toast.success(`Call #${callId} assigned to ${eng.employeeName}`);
      setCallEngineers((prev) => {
        const next = { ...prev };
        delete next[callId];
        return next;
      });
      await onActionSuccess(alert.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to assign call');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStockUpdate = async (stockId, payload, successMsg, key) => {
    setBusyKey(key);
    try {
      await api.patch(`/stock/${encodeURIComponent(stockId)}`, payload);
      toast.success(successMsg);
      setActivePanel(null);
      setRepairAmount('');
      await onActionSuccess(alert.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update stock');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickAddStock = async (itemName) => {
    if (!stockForm.modelNumber.trim()) {
      toast.error('Model number is required');
      return;
    }
    setBusyKey(`add-${itemName}`);
    try {
      const res = await api.post('/stock', {
        itemName,
        itemPart: stockForm.itemPart.trim() || itemName,
        modelNumber: stockForm.modelNumber.trim(),
        serialNumber: stockForm.serialNumber.trim() || undefined,
        price: stockForm.price !== '' ? Number(stockForm.price) : undefined,
        condition: stockForm.condition || 'new'
      });
      toast.success(`Added ${itemName} (Stock #${res.data?.data?.stockId || 'Created'})`);
      setActivePanel(null);
      setStockForm({ itemPart: '', modelNumber: '', serialNumber: '', price: '', condition: 'new' });
      await onActionSuccess(alert.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add stock');
    } finally {
      setBusyKey(null);
    }
  };

  const openIncrementPanel = (emp) => {
    const key = `inc-${emp.employeeCode}`;
    if (activePanel === key) {
      setActivePanel(null);
      return;
    }
    setIncrementForm({
      increementAmount: '',
      revisedSalary: emp.salary != null ? String(emp.salary) : '',
      revisedDesignation: emp.employeeDesignation || '',
      incrementDueDate: '',
      remarks: ''
    });
    setActivePanel(key);
  };

  const handleIncrementAmountChange = (val, currentSalary) => {
    const base = Number(currentSalary) || 0;
    const inc = Number(val);
    setIncrementForm((prev) => ({
      ...prev,
      increementAmount: val,
      revisedSalary:
        val !== '' && !Number.isNaN(inc) && inc >= 0 ? String(base + inc) : prev.revisedSalary
    }));
  };

  const handleProcessIncrement = async (employeeCode, employeeName) => {
    if (
      incrementForm.increementAmount === '' &&
      incrementForm.revisedSalary === '' &&
      !incrementForm.incrementDueDate &&
      !incrementForm.revisedDesignation.trim()
    ) {
      toast.error('Please enter increment amount, new CTC, or next due date');
      return;
    }
    if (incrementForm.increementAmount !== '' && Number(incrementForm.increementAmount) < 0) {
      toast.error('Increment amount cannot be negative');
      return;
    }
    if (incrementForm.revisedSalary !== '' && Number(incrementForm.revisedSalary) < 0) {
      toast.error('New CTC cannot be negative');
      return;
    }

    setBusyKey(`inc-${employeeCode}`);
    try {
      await api.patch(`/engineer/${encodeURIComponent(employeeCode)}`, {
        increementAmount: incrementForm.increementAmount,
        revisedSalary: incrementForm.revisedSalary,
        revisedDesignation: incrementForm.revisedDesignation,
        incrementDueDate: incrementForm.incrementDueDate,
        remarks: incrementForm.remarks
      });
      toast.success(`Increment updated for ${employeeName}`);
      setActivePanel(null);
      await onActionSuccess(alert.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update increment');
    } finally {
      setBusyKey(null);
    }
  };

  const openAmcPanel = (stock) => {
    const key = `amc-${stock.stockId}`;
    if (activePanel === key) {
      setActivePanel(null);
      return;
    }
    setAmcForm({
      amcStartDate: toDateInput(stock.amcEndDate) || toDateInput(new Date()),
      amcEndDate: '',
      price: ''
    });
    setActivePanel(key);
  };

  const handleRenewAmc = async (stockId) => {
    if (!amcForm.amcStartDate || !amcForm.amcEndDate) {
      toast.error('Both AMC start and end dates are required');
      return;
    }
    if (new Date(amcForm.amcStartDate) > new Date(amcForm.amcEndDate)) {
      toast.error('AMC end date must be after start date');
      return;
    }
    const payload = {
      amcStartDate: amcForm.amcStartDate,
      amcEndDate: amcForm.amcEndDate
    };
    if (amcForm.price !== '') {
      payload.price = Number(amcForm.price);
    }
    await handleStockUpdate(stockId, payload, `AMC renewed for Stock #${stockId}`, `amc-${stockId}`);
  };

  return (
    <Dialog open={Boolean(alert)} onClose={() => !busyKey && onClose()} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {meta.icon}
          <Typography variant="h6" fontWeight="bold">
            {alert.title}
          </Typography>
        </Box>
        <Chip
          label={`${alert.count} item${alert.count > 1 ? 's' : ''}`}
          color={meta.chipColor || 'primary'}
          size="small"
          sx={{ fontWeight: 'bold' }}
        />
      </DialogTitle>

      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {alert.description} Take action directly below or open the full page.
        </Typography>

        {alert.id === 'unassigned-calls' && engineersError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {engineersError} — you can still open each call or go to Pending Calls.
          </Alert>
        )}

        {items.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            All items in this alert have been resolved!
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {items.map((item, idx) => {
              const itemMeta = item.meta || {};

              return (
                <Paper
                  key={item.id || idx}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 2 }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1.5
                    }}
                  >
                    <Box sx={{ minWidth: 200, flex: 1 }}>
                      <Typography variant="subtitle2" fontWeight="bold">
                        {item.primary}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {item.secondary}
                        {item.date ? ` • ${formatDate(item.date)}` : ''}
                      </Typography>
                    </Box>

                    {/* Action Controls per Alert Type */}
                    {alert.id === 'unassigned-calls' && itemMeta.callId && (
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Autocomplete
                          size="small"
                          sx={{ width: 220 }}
                          options={activeEngineers}
                          loading={engineersLoading}
                          getOptionLabel={(opt) =>
                            opt?.employeeName ? `${opt.employeeName} (${opt.employeeCode})` : ''
                          }
                          value={callEngineers[itemMeta.callId] || null}
                          onChange={(e, val) =>
                            setCallEngineers((prev) => ({ ...prev, [itemMeta.callId]: val }))
                          }
                          disabled={Boolean(busyKey)}
                          renderInput={(params) => (
                            <TextField {...params} label="Select Engineer" placeholder="Pick engineer" />
                          )}
                        />
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => handleAssignCall(itemMeta.callId)}
                          disabled={Boolean(busyKey) || !callEngineers[itemMeta.callId]}
                          startIcon={
                            busyKey === `assign-${itemMeta.callId}` ? (
                              <CircularProgress size={14} color="inherit" />
                            ) : (
                              <CheckIcon />
                            )
                          }
                        >
                          Assign
                        </Button>
                        <Button
                          size="small"
                          variant="text"
                          endIcon={<OpenInNewIcon fontSize="small" />}
                          onClick={() => onNavigate(item.link)}
                        >
                          View
                        </Button>
                      </Stack>
                    )}

                    {alert.id === 'office-repair' && itemMeta.stockId && (
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          startIcon={<BuildIcon />}
                          onClick={() => {
                            const key = `repair-${itemMeta.stockId}`;
                            setRepairAmount('');
                            setActivePanel(activePanel === key ? null : key);
                          }}
                          disabled={Boolean(busyKey)}
                        >
                          Repair
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<ScrapIcon />}
                          onClick={() => {
                            const key = `scrap-${itemMeta.stockId}`;
                            setActivePanel(activePanel === key ? null : key);
                          }}
                          disabled={Boolean(busyKey)}
                        >
                          Scrap
                        </Button>
                      </Stack>
                    )}

                    {alert.id === 'low-stock' && itemMeta.itemName && (
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<AddIcon />}
                          onClick={() => {
                            const key = `add-${itemMeta.itemName}`;
                            setStockForm({
                              itemPart: itemMeta.itemName,
                              modelNumber: '',
                              serialNumber: '',
                              price: '',
                              condition: 'new'
                            });
                            setActivePanel(activePanel === key ? null : key);
                          }}
                          disabled={Boolean(busyKey)}
                        >
                          Quick Add
                        </Button>
                        <Button
                          size="small"
                          variant="text"
                          endIcon={<OpenInNewIcon fontSize="small" />}
                          onClick={() => onNavigate(item.link)}
                        >
                          Full Form
                        </Button>
                      </Stack>
                    )}

                    {alert.id === 'faulty-stock' && itemMeta.stockId && (
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Button
                          size="small"
                          variant="outlined"
                          color="warning"
                          onClick={() =>
                            handleStockUpdate(
                              itemMeta.stockId,
                              { officeRepair: 'yes', status: 'unavailable' },
                              `Stock #${itemMeta.stockId} moved to Office Repair`,
                              `to-repair-${itemMeta.stockId}`
                            )
                          }
                          disabled={Boolean(busyKey)}
                        >
                          {busyKey === `to-repair-${itemMeta.stockId}` ? 'Moving...' : 'To Repair'}
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          onClick={() =>
                            handleStockUpdate(
                              itemMeta.stockId,
                              { condition: 'working', status: 'available' },
                              `Stock #${itemMeta.stockId} marked Working`,
                              `to-work-${itemMeta.stockId}`
                            )
                          }
                          disabled={Boolean(busyKey)}
                        >
                          {busyKey === `to-work-${itemMeta.stockId}` ? 'Saving...' : 'Mark Working'}
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          onClick={() => {
                            const key = `faulty-scrap-${itemMeta.stockId}`;
                            setActivePanel(activePanel === key ? null : key);
                          }}
                          disabled={Boolean(busyKey)}
                        >
                          Scrap
                        </Button>
                      </Stack>
                    )}

                    {alert.id === 'increment-due' && itemMeta.employeeCode && (
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<IncrementIcon />}
                          onClick={() => openIncrementPanel(itemMeta)}
                          disabled={Boolean(busyKey)}
                        >
                          Process Increment
                        </Button>
                        <Button
                          size="small"
                          variant="text"
                          endIcon={<OpenInNewIcon fontSize="small" />}
                          onClick={() => onNavigate(item.link)}
                        >
                          Profile
                        </Button>
                      </Stack>
                    )}

                    {alert.id === 'amc-expiring' && itemMeta.stockId && (
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<RenewIcon />}
                          onClick={() => openAmcPanel(itemMeta)}
                          disabled={Boolean(busyKey)}
                        >
                          Renew AMC
                        </Button>
                        <Button
                          size="small"
                          variant="text"
                          endIcon={<OpenInNewIcon fontSize="small" />}
                          onClick={() => onNavigate(item.link)}
                        >
                          View
                        </Button>
                      </Stack>
                    )}
                  </Box>

                  {/* Expandable Inline Forms */}
                  {alert.id === 'office-repair' && (
                    <>
                      <Collapse in={activePanel === `repair-${itemMeta.stockId}`}>
                        <Divider sx={{ my: 1.5 }} />
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                          <TextField
                            size="small"
                            type="number"
                            label="Repair Cost (₹)"
                            value={repairAmount}
                            onChange={(e) => setRepairAmount(e.target.value)}
                            sx={{ minWidth: 180 }}
                            disabled={Boolean(busyKey)}
                          />
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            disabled={Boolean(busyKey) || repairAmount === '' || Number(repairAmount) < 0}
                            onClick={() =>
                              handleStockUpdate(
                                itemMeta.stockId,
                                {
                                  status: 'available',
                                  officeRepair: 'no',
                                  condition: 'repaired',
                                  price: Number(repairAmount)
                                },
                                `Stock #${itemMeta.stockId} marked repaired & available`,
                                `repair-${itemMeta.stockId}`
                              )
                            }
                          >
                            {busyKey === `repair-${itemMeta.stockId}` ? 'Saving...' : 'Confirm Repair'}
                          </Button>
                          <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                            Cancel
                          </Button>
                        </Stack>
                      </Collapse>

                      <Collapse in={activePanel === `scrap-${itemMeta.stockId}`}>
                        <Divider sx={{ my: 1.5 }} />
                        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap">
                          <Typography variant="body2" color="error">
                            Move Stock #{itemMeta.stockId} permanently to scrap?
                          </Typography>
                          <Stack direction="row" spacing={1}>
                            <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                              Cancel
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              color="error"
                              disabled={Boolean(busyKey)}
                              onClick={() =>
                                handleStockUpdate(
                                  itemMeta.stockId,
                                  { scrap: 'yes', officeRepair: 'no' },
                                  `Stock #${itemMeta.stockId} moved to scrap`,
                                  `scrap-${itemMeta.stockId}`
                                )
                              }
                            >
                              {busyKey === `scrap-${itemMeta.stockId}` ? 'Scrapping...' : 'Yes, Scrap'}
                            </Button>
                          </Stack>
                        </Stack>
                      </Collapse>
                    </>
                  )}

                  {alert.id === 'faulty-stock' && (
                    <Collapse in={activePanel === `faulty-scrap-${itemMeta.stockId}`}>
                      <Divider sx={{ my: 1.5 }} />
                      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap">
                        <Typography variant="body2" color="error">
                          Move faulty Stock #{itemMeta.stockId} to scrap?
                        </Typography>
                        <Stack direction="row" spacing={1}>
                          <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                            Cancel
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            color="error"
                            disabled={Boolean(busyKey)}
                            onClick={() =>
                              handleStockUpdate(
                                itemMeta.stockId,
                                { scrap: 'yes', officeRepair: 'no' },
                                `Stock #${itemMeta.stockId} moved to scrap`,
                                `faulty-scrap-${itemMeta.stockId}`
                              )
                            }
                          >
                            {busyKey === `faulty-scrap-${itemMeta.stockId}` ? 'Scrapping...' : 'Yes, Scrap'}
                          </Button>
                        </Stack>
                      </Stack>
                    </Collapse>
                  )}

                  {alert.id === 'low-stock' && (
                    <Collapse in={activePanel === `add-${itemMeta.itemName}`}>
                      <Divider sx={{ my: 1.5 }} />
                      <Stack spacing={1.5}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                          <TextField
                            size="small"
                            required
                            label="Model Number"
                            value={stockForm.modelNumber}
                            onChange={(e) => setStockForm({ ...stockForm, modelNumber: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                          <TextField
                            size="small"
                            label="Serial Number"
                            value={stockForm.serialNumber}
                            onChange={(e) => setStockForm({ ...stockForm, serialNumber: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                          <TextField
                            size="small"
                            type="number"
                            label="Price (₹)"
                            value={stockForm.price}
                            onChange={(e) => setStockForm({ ...stockForm, price: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                          <TextField
                            select
                            size="small"
                            label="Condition"
                            value={stockForm.condition}
                            onChange={(e) => setStockForm({ ...stockForm, condition: e.target.value })}
                            disabled={Boolean(busyKey)}
                            sx={{ minWidth: 130 }}
                          >
                            <MenuItem value="new">New</MenuItem>
                            <MenuItem value="working">Working</MenuItem>
                            <MenuItem value="repaired">Repaired</MenuItem>
                          </TextField>
                        </Stack>
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                            Cancel
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleQuickAddStock(itemMeta.itemName)}
                          >
                            {busyKey === `add-${itemMeta.itemName}` ? 'Adding...' : `Add ${itemMeta.itemName}`}
                          </Button>
                        </Stack>
                      </Stack>
                    </Collapse>
                  )}

                  {alert.id === 'increment-due' && (
                    <Collapse in={activePanel === `inc-${itemMeta.employeeCode}`}>
                      <Divider sx={{ my: 1.5 }} />
                      <Stack spacing={1.5}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                          <TextField
                            size="small"
                            type="number"
                            label="Increment Amount (₹)"
                            value={incrementForm.increementAmount}
                            onChange={(e) => handleIncrementAmountChange(e.target.value, itemMeta.salary)}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                          <TextField
                            size="small"
                            type="number"
                            label="New CTC (₹)"
                            value={incrementForm.revisedSalary}
                            onChange={(e) => setIncrementForm({ ...incrementForm, revisedSalary: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                          <TextField
                            size="small"
                            label="New Designation"
                            value={incrementForm.revisedDesignation}
                            onChange={(e) => setIncrementForm({ ...incrementForm, revisedDesignation: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                        </Stack>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                          <TextField
                            size="small"
                            type="date"
                            label="Next Increment Due Date"
                            InputLabelProps={{ shrink: true }}
                            value={incrementForm.incrementDueDate}
                            onChange={(e) => setIncrementForm({ ...incrementForm, incrementDueDate: e.target.value })}
                            disabled={Boolean(busyKey)}
                            sx={{ minWidth: 200 }}
                          />
                          <TextField
                            size="small"
                            label="Remarks"
                            value={incrementForm.remarks}
                            onChange={(e) => setIncrementForm({ ...incrementForm, remarks: e.target.value })}
                            disabled={Boolean(busyKey)}
                            fullWidth
                          />
                        </Stack>
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                            Cancel
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleProcessIncrement(itemMeta.employeeCode, itemMeta.employeeName)}
                          >
                            {busyKey === `inc-${itemMeta.employeeCode}` ? 'Updating...' : 'Save Increment'}
                          </Button>
                        </Stack>
                      </Stack>
                    </Collapse>
                  )}

                  {alert.id === 'amc-expiring' && (
                    <Collapse in={activePanel === `amc-${itemMeta.stockId}`}>
                      <Divider sx={{ my: 1.5 }} />
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                        <TextField
                          size="small"
                          type="date"
                          required
                          label="New AMC Start"
                          InputLabelProps={{ shrink: true }}
                          value={amcForm.amcStartDate}
                          onChange={(e) => setAmcForm({ ...amcForm, amcStartDate: e.target.value })}
                          disabled={Boolean(busyKey)}
                        />
                        <TextField
                          size="small"
                          type="date"
                          required
                          label="New AMC End"
                          InputLabelProps={{ shrink: true }}
                          value={amcForm.amcEndDate}
                          onChange={(e) => setAmcForm({ ...amcForm, amcEndDate: e.target.value })}
                          disabled={Boolean(busyKey)}
                        />
                        <TextField
                          size="small"
                          type="number"
                          label="Price (₹, optional)"
                          value={amcForm.price}
                          onChange={(e) => setAmcForm({ ...amcForm, price: e.target.value })}
                          disabled={Boolean(busyKey)}
                          sx={{ width: 150 }}
                        />
                        <Button
                          size="small"
                          variant="contained"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleRenewAmc(itemMeta.stockId)}
                        >
                          {busyKey === `amc-${itemMeta.stockId}` ? 'Saving...' : 'Save AMC'}
                        </Button>
                        <Button size="small" onClick={() => setActivePanel(null)} disabled={Boolean(busyKey)}>
                          Cancel
                        </Button>
                      </Stack>
                    </Collapse>
                  )}
                </Paper>
              );
            })}
          </Stack>
        )}

        {alert.count > items.length && (
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
            Showing top {items.length} of {alert.count} items. Open the full page to see all.
          </Typography>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={Boolean(busyKey)}>
          Close
        </Button>
        {alert.route && (
          <Button
            variant="outlined"
            endIcon={<ArrowForwardIcon />}
            disabled={Boolean(busyKey)}
            onClick={() => onNavigate(alert.route)}
          >
            {alert.routeLabel || 'Go to Page'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AlertActionDialog;
