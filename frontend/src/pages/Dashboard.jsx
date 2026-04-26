import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { 
  Box, 
  Typography, 
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  AppBar,
  Toolbar,
  CssBaseline,
  Avatar,
  Tooltip
} from '@mui/material';
import AssessmentIcon from '@mui/icons-material/Assessment';
import SettingsIcon from '@mui/icons-material/Settings';
import DashboardIcon from '@mui/icons-material/Dashboard';
import StorageIcon from '@mui/icons-material/Storage';
import PsychologyIcon from '@mui/icons-material/Psychology';

import AnomalyDetectionSummary from '../features/Anomaly/AnomalyDetectionSummary';
import FinancialAnomaliesTable from '../features/Anomaly/FinancialAnomaliesTable';
import StatisticalRuleSets from '../features/Anomaly/StatisticalRuleSets';
import SchemaMaterialityConfigurations from '../features/Anomaly/SchemaMaterialityConfigurations';
import SchemaDimensions from '../features/Anomaly/SchemaDimensions';
import PropagationConfiguration from '../features/CopyForward/PropagationConfiguration';

const drawerWidth = 240;

function Dashboard() {
  const [activeMenu, setActiveMenu] = useState('Report');
  const [user, setUser] = useState({ id: '', first_name: '', last_name: '' });

  const fetchUser = useCallback(async () => {
    try {
      const resp = await axios.get('/api/user/me');
      setUser(resp.data);
    } catch (err) {
      console.error('Error fetching user:', err);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const tMinus1 = useMemo(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);

  const tMinus2 = useMemo(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 2);
    return d.toISOString().split('T')[0];
  }, []);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar sx={{ minHeight: '64px' }}>
          <DashboardIcon sx={{ mr: 2, color: '#3b82f6' }} />
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            Operational Manager
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" sx={{ color: '#94a3b8', fontStyle: 'italic', display: { xs: 'none', md: 'block' } }}>
              Data Integrity & Governance
            </Typography>
            <Divider orientation="vertical" flexItem sx={{ borderColor: '#1e293b', height: '24px', alignSelf: 'center', mx: 1 }} />
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="body2" sx={{ color: '#f3f4f6', fontWeight: 600, lineHeight: 1.2 }}>
                {user.first_name} {user.last_name}
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748b', fontSize: '10px' }}>
                {user.id}
              </Typography>
            </Box>
            <Tooltip title={`Logged in as ${user.first_name}`}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', border: '1px solid #3b82f6', fontSize: '14px', fontWeight: 700 }}>
                {user.first_name?.[0]}{user.last_name?.[0]}
              </Avatar>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>
      <Drawer variant="permanent" sx={{ width: drawerWidth, flexShrink: 0, [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box', pt: '64px' } }}>
        <Box sx={{ overflow: 'auto', py: 2 }}>
          <List>
            {[
              { text: 'Report', icon: <AssessmentIcon /> },
              { text: 'Configuration', icon: <SettingsIcon /> },
            ].map((item) => (
              <ListItem key={item.text} disablePadding>
                <ListItemButton selected={activeMenu === item.text} onClick={() => setActiveMenu(item.text)} sx={{ mx: 1, borderRadius: '8px', mb: 0.5, '&.Mui-selected': { backgroundColor: 'rgba(59, 130, 246, 0.15)', '&:hover': { backgroundColor: 'rgba(59, 130, 246, 0.25)' } } }}>
                  <ListItemIcon sx={{ color: activeMenu === item.text ? '#3b82f6' : '#64748b', minWidth: '40px' }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.text} primaryTypographyProps={{ fontWeight: activeMenu === item.text ? 700 : 500 }} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 4, pt: '88px', backgroundColor: '#0a0a16' }}>
        <Box sx={{ width: '100%', maxWidth: '2400px', margin: '0 auto' }}>
          {activeMenu === 'Report' ? (
            <Box>
              <AnomalyDetectionSummary />
              <FinancialAnomaliesTable title="T-1 Breaks" targetDate={tMinus1} />
              <FinancialAnomaliesTable title="T-2 Breaks" targetDate={tMinus2} />
            </Box>
          ) : (
            <Box>
              {/* Section 1: Monitoring & Anomaly Detection */}
              <Box sx={{ mb: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                  <PsychologyIcon sx={{ color: '#3b82f6' }} />
                  <Typography variant="h5" sx={{ color: '#f3f4f6', fontWeight: 700, fontSize: '20px' }}>
                    Monitoring & Anomaly Detection
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ color: '#94a3b8', mb: 3, ml: 5.5 }}>
                  Define statistical thresholds, Z-Score bounds, and schema-specific materiality levels.
                </Typography>
                <StatisticalRuleSets />
                <SchemaMaterialityConfigurations userId={user.id} />
                <SchemaDimensions userId={user.id} />
              </Box>

              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                  <StorageIcon sx={{ color: '#10b981' }} />
                  <Typography variant="h5" sx={{ color: '#f3f4f6', fontWeight: 700, fontSize: '20px' }}>
                    Filter Propagation & Copy Forward
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ color: '#94a3b8', mb: 3, ml: 5.5 }}>
                  Manage automated rule-based distribution of filter criteria across downstream reporting schemas.
                </Typography>
                <PropagationConfiguration userId={user.id} />
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

export default Dashboard;
