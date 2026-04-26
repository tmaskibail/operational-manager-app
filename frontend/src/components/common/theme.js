import { createTheme } from '@mui/material';

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#0a0a16',
      paper: '#12122a',
    },
    primary: {
      main: '#3b82f6',
    },
    secondary: {
      main: '#10b981',
    },
    text: {
      primary: '#f3f4f6',
      secondary: '#9ca3af',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    fontSize: 13,
    h6: {
      fontWeight: 700,
      letterSpacing: '0.5px',
    },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: '#12122a',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          backgroundColor: '#1a1a2e',
          color: '#f3f4f6',
          fontWeight: 600,
          fontSize: '13px',
        },
        body: {
          backgroundColor: 'transparent',
          color: '#f3f4f6',
          fontSize: '13px',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: '#0f172a',
          borderRight: '1px solid #1e293b',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: '#0f172a',
          borderBottom: '1px solid #1e293b',
          boxShadow: 'none',
        },
      },
    },
  },
});
