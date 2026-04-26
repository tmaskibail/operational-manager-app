export const sharedTableProps = {
  muiTablePaperProps: {
    sx: {
      backgroundColor: 'transparent',
      border: 'none',
      boxShadow: 'none',
    },
  },
  muiTableContainerProps: {
    sx: {
      backgroundColor: 'transparent',
    },
  },
  muiTopToolbarProps: {
    sx: {
      backgroundColor: 'transparent',
    },
  },
  muiBottomToolbarProps: {
    sx: {
      backgroundColor: 'transparent',
    },
  },
  muiTableHeadCellProps: {
    sx: {
      textAlign: 'left',
      fontSize: '13px',
      backgroundColor: '#1a1a2e',
      color: '#f3f4f6',
      '& .Mui-TableHeadCell-Content': { justifyContent: 'flex-start' },
    },
  },
  muiTableBodyCellProps: {
    sx: {
      color: '#f3f4f6',
      fontSize: '13px',
      backgroundColor: 'transparent',
    },
  },
  muiTableBodyRowProps: {
    sx: {
      backgroundColor: 'transparent',
      '&:hover': {
        backgroundColor: 'rgba(255, 255, 255, 0.05) !important',
      },
    },
  },
};
