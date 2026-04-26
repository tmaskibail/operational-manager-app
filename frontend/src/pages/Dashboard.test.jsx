import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Dashboard from './Dashboard';
import axios from 'axios';
import { ThemeProvider } from '@mui/material';
import { darkTheme } from '../components/common/theme';

// Mock axios
vi.mock('axios');

const renderWithTheme = (ui) => {
  return render(
    <ThemeProvider theme={darkTheme}>
      {ui}
    </ThemeProvider>
  );
};

describe('Dashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock user info and multiple APIs for different tables
    axios.get.mockImplementation((url) => {
      if (url.includes('/api/user/me')) {
        return Promise.resolve({ data: { id: 'U123', first_name: 'Test', last_name: 'User' } });
      }
      if (url.includes('/api/anomalies')) {
        return Promise.resolve({ data: { dates: ['2026-04-25'], data: [] } });
      }
      if (url.includes('/api/copy-forward-filters')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/api/financial-anomalies')) {
        return Promise.resolve({ data: { data: [], meta: { totalRowCount: 0 } } });
      }
      if (url.includes('/api/anomaly-configs')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/api/materiality-configs')) {
        return Promise.resolve({ data: { data: [], meta: { totalRowCount: 0 } } });
      }
      return Promise.reject(new Error('not found'));
    });
  });

  it('renders the main dashboard title', async () => {
    renderWithTheme(<Dashboard />);
    expect(screen.getByText(/Operational Manager/i)).toBeInTheDocument();
  });

  it('shows the Report menu by default', async () => {
    renderWithTheme(<Dashboard />);
    // Check for Report section headers (Summary, T-1, T-2)
    await waitFor(() => {
      expect(screen.getByText(/Anomaly Detection Summary/i)).toBeInTheDocument();
      expect(screen.getByText(/T-1 Breaks/i)).toBeInTheDocument();
      expect(screen.getByText(/T-2 Breaks/i)).toBeInTheDocument();
    });
  });

  it('switches to Configuration menu when clicked', async () => {
    renderWithTheme(<Dashboard />);
    
    const configMenu = screen.getByRole('button', { name: /Configuration/i });
    fireEvent.click(configMenu);

    await waitFor(() => {
      // Configuration section headers
      expect(screen.getByText(/Monitoring & Anomaly Detection/i)).toBeInTheDocument();
      expect(screen.getByText(/Filter Propagation & Copy Forward/i)).toBeInTheDocument();
      // Ensure report headers are gone
      expect(screen.queryByText(/Anomaly Detection Summary/i)).not.toBeInTheDocument();
    });
  });

  it('displays user information fetched from the backend', async () => {
    renderWithTheme(<Dashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Test User/i)).toBeInTheDocument();
      expect(screen.getByText(/U123/i)).toBeInTheDocument();
    });
  });
});
