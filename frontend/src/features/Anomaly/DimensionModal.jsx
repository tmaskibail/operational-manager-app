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
  Autocomplete,
  Chip,
  CircularProgress
} from '@mui/material';

function DimensionModal({ record, onSave, onClose, userId }) {
  const [schemas, setSchemas] = useState([]);
  const [dimensionsOptions, setDimensionsOptions] = useState([]);
  const [schemaName, setSchemaName] = useState(record?.schema_name || null);
  const [selectedDimensions, setSelectedDimensions] = useState(record?.dimensions || []);
  const [isActive, setIsActive] = useState(record?.is_active ?? true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axios.get('/api/dimension-options')
      .then(resp => {
        setSchemas(resp.data.schemas);
        setDimensionsOptions(resp.data.dimensions);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load options:', err);
        setLoading(false);
      });
  }, []);

  const handleSubmit = async () => {
    if (!schemaName) return;
    setSaving(true);
    try {
      const payload = {
        schema_name: schemaName,
        dimensions: selectedDimensions,
        is_active: isActive,
        updated_by: userId || "system",
        created_by: userId || "system"
      };

      if (record) {
        await axios.put(`/api/schema-dimensions/${record.id}`, payload);
      } else {
        await axios.post('/api/schema-dimensions', payload);
      }
      onSave();
    } catch (err) {
      console.error('Save failed:', err);
      setSaving(false);
    }
  };

  return (
    <Dialog 
      open={true} 
      onClose={onClose}
      PaperProps={{
        sx: {
          backgroundColor: '#12122a',
          backgroundImage: 'none',
          border: '1px solid #1e293b',
          borderRadius: '12px',
          width: '500px'
        }
      }}
    >
      <DialogTitle sx={{ p: 3, pb: 2 }}>
        <Typography variant="h6" sx={{ color: '#f3f4f6', fontSize: '18px', fontWeight: 700 }}>
          {record ? 'Edit Schema Dimensions' : 'New Schema Dimensions'}
        </Typography>
      </DialogTitle>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <DialogContent sx={{ p: 3 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress size={32} /></Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
            
            <Autocomplete
              disabled={!!record}
              options={schemas}
              value={schemaName}
              onChange={(event, newValue) => setSchemaName(newValue)}
              renderInput={(params) => (
                <TextField 
                  {...params} 
                  label="Select Schema" 
                  size="small"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      color: '#f3f4f6',
                      '& fieldset': { borderColor: '#334155' },
                      '&:hover fieldset': { borderColor: '#3b82f6' },
                    },
                    '& .MuiInputLabel-root': { color: '#94a3b8' }
                  }}
                />
              )}
            />

            <Autocomplete
              multiple
              options={dimensionsOptions}
              value={selectedDimensions}
              onChange={(event, newValue) => setSelectedDimensions(newValue)}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => (
                  <Chip
                    label={option}
                    {...getTagProps({ index })}
                    size="small"
                    sx={{ backgroundColor: '#1e293b', color: '#3b82f6', border: '1px solid #334155' }}
                  />
                ))
              }
              renderInput={(params) => (
                <TextField 
                  {...params} 
                  label="Configure Dimensions" 
                  size="small"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      color: '#f3f4f6',
                      '& fieldset': { borderColor: '#334155' },
                      '&:hover fieldset': { borderColor: '#3b82f6' },
                    },
                    '& .MuiInputLabel-root': { color: '#94a3b8' }
                  }}
                />
              )}
            />

            <TextField
              select
              label="Is Active"
              value={isActive}
              onChange={(e) => setIsActive(e.target.value)}
              fullWidth
              variant="outlined"
              size="small"
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: '#f3f4f6',
                  '& fieldset': { borderColor: '#334155' },
                  '&:hover fieldset': { borderColor: '#3b82f6' },
                },
                '& .MuiInputLabel-root': { color: '#94a3b8' }
              }}
            >
              <MenuItem value={true}>Active</MenuItem>
              <MenuItem value={false}>Inactive</MenuItem>
            </TextField>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <Button 
          onClick={onClose} 
          sx={{ color: '#94a3b8', textTransform: 'none' }}
        >
          Cancel
        </Button>
        <Button 
          onClick={handleSubmit} 
          variant="contained" 
          disabled={saving || !schemaName}
          sx={{ 
            backgroundColor: '#3b82f6', 
            '&:hover': { backgroundColor: '#2563eb' },
            textTransform: 'none',
            borderRadius: '8px',
            px: 3
          }}
        >
          {saving ? 'Saving...' : 'Save Configuration'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default DimensionModal;
