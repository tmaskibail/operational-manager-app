import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

function App() {
  const [rowData, setRowData] = useState([]);

  // Define columns for AG Grid
  const columnDefs = [
    { field: 'id', headerName: 'ID' },
    { field: 'name', headerName: 'Name' },
    { field: 'status', headerName: 'Status' }
  ];

  useEffect(() => {
    // Fetch data from the Python backend
    axios.get('/api/data')
      .then(response => setRowData(response.data))
      .catch(error => console.error("Error fetching data:", error));
  }, []);

  return (
    <div className="ag-theme-alpine" style={{ height: 400, width: 600 }}>
      <h2>Databricks Dashboard</h2>
      <AgGridReact 
          rowData={rowData} 
          columnDefs={columnDefs} 
      />
    </div>
  );
}

export default App;
