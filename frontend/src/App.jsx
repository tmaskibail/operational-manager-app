import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import CopyForwardFilters from './CopyForwardFilters';

function App() {
  const [rowData, setRowData] = useState([]);

  const columnDefs = [
    { field: 'id', headerName: 'ID' },
    { field: 'name', headerName: 'Name' },
    { field: 'status', headerName: 'Status' },
  ];

  useEffect(() => {
    axios.get('/api/data')
      .then(response => setRowData(response.data))
      .catch(error => console.error("Error fetching data:", error));
  }, []);

  return (
    <div style={{ padding: '16px' }}>
      <div className="ag-theme-alpine" style={{ height: 200, width: 600 }}>
        <h2>Databricks Dashboard</h2>
        <AgGridReact rowData={rowData} columnDefs={columnDefs} />
      </div>
      <CopyForwardFilters />
    </div>
  );
}

export default App;
