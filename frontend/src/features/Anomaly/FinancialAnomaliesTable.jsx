import { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { MaterialReactTable } from 'material-react-table';
import { Box, Typography, Paper, Divider } from '@mui/material';
import { sharedTableProps } from '../../components/common/tableProps';

function FinancialAnomaliesTable({ title, targetDate }) {
  const [data, setData] = useState([]);
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);
  const [rowCount, setRowCount] = useState(0);

  const [columnFilters, setColumnFilters] = useState([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const fetchData = useCallback(async () => {
    if (!data.length) {
      setIsLoading(true);
    } else {
      setIsRefetching(true);
    }

    try {
      const url = new URL('/api/financial-anomalies', window.location.origin);
      url.searchParams.set('page', `${pagination.pageIndex + 1}`);
      url.searchParams.set('size', `${pagination.pageSize}`);
      url.searchParams.set('filters', JSON.stringify(columnFilters ?? []));
      url.searchParams.set('sorting', JSON.stringify(sorting ?? []));
      if (targetDate) {
        url.searchParams.set('breakDate', targetDate);
      }
      if (globalFilter) {
        url.searchParams.set('globalFilter', globalFilter);
      }

      const response = await axios.get(url.href);
      setData(response.data.data);
      setRowCount(response.data.meta.totalRowCount);
    } catch (error) {
      setIsError(true);
      console.error(error);
    }
    setIsError(false);
    setIsLoading(false);
    setIsRefetching(false);
  }, [columnFilters, globalFilter, pagination.pageIndex, pagination.pageSize, sorting, data.length, targetDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns = useMemo(
    () => {
      const renderValue = (val, isAnomaly) => (
        <Box sx={{ color: isAnomaly ? '#ef4444' : '#f3f4f6', fontWeight: isAnomaly ? 600 : 400, fontSize: '13px' }}>
          {val !== null && val !== undefined ? Number(val).toFixed(2) : ''}
        </Box>
      );

      return [
        { accessorKey: 'schema', header: 'Schema', size: 150 },
        { accessorKey: 't_2_break_type', header: 'Type', size: 120 },
        { accessorKey: 't_2_break_risk_factor', header: 'Risk Factor', size: 130 },
        { accessorKey: 'financial_hierarchy_l1', header: 'Hierarchy L1', size: 150 },
        { accessorKey: 'financial_hierarchy_l2', header: 'Hierarchy L2', size: 150 },
        { accessorKey: 'schema_dimension', header: 'Dimension', size: 130 },
        {
          accessorKey: 'current_value_m',
          header: 'Current (M)',
          size: 130,
          Cell: ({ cell, row }) => renderValue(cell.getValue(), Math.abs(row.original.t_2_break_abs_z_score) > 2.5),
        },
        {
          accessorKey: 'previous_value_m',
          header: 'Prev (M)',
          size: 130,
          Cell: ({ cell, row }) => renderValue(cell.getValue(), Math.abs(row.original.t_2_break_abs_z_score) > 2.5),
        },
        {
          accessorKey: 't_2_break_pct_diff',
          header: '% Diff',
          size: 120,
          Cell: ({ cell, row }) => renderValue(cell.getValue(), Math.abs(row.original.t_2_break_abs_z_score) > 2.5 || Math.abs(cell.getValue()) > 10),
        },
        {
          accessorKey: 't_2_break_abs_diff_m',
          header: 'Abs Diff (M)',
          size: 130,
          Cell: ({ cell, row }) => renderValue(cell.getValue(), Math.abs(row.original.t_2_break_abs_z_score) > 2.5 || Math.abs(cell.getValue()) > 50),
        },
        {
          accessorKey: 't_2_break_abs_z_score',
          header: 'Z-Score',
          size: 120,
          Cell: ({ cell }) => renderValue(cell.getValue(), Math.abs(cell.getValue()) > 2.5),
        },
      ];
    },
    []
  );

  return (
    <Paper 
      elevation={0} 
      sx={{ 
        border: '1px solid #1e293b', 
        borderRadius: '12px', 
        mb: 4,
        width: '100%',
        overflow: 'hidden',
        backgroundColor: '#12122a',
      }}
    >
      <Box sx={{ p: 2, backgroundColor: '#0f172a', display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontSize: '16px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>
          {title} {targetDate && <span style={{ color: '#3b82f6', marginLeft: '8px' }}>— {targetDate}</span>}
        </Typography>
      </Box>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <Box sx={{ p: 1, backgroundColor: 'transparent' }}>
        <MaterialReactTable 
          columns={columns}
          data={data}
          enableColumnActions={true}
          enableRowActions={false}
          enableTopToolbar={true}
          enableBottomToolbar={true}
          enableGlobalFilter={true}
          enableDensityToggle={true}
          enableFullScreenToggle={true}
          enableHiding={true}
          manualFiltering={true}
          manualPagination={true}
          manualSorting={true}
          onColumnFiltersChange={setColumnFilters}
          onGlobalFilterChange={setGlobalFilter}
          onPaginationChange={setPagination}
          onSortingChange={setSorting}
          rowCount={rowCount}
          state={{
            columnFilters,
            globalFilter,
            isLoading,
            pagination,
            sorting,
            showProgressBars: isRefetching,
          }}
          {...sharedTableProps}
          initialState={{ density: 'compact' }}
        />
      </Box>
    </Paper>
  );
}

export default FinancialAnomaliesTable;
