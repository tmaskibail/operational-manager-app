import { ThemeProvider } from '@mui/material';
import { darkTheme } from './components/common/theme';
import Dashboard from './pages/Dashboard';

function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <Dashboard />
    </ThemeProvider>
  );
}

export default App;
