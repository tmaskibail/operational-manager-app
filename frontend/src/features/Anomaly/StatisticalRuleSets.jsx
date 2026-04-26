import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider } from '@mui/material';
import { sharedTableProps } from '../../components/common/tableProps';

function StatisticalRuleSets() {
  const [anomalyConfigs, setAnomalyConfigs] = useState([]);
  const [isConfigLoading, setIsConfigLoading] = useState(true);

  const fetchAnomalyConfigs = useCallback(async () => {
    setIsConfigLoading(true);
    try {
      const response = await axios.get('/api/anomaly-configs');
      setAnomalyConfigs(response.data);
    } catch (error) {
      console.error('Error fetching anomaly configs:', error);
    } finally {
      setIsConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnomalyConfigs();
  }, [fetchAnomalyConfigs]);

  const anomalyConfigColumns = useMemo(() => [
    { accessorKey: 'severity_level', header: 'Severity Level', size: 140, 
      Cell: ({ cell }) => {
        const val = cell.getValue();
        let color = '#3b82f6';
        if (val === 'Critical') color = '#ef4444';
        if (val === 'High') color = '#f59e0b';
        return <Typography variant="body2" sx={{ color, fontWeight: 700 }}>{val}</Typography>;
      }
    },
    { accessorKey: 'z_score_lower_bound', header: 'Z Score Lower Bound', size: 160 },
    { accessorKey: 'z_score_upper_bound', header: 'Z Score Upper Bound', size: 160 },
    { accessorKey: 'condition', header: 'Condition', size: 150 },
    { accessorKey: 'is_active', header: 'Is Active', size: 100,
      Cell: ({ cell }) => cell.getValue() 
        ? <Typography variant="body2" sx={{ color: '#10b981', fontWeight: 600 }}>✓ Yes</Typography>
        : <Typography variant="body2" sx={{ color: '#64748b' }}>✗ No</Typography>,
    },
    { accessorKey: 'rule_description', header: 'Rule Description', size: 300 },
    { accessorKey: 'timestamp', header: 'Timestamp', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
    { accessorKey: 'id', header: 'Id', size: 250 },
  ], []);

  return (
    <Paper elevation={0} sx={{ border: '1px solid #1e293b', borderRadius: '12px', mb: 4, overflow: 'hidden', backgroundColor: '#12122a' }}>
      <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Statistical Rule Sets</Typography>
      </Box>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
        <MaterialReactTable 
          columns={anomalyConfigColumns} 
          data={anomalyConfigs} 
          enableColumnActions={true}
          enableGlobalFilter={true}
          enablePagination={true}
          initialState={{ density: 'compact', pagination: { pageSize: 10, pageIndex: 0 } }}
          state={{ isLoading: isConfigLoading }}
          {...sharedTableProps}
        />
      </Box>
    </Paper>
  );
}

export default StatisticalRuleSets;
