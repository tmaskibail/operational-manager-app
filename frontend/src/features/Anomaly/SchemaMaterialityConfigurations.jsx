import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider, Tooltip, IconButton } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { sharedTableProps } from '../../components/common/tableProps';
import MaterialityModal from './MaterialityModal';

function SchemaMaterialityConfigurations({ userId }) {
  const [materialityConfigs, setMaterialityConfigs] = useState([]);
  const [isMaterialityLoading, setIsMaterialityLoading] = useState(true);
  const [materialityRowCount, setMaterialityRowCount] = useState(0);
  const [materialityPagination, setMaterialityPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [isMaterialityModalOpen, setIsMaterialityModalOpen] = useState(false);
  const [currentMateriality, setCurrentMateriality] = useState(null);

  const fetchMaterialityConfigs = useCallback(async () => {
    setIsMaterialityLoading(true);
    try {
      const response = await axios.get(`/api/materiality-configs?page=${materialityPagination.pageIndex + 1}&size=${materialityPagination.pageSize}`);
      setMaterialityConfigs(response.data.data);
      setMaterialityRowCount(response.data.meta.totalRowCount);
    } catch (error) {
      console.error('Error fetching materiality configs:', error);
    } finally {
      setIsMaterialityLoading(false);
    }
  }, [materialityPagination.pageIndex, materialityPagination.pageSize]);

  useEffect(() => {
    fetchMaterialityConfigs();
  }, [fetchMaterialityConfigs]);

  const handleMaterialityEdit = (data) => {
    setCurrentMateriality(data);
    setIsMaterialityModalOpen(true);
  };

  const handleMaterialitySave = () => {
    setIsMaterialityModalOpen(false);
    fetchMaterialityConfigs();
  };

  const materialityColumns = useMemo(() => [
    { accessorKey: 'schema', header: 'Schema', size: 150 },
    { accessorKey: 'risk_factor', header: 'Risk Factor', size: 150 },
    { accessorKey: 'materiality_threshold_usd', header: 'Materiality Threshold (USD)', size: 200,
      Cell: ({ cell }) => (
        <Typography variant="body2" sx={{ fontWeight: 600, color: '#3b82f6' }}>
          ${Number(cell.getValue()).toLocaleString()}
        </Typography>
      )
    },
    { accessorKey: 'is_active', header: 'Is Active', size: 100,
      Cell: ({ cell }) => cell.getValue() 
        ? <Typography variant="body2" sx={{ color: '#10b981', fontWeight: 600 }}>✓ Active</Typography>
        : <Typography variant="body2" sx={{ color: '#64748b' }}>✗ Inactive</Typography>,
    },
    { accessorKey: 'created_by', header: 'Created By', size: 120 },
    { accessorKey: 'create_timestamp', header: 'Create Timestamp', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
    { accessorKey: 'updated_by', header: 'Updated By', size: 120 },
    { accessorKey: 'update_timestamp', header: 'Update Timestamp', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
  ], []);

  return (
    <>
      <Paper elevation={0} sx={{ border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#12122a' }}>
        <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Schema Materiality Configurations</Typography>
        </Box>
        <Divider sx={{ borderColor: '#1e293b' }} />
        <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
          <MaterialReactTable 
            columns={materialityColumns}
            data={materialityConfigs}
            enableRowActions={true}
            positionActionsColumn="last"
            renderRowActions={({ row }) => (
              <Tooltip title="Edit Materiality">
                <IconButton onClick={() => handleMaterialityEdit(row.original)} size="small" sx={{ color: '#3b82f6' }}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            manualPagination={true}
            onPaginationChange={setMaterialityPagination}
            rowCount={materialityRowCount}
            state={{ isLoading: isMaterialityLoading, pagination: materialityPagination }}
            {...sharedTableProps}
            initialState={{ density: 'compact' }}
          />
        </Box>
      </Paper>
      {isMaterialityModalOpen && (
        <MaterialityModal 
          record={currentMateriality} 
          onSave={handleMaterialitySave} 
          onClose={() => setIsMaterialityModalOpen(false)} 
          userId={userId}
        />
      )}
    </>
  );
}

export default SchemaMaterialityConfigurations;
