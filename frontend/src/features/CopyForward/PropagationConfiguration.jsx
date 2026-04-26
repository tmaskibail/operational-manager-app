import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider, Tooltip, IconButton, Button } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import { sharedTableProps } from '../../components/common/tableProps';
import FilterModal from './FilterModal';

function PropagationConfiguration({ userId }) {
  const [rowData, setRowData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentFilter, setCurrentFilter] = useState(null);

  const fetchFilters = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await axios.get('/api/copy-forward-filters');
      setRowData(response.data);
    } catch (error) {
      console.error('Error fetching copy-forward filters:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  const handleEdit = (data) => {
    setCurrentFilter(data);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setCurrentFilter(null);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    setIsModalOpen(false);
    fetchFilters();
  };

  const configColumns = useMemo(() => [
    { accessorKey: 'id', header: 'ID', size: 250 },
    {
      accessorKey: 'filter',
      header: 'Filter Configuration',
      size: 400,
      Cell: ({ cell, row }) => {
        const value = cell.getValue();
        if (!value) return null;
        const filter = typeof value === 'string' ? JSON.parse(value) : value;
        const isActive = row.original.is_active;
        const tagStyle = isActive ? { background: '#1e293b', color: '#3b82f6' } : { background: '#1e293b', color: '#94a3b8' };
        return (
          <Box sx={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 0' }}>
            {Object.entries(filter).map(([key, val]) => (
              <Box key={key} component="span" sx={{ ...tagStyle, padding: '2px 8px', borderRadius: '4px', fontSize: '11px', border: '1px solid #334155' }}>
                {key}: {Array.isArray(val) ? val.join(', ') : val}
              </Box>
            ))}
          </Box>
        );
      },
    },
    {
      accessorKey: 'is_active',
      header: 'Active',
      size: 100,
      Cell: ({ cell }) => cell.getValue() 
        ? <Typography variant="body2" sx={{ color: '#10b981', fontWeight: 600 }}>✓ Active</Typography>
        : <Typography variant="body2" sx={{ color: '#64748b' }}>✗ Inactive</Typography>,
    },
    { accessorKey: 'created_by', header: 'Created By', size: 120 },
    { accessorKey: 'create_ts', header: 'Created Date', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
    { accessorKey: 'updated_by', header: 'Updated By', size: 120 },
    { accessorKey: 'update_ts', header: 'Updated Date', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
  ], []);

  return (
    <>
      <Paper elevation={0} sx={{ border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#12122a' }}>
        <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Propagation Configuration</Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreate}
            sx={{ backgroundColor: '#10b981', '&:hover': { backgroundColor: '#059669' }, textTransform: 'none', borderRadius: '8px', px: 3, fontWeight: 600 }}
          >
            New Filter Rule
          </Button>
        </Box>
        <Divider sx={{ borderColor: '#1e293b' }} />
        <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
          <MaterialReactTable 
            columns={configColumns}
            data={rowData}
            enableRowActions={true}
            positionActionsColumn="last"
            renderRowActions={({ row }) => (
              <Tooltip title="Edit">
                <IconButton onClick={() => handleEdit(row.original)} size="small" sx={{ color: '#3b82f6' }}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            initialState={{ density: 'compact', pagination: { pageSize: 20, pageIndex: 0 } }}
            state={{ isLoading }}
            {...sharedTableProps}
          />
        </Box>
      </Paper>
      {isModalOpen && (
        <FilterModal 
          record={currentFilter} 
          onSave={handleSave} 
          onClose={() => setIsModalOpen(false)} 
          userId={userId}
        />
      )}
    </>
  );
}

export default PropagationConfiguration;
