import { useState, useEffect } from 'react';
import axios from 'axios';

function ChipInput({ label, values, onChange }) {
  const [inputValue, setInputValue] = useState('');

  const handleKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      const newValue = inputValue.trim().replace(/,$/, '');
      if (newValue && !values.includes(newValue)) {
        onChange([...values, newValue]);
      }
      setInputValue('');
    }
    if (e.key === 'Backspace' && !inputValue && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div style={{ marginBottom: '10px' }}>
      <label style={{ color: '#888', fontSize: '10px', display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        {label}{values.length === 0 && <span style={{ color: '#444', fontWeight: 'normal' }}> (empty = not filtered)</span>}
      </label>
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center',
        background: '#0d0d1a',
        border: `1px solid ${values.length > 0 ? '#3a3a5e' : '#2d2d4e'}`,
        borderRadius: '3px', padding: '4px 6px', minHeight: '32px',
      }}>
        {values.map(val => (
          <span key={val} style={{ background: '#1a3a5c', color: '#7eb8f7', padding: '2px 6px', borderRadius: '3px', fontSize: '11px' }}>
            {val}
            <span
              onClick={() => onChange(values.filter(v => v !== val))}
              style={{ marginLeft: '4px', opacity: 0.6, cursor: 'pointer' }}
            >✕</span>
          </span>
        ))}
        <input
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={values.length === 0 ? 'type + Enter to add...' : 'add...'}
          style={{ background: 'transparent', border: 'none', color: '#ccc', fontSize: '11px', outline: 'none', minWidth: '80px', flex: 1 }}
        />
      </div>
    </div>
  );
}

function FilterModal({ record, onSave, onClose }) {
  const [fields, setFields] = useState([]);
  const [chipValues, setChipValues] = useState({});
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axios.get('/api/filter-fields')
      .then(response => {
        const fieldNames = response.data.fields;
        setFields(fieldNames);

        const initial = {};
        fieldNames.forEach(f => { initial[f] = []; });

        if (record) {
          try {
            const parsed = JSON.parse(record.filter);
            fieldNames.forEach(f => {
              const val = parsed[f];
              if (Array.isArray(val)) initial[f] = val;
              else if (val !== undefined) initial[f] = [String(val)];
            });
            setIsActive(record.is_active);
          } catch {
            // leave initial empty
          }
        }

        setChipValues(initial);
      })
      .catch(() => setError('Failed to load filter fields'));
  }, [record]);

  const buildFilterDict = () => {
    const dict = {};
    Object.entries(chipValues).forEach(([key, values]) => {
      if (values.length > 0) dict[key] = values;
    });
    return dict;
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = { filter: buildFilterDict(), is_active: isActive };
      if (record) {
        await axios.put(`/api/copy-forward-filters/${record.id}`, payload);
      } else {
        await axios.post('/api/copy-forward-filters', payload);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.detail || 'Save failed. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div style={{
        background: '#12122a', border: '1px solid #3a3a5e', borderRadius: '6px',
        padding: '20px', width: '420px', maxHeight: '80vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, color: '#ccc', fontSize: '14px' }}>
            {record ? 'Edit Filter' : 'Create Filter'}
          </h3>
          <span onClick={onClose} style={{ color: '#666', fontSize: '18px', cursor: 'pointer', lineHeight: 1 }}>✕</span>
        </div>

        <div style={{ marginBottom: '14px' }}>
          <label style={{ color: '#aaa', fontSize: '10px', display: 'block', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Status</label>
          <select
            value={isActive ? 'active' : 'inactive'}
            onChange={e => setIsActive(e.target.value === 'active')}
            style={{ width: '100%', background: '#0d0d1a', border: '1px solid #3a3a5e', color: '#ccc', padding: '6px 8px', borderRadius: '3px', fontSize: '12px', boxSizing: 'border-box' }}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div style={{ borderTop: '1px solid #2d2d4e', paddingTop: '10px', marginBottom: '10px', color: '#555', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Filter Criteria — type a value and press Enter
        </div>

        {fields.map(field => (
          <ChipInput
            key={field}
            label={field}
            values={chipValues[field] || []}
            onChange={vals => setChipValues(prev => ({ ...prev, [field]: vals }))}
          />
        ))}

        <div style={{ background: '#0d0d1a', border: '1px solid #2d2d4e', borderRadius: '3px', padding: '8px', marginBottom: '14px' }}>
          <div style={{ color: '#555', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>JSON Preview</div>
          <div style={{ color: '#7eb8f7', fontSize: '11px', fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {JSON.stringify(buildFilterDict())}
          </div>
        </div>

        {error && (
          <div style={{ color: '#f44336', fontSize: '11px', marginBottom: '10px' }}>{error}</div>
        )}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{ background: 'transparent', color: '#aaa', border: '1px solid #3a3a5e', padding: '5px 14px', borderRadius: '3px', fontSize: '12px', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            style={{ background: saving ? '#1a2a4a' : '#2563eb', color: 'white', border: 'none', padding: '5px 14px', borderRadius: '3px', fontSize: '12px', cursor: saving ? 'not-allowed' : 'pointer' }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default FilterModal;
