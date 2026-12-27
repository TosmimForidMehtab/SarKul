import React, { useEffect, useState, useCallback } from 'react';
import {
  Box, Typography, Grid, Paper, Card, CardContent, Avatar, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Button, Chip, Stack,
  Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem,
  ListItemText, Divider, IconButton, Tooltip, Alert
} from '@mui/material';
import {
  PhoneCallback as CallsIcon,
  PendingActions as PendingIcon,
  CheckCircleOutline as CompletedIcon,
  PeopleAlt as EngineersIcon,
  Inventory2 as StockIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
  ErrorOutline as ErrorIcon,
  WarningAmber as WarningIcon,
  InfoOutlined as InfoIcon,
  CheckCircle as CheckCircleIcon,
  ArrowForward as ArrowForwardIcon
} from '@mui/icons-material';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { Link, useNavigate } from 'react-router-dom';
import StatusBadge from '../shared/StatusBadge';
import { CardSkeleton, TableSkeleton } from '../shared/LoadingSkeleton';
import { formatDate } from '../../utils/formatDate';

const StatCard = ({ title, subtitle, value, icon, color, onClick }) => (
  <Card
    onClick={onClick}
    sx={{
      height: '100%',
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
      borderRadius: 2,
      cursor: onClick ? 'pointer' : 'default',
      transition: 'transform 0.2s, box-shadow 0.2s',
      '&:hover': onClick ? { transform: 'translateY(-3px)', boxShadow: 4 } : {}
    }}
  >
    <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Box>
        <Typography variant="body2" color="text.secondary" gutterBottom fontWeight="bold">
          {title}
        </Typography>
        <Typography variant="h4" fontWeight="bold">
          {value ?? 0}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
      <Avatar sx={{ bgcolor: `${color}.light`, color: `${color}.main`, width: 56, height: 56 }}>
        {icon}
      </Avatar>
    </CardContent>
  </Card>
);

const getSeverityMeta = (severity) => {
  switch (severity) {
    case 'error':
      return {
        bg: 'rgba(239, 68, 68, 0.1)',
        border: 'rgba(239, 68, 68, 0.35)',
        textColor: 'error.dark',
        chipColor: 'error',
        icon: <ErrorIcon color="error" fontSize="small" />
      };
    case 'warning':
      return {
        bg: 'rgba(245, 158, 11, 0.12)',
        border: 'rgba(245, 158, 11, 0.4)',
        textColor: 'warning.dark',
        chipColor: 'warning',
        icon: <WarningIcon color="warning" fontSize="small" />
      };
    default:
      return {
        bg: 'rgba(2, 132, 199, 0.1)',
        border: 'rgba(2, 132, 199, 0.35)',
        textColor: 'info.dark',
        chipColor: 'info',
        icon: <InfoIcon color="info" fontSize="small" />
      };
  }
};

