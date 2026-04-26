import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider } from '@mui/material';
import { sharedTableProps } from '../../components/common/tableProps';

function AnomalyDetectionSummary() {
  const [anomalyRowData, setAnomalyRowData] = useState([]);
  const [anomalyDates, setAnomalyDates] = useState([]);
  const [isAnomalyLoading, setIsAnomalyLoading] = useState(true);

  const fetchAnomalies = useCallback(async () => {
    setIsAnomalyLoading(true);
    try {
      const resp = await axios.get('/api/anomalies');
      setAnomalyRowData(resp.data.data);
      setAnomalyDates(resp.data.dates);
    } catch (err) {
      console.error('Error fetching anomalies:', err);
    } finally {
      setIsAnomalyLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnomalies();
  }, [fetchAnomalies]);

  const anomalyColumns = useMemo(() => {
    if (anomalyDates.length === 0) return [];
    return [
      { accessorKey: 'schema', header: 'Schema', size: 150 },
      {
        header: 'Status (Last 7 Days)',
        id: 'status-group',
        columns: anomalyDates.map((date, index) => ({
          accessorKey: `statuses.d${index + 1}`,
          header: date,
          size: 150,
          Cell: ({ cell }) => {
            const val = cell.getValue() || 'N/A';
            let color = '#64748b';
            if (val.startsWith('Major Anomalies')) color = '#ef4444';
            if (val.startsWith('Minor Anomalies')) color = '#f59e0b';
            if (val.startsWith('No Anomalies')) color = '#10b981';
            return <Box sx={{ color, fontWeight: 600, fontSize: '12px', textAlign: 'left' }}>{val}</Box>;
          },
        })),
      },
      {
        accessorKey: 'description',
        header: 'Description',
        size: 400,
        Cell: ({ cell }) => (
          <Typography variant="body2" sx={{ fontSize: '13px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.5, py: 1 }}>
            {cell.getValue()}
          </Typography>
        ),
      },
    ];
  }, [anomalyDates]);

  return (
    <Paper elevation={0} sx={{ border: '1px solid #1e293b', borderRadius: '12px', mb: 4, overflow: 'hidden', backgroundColor: '#12122a' }}>
      <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontSize: '15px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Anomaly Detection Summary</Typography>
      </Box>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
        <MaterialReactTable 
          columns={anomalyColumns} 
          data={anomalyRowData} 
          enableColumnActions={true}
          enableGlobalFilter={true}
          enablePagination={true}
          enableDensityToggle={true}
          initialState={{ density: 'compact', pagination: { pageSize: 5, pageIndex: 0 } }}
          state={{ isLoading: isAnomalyLoading }}
          {...sharedTableProps}
        />
      </Box>
    </Paper>
  );
}

export default AnomalyDetectionSummary;
