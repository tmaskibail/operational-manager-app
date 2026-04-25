import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import CopyForwardFilters from './CopyForwardFilters';

const appColumnDefs = [
  { field: 'id', headerName: 'ID' },
  { field: 'name', headerName: 'Name' },
  { field: 'status', headerName: 'Status' },
];

function App() {
  const [rowData, setRowData] = useState([]);

  useEffect(() => {
    axios.get('/api/data')
      .then(response => setRowData(response.data))
      .catch(error => console.error("Error fetching data:", error));
  }, []);

  return (
    <div style={{ padding: '16px' }}>
      <h2>Databricks Dashboard</h2>
      <div className="ag-theme-alpine" style={{ height: 200, width: 600 }}>
        <AgGridReact rowData={rowData} columnDefs={appColumnDefs} />
      </div>
      <CopyForwardFilters />
    </div>
  );
}

export default App;
