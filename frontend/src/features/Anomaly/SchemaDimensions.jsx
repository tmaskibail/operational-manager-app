import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider, Tooltip, IconButton, Button, Chip } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import { sharedTableProps } from '../../components/common/tableProps';
import DimensionModal from './DimensionModal';

function SchemaDimensions({ userId }) {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rowCount, setRowCount] = useState(0);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`/api/schema-dimensions?page=${pagination.pageIndex + 1}&size=${pagination.pageSize}`);
      setData(response.data.data);
      setRowCount(response.data.meta.totalRowCount);
    } catch (error) {
      console.error('Error fetching schema dimensions:', error);
    } finally {
      setIsLoading(false);
    }
  }, [pagination.pageIndex, pagination.pageSize]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleEdit = (row) => {
    setCurrentRecord(row);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setCurrentRecord(null);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    setIsModalOpen(false);
    fetchData();
  };

  const columns = useMemo(() => [
    { accessorKey: 'schema_name', header: 'Schema Name', size: 200 },
    { 
      accessorKey: 'dimensions', 
      header: 'Dimensions', 
      size: 350,
      Cell: ({ cell }) => (
        <Box sx={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {cell.getValue()?.map(dim => (
            <Chip 
              key={dim} 
              label={dim} 
              size="small" 
              sx={{ backgroundColor: '#1e293b', color: '#3b82f6', fontSize: '11px', height: '20px' }} 
            />
          ))}
        </Box>
      )
    },
    { 
      accessorKey: 'is_active', 
      header: 'Is Active', 
      size: 100,
      Cell: ({ cell }) => cell.getValue() 
        ? <Typography variant="body2" sx={{ color: '#10b981', fontWeight: 600 }}>✓ Yes</Typography>
        : <Typography variant="body2" sx={{ color: '#64748b' }}>✗ No</Typography>,
    },
    { accessorKey: 'created_by', header: 'Created By', size: 120 },
    { accessorKey: 'create_timestamp', header: 'Create Timestamp', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
    { accessorKey: 'updated_by', header: 'Updated By', size: 120 },
    { accessorKey: 'update_timestamp', header: 'Update Timestamp', size: 180, Cell: ({ cell }) => cell.getValue() ? new Date(cell.getValue()).toLocaleString() : '' },
  ], []);

  return (
    <>
      <Paper elevation={0} sx={{ border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#12122a', mt: 4 }}>
        <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ fontSize: '14px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Schema Dimension Definitions</Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreate}
            sx={{ backgroundColor: '#3b82f6', '&:hover': { backgroundColor: '#2563eb' }, textTransform: 'none', borderRadius: '8px', px: 3, fontWeight: 600 }}
          >
            Define Dimensions
          </Button>
        </Box>
        <Divider sx={{ borderColor: '#1e293b' }} />
        <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
          <MaterialReactTable 
            columns={columns}
            data={data}
            enableRowActions={true}
            positionActionsColumn="last"
            renderRowActions={({ row }) => (
              <Tooltip title="Edit Dimensions">
                <IconButton onClick={() => handleEdit(row.original)} size="small" sx={{ color: '#3b82f6' }}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            manualPagination={true}
            onPaginationChange={setPagination}
            rowCount={rowCount}
            state={{ isLoading, pagination }}
            {...sharedTableProps}
            initialState={{ density: 'compact' }}
          />
        </Box>
      </Paper>
      {isModalOpen && (
        <DimensionModal 
          record={currentRecord} 
          onSave={handleSave} 
          onClose={() => setIsModalOpen(false)} 
          userId={userId}
        />
      )}
    </>
  );
}

export default SchemaDimensions;
