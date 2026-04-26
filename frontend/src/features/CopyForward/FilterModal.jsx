import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Box, 
  Button, 
  Dialog, 
  DialogActions, 
  DialogContent, 
  DialogTitle, 
  TextField, 
  MenuItem, 
  Typography,
  Divider,
  CircularProgress
} from '@mui/material';

function ChipInput({ label, values, onChange, onTypingChange }) {
  const [inputValue, setInputValue] = useState('');

  const handleKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      const newValue = inputValue.trim().replace(/,$/, '');
      if (newValue && !values.includes(newValue)) {
        onChange([...values, newValue]);
      }
      setInputValue('');
      if (onTypingChange) onTypingChange('');
    }
    if (e.key === 'Backspace' && !inputValue && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setInputValue(val);
    if (onTypingChange) onTypingChange(val);
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="caption" sx={{ color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 0.5, display: 'block' }}>
        {label} {values.length === 0 && <span style={{ color: '#475569', textTransform: 'none' }}>(empty = not filtered)</span>}
      </Typography>
      <Box sx={{
        display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center',
        background: '#0a0a16', border: '1px solid #1e293b', borderRadius: '6px', padding: '6px 8px', minHeight: '38px',
        '&:hover': { borderColor: '#3b82f6' }
      }}>
        {values.map(val => (
          <Box key={val} sx={{ background: '#1e293b', color: '#3b82f6', px: 1, py: 0.25, borderRadius: '4px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {val}
            <span onClick={() => onChange(values.filter(v => v !== val))} style={{ cursor: 'pointer', opacity: 0.7 }}>✕</span>
          </Box>
        ))}
        <input
          value={inputValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={values.length === 0 ? 'type + Enter to add...' : 'add...'}
          style={{ background: 'transparent', border: 'none', color: '#f3f4f6', fontSize: '13px', outline: 'none', flex: 1, minWidth: '100px' }}
        />
      </Box>
    </Box>
  );
}

function FilterModal({ record, onSave, onClose, userId }) {
  const [fields, setFields] = useState([]);
  const [chipValues, setChipValues] = useState({});
  const [typingValues, setTypingValues] = useState({});
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('/api/filter-fields')
      .then(response => {
        const fieldNames = response.data.fields;
        setFields(fieldNames);
        const initial = {};
        fieldNames.forEach(f => { initial[f] = []; });

        if (record) {
          try {
            const parsed = typeof record.filter === 'string' ? JSON.parse(record.filter) : record.filter;
            fieldNames.forEach(f => {
              const val = parsed[f];
              if (Array.isArray(val)) initial[f] = val;
              else if (val !== undefined) initial[f] = [String(val)];
            });
            setIsActive(record.is_active);
          } catch (e) {
            console.error("Error parsing filter:", e);
          }
        }
        setChipValues(initial);
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load filter fields');
        setLoading(false);
      });
  }, [record]);

  const buildFilterDict = (includeTyping = false) => {
    const dict = {};
    const allKeys = new Set([...Object.keys(chipValues), ...fields]);
    allKeys.forEach(f => {
      const values = chipValues[f] || [];
      const typing = typingValues[f];
      const combined = [...values];
      if (includeTyping && typing && typing.trim()) combined.push(typing.trim());
      if (combined.length > 0) dict[f] = combined;
    });
    return dict;
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = { 
        filter: buildFilterDict(true), 
        is_active: isActive,
        updated_by: userId || "system",
        created_by: userId || "system"
      };
      if (record) {
        await axios.put(`/api/copy-forward-filters/${record.id}`, payload);
      } else {
        await axios.post('/api/copy-forward-filters', payload);
      }
      onSave();
    } catch (err) {
      console.error('Save failed:', err);
      setError(err.response?.data?.detail || 'Save failed. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Dialog open={true} onClose={onClose} PaperProps={{ sx: { backgroundColor: '#12122a', backgroundImage: 'none', border: '1px solid #1e293b', borderRadius: '12px', width: '500px' } }}>
      <DialogTitle sx={{ p: 3, pb: 2 }}>
        <Typography variant="h6" sx={{ color: '#f3f4f6', fontSize: '18px', fontWeight: 700 }}>
          {record ? 'Edit Propagation Rule' : 'New Propagation Rule'}
        </Typography>
      </DialogTitle>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <DialogContent sx={{ p: 3 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress size={32} /></Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              select
              label="Rule Status"
              value={isActive}
              onChange={(e) => setIsActive(e.target.value)}
              fullWidth
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { color: '#f3f4f6', '& fieldset': { borderColor: '#334155' }, '&:hover fieldset': { borderColor: '#3b82f6' } }, '& .MuiInputLabel-root': { color: '#94a3b8' } }}
            >
              <MenuItem value={true}>Active</MenuItem>
              <MenuItem value={false}>Inactive</MenuItem>
            </TextField>
            
            <Box sx={{ mt: 1 }}>
              <Typography variant="caption" sx={{ color: '#475569', fontWeight: 700, textTransform: 'uppercase', mb: 2, display: 'block' }}>Criteria Configuration</Typography>
              {fields.map(field => (
                <ChipInput key={field} label={field} values={chipValues[field] || []} onChange={vals => setChipValues(prev => ({ ...prev, [field]: vals }))} onTypingChange={val => setTypingValues(prev => ({ ...prev, [field]: val }))} />
              ))}
            </Box>

            <Box sx={{ background: '#0a0a16', borderRadius: '8px', p: 2, border: '1px solid #1e293b' }}>
              <Typography variant="caption" sx={{ color: '#475569', fontWeight: 700, textTransform: 'uppercase', mb: 1, display: 'block' }}>Payload Preview</Typography>
              <Typography variant="code" sx={{ fontSize: '11px', color: '#3b82f6', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {JSON.stringify(buildFilterDict(true))}
              </Typography>
            </Box>
          </Box>
        )}
        {error && <Typography variant="caption" sx={{ color: '#ef4444', mt: 2, display: 'block' }}>{error}</Typography>}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <Button onClick={onClose} sx={{ color: '#94a3b8', textTransform: 'none' }}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={saving || loading} sx={{ backgroundColor: '#10b981', '&:hover': { backgroundColor: '#059669' }, textTransform: 'none', borderRadius: '8px', px: 3 }}>
          {saving ? 'Saving...' : 'Save Configuration'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default FilterModal;