const DashboardHome = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalCalls: 0,
    pendingCalls: 0,
    closedCalls: 0,
    totalEngineers: 0,
    activeEngineers: 0,
    totalStocks: 0,
    availableStocks: 0,
    alerts: []
  });
  const [recentCalls, setRecentCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [statsRes, callsRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/call?status=pending&limit=5&sortBy=createdAt&sortOrder=desc')
      ]);

      const statsPayload = statsRes.data?.data || statsRes.data || {};
      setStats({
        totalCalls: statsPayload.totalCalls ?? 0,
        pendingCalls: statsPayload.pendingCalls ?? 0,
        closedCalls: statsPayload.closedCalls ?? 0,
        totalEngineers: statsPayload.totalEngineers ?? 0,
        activeEngineers: statsPayload.activeEngineers ?? statsPayload.totalEngineers ?? 0,
        totalStocks: statsPayload.totalStocks ?? 0,
        availableStocks: statsPayload.availableStocks ?? statsPayload.totalStocks ?? 0,
        alerts: Array.isArray(statsPayload.alerts) ? statsPayload.alerts : []
      });

      const callsPayload = callsRes.data?.data?.data || callsRes.data?.data || callsRes.data || [];
      setRecentCalls(Array.isArray(callsPayload) ? callsPayload : []);
    } catch (err) {
      const message = err?.response?.data?.message || 'Failed to load dashboard data';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  if (loading) {
    return (
      <Box p={3}>
        <CardSkeleton count={5} />
        <Box mt={4}><TableSkeleton /></Box>
      </Box>
    );
  }

  if (error && !recentCalls.length && stats.totalCalls === 0) {
    return (
      <Box p={3}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => fetchDashboardData(false)}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      </Box>
    );
  }

  const alertsList = stats.alerts || [];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Welcome back! Live overview of calls, workforce, and inventory.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Tooltip title="Refresh dashboard">
            <span>
              <IconButton
                onClick={() => fetchDashboardData(true)}
                disabled={refreshing}
                color="primary"
                sx={{ border: '1px solid', borderColor: 'divider' }}
              >
                <RefreshIcon sx={{ animation: refreshing ? 'spin 1s linear infinite' : 'none', '@keyframes spin': { '100%': { transform: 'rotate(360deg)' } } }} />
              </IconButton>
            </span>
          </Tooltip>
          <Button component={Link} to="/v2/call-master/create" variant="contained" color="primary" startIcon={<AddIcon />}>
            New Call
          </Button>
          <Button component={Link} to="/v2/stock/entry" variant="outlined" color="primary" startIcon={<AddIcon />}>
            New Stock
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }} action={<Button size="small" onClick={() => fetchDashboardData(true)}>Retry</Button>}>
          Some dashboard metrics could not be refreshed: {error}
        </Alert>
      )}

      {/* Stat Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Total Calls"
            subtitle="View Call Register"
            value={stats.totalCalls}
            icon={<CallsIcon fontSize="large" />}
            color="primary"
            onClick={() => navigate('/v2/call-master/register')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Pending"
            subtitle="View Pending Calls"
            value={stats.pendingCalls}
            icon={<PendingIcon fontSize="large" />}
            color="warning"
            onClick={() => navigate('/v2/call-master/pending')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Closed Calls"
            subtitle="View Closed Calls"
            value={stats.closedCalls}
            icon={<CompletedIcon fontSize="large" />}
            color="success"
            onClick={() => navigate('/v2/call-master/closed')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Active Engineers"
            subtitle={`${stats.totalEngineers} total registered`}
            value={stats.activeEngineers}
            icon={<EngineersIcon fontSize="large" />}
            color="info"
            onClick={() => navigate('/v2/man-power/all')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={2.4}>
          <StatCard
            title="Available Stock"
            subtitle={`${stats.totalStocks} total items`}
            value={stats.availableStocks}
            icon={<StockIcon fontSize="large" />}
            color="secondary"
            onClick={() => navigate('/v2/stock/current')}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Recent Pending Calls Table */}
        <Grid item xs={12} md={7.5}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6" fontWeight="bold">
                Recent Pending Calls
              </Typography>
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/v2/call-master/pending')}>
                View All
              </Button>
            </Box>
            <TableContainer>
              <Table sx={{ minWidth: 550 }} aria-label="recent calls table">
                <TableHead>
                  <TableRow sx={{ backgroundColor: 'rgba(0,0,0,0.02)' }}>
                    <TableCell sx={{ fontWeight: 'bold' }}>Call ID</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Customer</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Category</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Assigned</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 'bold' }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentCalls.map((row) => {
                    const assignedNames = Array.isArray(row.engineersAssigned) && row.engineersAssigned.length > 0
                      ? row.engineersAssigned.map((e) => e.engineerName || e.employeeName).filter(Boolean).join(', ')
                      : '';
                    return (
                      <TableRow key={row.callId || row._id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                        <TableCell component="th" scope="row" sx={{ fontWeight: 'bold' }}>
                          <Link to={`/v2/call-master/details?id=${encodeURIComponent(row.callId)}`} style={{ textDecoration: 'none', color: '#1a2b4a' }}>
                            #{row.callId}
                          </Link>
                        </TableCell>
                        <TableCell>{row.customerName}</TableCell>
                        <TableCell>{row.category}</TableCell>
                        <TableCell>
                          {assignedNames ? (
                            <Typography variant="body2">{assignedNames}</Typography>
                          ) : (
                            <Chip
                              label="Unassigned"
                              size="small"
                              color="error"
                              variant="outlined"
                              onClick={() => navigate(`/v2/call-master/assign?callId=${encodeURIComponent(row.callId)}`)}
                              sx={{ cursor: 'pointer' }}
                            />
                          )}
                        </TableCell>
                        <TableCell>{formatDate(row.createdAt)}</TableCell>
                        <TableCell>
                          <StatusBadge status={row.status} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {recentCalls.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        No pending calls currently.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        {/* Real Operational System Alerts */}
        <Grid item xs={12} md={4.5}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', height: '100%', minHeight: 300 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
              <Typography variant="h6" fontWeight="bold">
                System Alerts
              </Typography>
              <Chip
                label={alertsList.length > 0 ? `${alertsList.length} Active` : 'All Clear'}
                color={alertsList.length > 0 ? 'warning' : 'success'}
                size="small"
                sx={{ fontWeight: 'bold' }}
              />
            </Box>

            {alertsList.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
                <CheckCircleIcon color="success" sx={{ fontSize: 48, mb: 1, opacity: 0.8 }} />
                <Typography variant="subtitle1" fontWeight="medium" color="text.primary">
                  Everything looks good!
                </Typography>
                <Typography variant="body2">
                  No unassigned calls, pending office repairs, or stock warnings right now.
                </Typography>
              </Box>
            ) : (
              <Stack spacing={1.5}>
                {alertsList.map((alert) => {
                  const meta = getSeverityMeta(alert.severity);
                  return (
                    <Box
                      key={alert.id}
                      onClick={() => setSelectedAlert(alert)}
                      sx={{
                        p: 1.75,
                        backgroundColor: meta.bg,
                        border: '1px solid',
                        borderColor: meta.border,
                        borderRadius: 1.5,
                        cursor: 'pointer',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                        '&:hover': {
                          transform: 'translateX(3px)',
                          boxShadow: 2
                        }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {meta.icon}
                          <Typography variant="body2" fontWeight="bold" color={meta.textColor}>
                            {alert.title}
                          </Typography>
                        </Box>
                        <Chip label={alert.count} size="small" color={meta.chipColor} sx={{ fontWeight: 'bold', height: 22 }} />
                      </Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {alert.description}
                      </Typography>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Alert Details Dialog */}
      <Dialog
        open={Boolean(selectedAlert)}
        onClose={() => setSelectedAlert(null)}
        maxWidth="sm"
        fullWidth
      >
        {selectedAlert && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {getSeverityMeta(selectedAlert.severity).icon}
                <Typography variant="h6" fontWeight="bold">
                  {selectedAlert.title}
                </Typography>
              </Box>
              <Chip
                label={`${selectedAlert.count} item${selectedAlert.count > 1 ? 's' : ''}`}
                color={getSeverityMeta(selectedAlert.severity).chipColor}
                size="small"
              />
            </DialogTitle>
            <DialogContent dividers>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {selectedAlert.description}
              </Typography>
              {Array.isArray(selectedAlert.items) && selectedAlert.items.length > 0 ? (
                <List disablePadding>
                  {selectedAlert.items.map((item, idx) => (
                    <React.Fragment key={idx}>
                      {idx > 0 && <Divider />}
                      <ListItem
                        sx={{ px: 0 }}
                        secondaryAction={
                          item.link && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                setSelectedAlert(null);
                                navigate(item.link);
                              }}
                            >
                              {item.linkLabel || 'Open'}
                            </Button>
                          )
                        }
                      >
                        <ListItemText
                          primary={item.primary}
                          secondary={
                            <>
                              {item.secondary}
                              {item.date ? ` • ${formatDate(item.date)}` : ''}
                            </>
                          }
                          sx={{ pr: 10 }}
                        />
                      </ListItem>
                    </React.Fragment>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Open the module page to inspect all items.
                </Typography>
              )}
              {selectedAlert.count > (selectedAlert.items?.length || 0) && (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                  Showing top {selectedAlert.items.length} of {selectedAlert.count} items.
                </Typography>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelectedAlert(null)}>Close</Button>
              {selectedAlert.route && (
                <Button
                  variant="contained"
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => {
                    const target = selectedAlert.route;
                    setSelectedAlert(null);
                    navigate(target);
                  }}
                >
                  {selectedAlert.routeLabel || 'Go to Page'}
                </Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default DashboardHome;
