// frontend/src/CopyForwardFilters.jsx
import { useState, useEffect } from 'react';
import axios from 'axios';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

function FilterTagsRenderer({ value, data }) {
  if (value == null || data == null) return null;
  try {
    const filter = JSON.parse(value);
    if (filter === null || typeof filter !== 'object' || Array.isArray(filter)) {
      return <span>{value}</span>;
    }
    const tagStyle = data.is_active
      ? { background: '#1a3a5c', color: '#7eb8f7' }
      : { background: '#3a1e1e', color: '#f08080' };

    return (
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 0' }}>
        {Object.entries(filter).map(([key, val]) => (
          <span
            key={key}
            style={{ ...tagStyle, padding: '2px 6px', borderRadius: '3px', fontSize: '11px' }}
          >
            {key}: {Array.isArray(val) ? val.join(', ') : (typeof val === 'object' && val !== null ? JSON.stringify(val) : val)}
          </span>
        ))}
      </div>
    );
  } catch {
    return <span>{value}</span>;
  }
}

function ActiveRenderer({ value }) {
  return value
    ? <span style={{ color: '#4caf50', fontWeight: 600 }}>✓ Yes</span>
    : <span style={{ color: '#f44336' }}>✗ No</span>;
}

const columnDefs = [
  { field: 'id', headerName: 'ID', width: 280 },
  { field: 'filter', headerName: 'Filter', flex: 1, cellRenderer: FilterTagsRenderer },
  { field: 'is_active', headerName: 'Active', width: 90, cellRenderer: ActiveRenderer },
  { field: 'created_by', headerName: 'Created By', width: 120 },
  { field: 'create_ts', headerName: 'Created', width: 170 },
  { field: 'updated_by', headerName: 'Updated By', width: 120 },
  { field: 'update_ts', headerName: 'Updated', width: 170 },
];

function CopyForwardFilters() {
  const [rowData, setRowData] = useState([]);

  useEffect(() => {
    axios.get('/api/copy-forward-filters')
      .then(response => setRowData(response.data))
      .catch(error => console.error('Error fetching copy-forward filters:', error));
  }, []);

  const getRowStyle = (params) => {
    if (!params.data?.is_active) return { opacity: 0.65 };
    return null;
  };

  return (
    <div style={{ marginTop: '32px' }}>
      <h2>Copy Forward Filters</h2>
      <div className="ag-theme-alpine" style={{ height: 300, width: '100%' }}>
        <AgGridReact
          rowData={rowData}
          columnDefs={columnDefs}
          rowHeight={52}
          getRowStyle={getRowStyle}
        />
      </div>
    </div>
  );
}

export default CopyForwardFilters;
