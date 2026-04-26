import { useState } from 'react';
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
  Divider
} from '@mui/material';

function MaterialityModal({ record, onSave, onClose, userId }) {
  const [threshold, setThreshold] = useState(record?.materiality_threshold_usd || 0);
  const [isActive, setIsActive] = useState(record?.is_active ?? true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await axios.put(`/api/materiality-configs/${record.id}`, {
        materiality_threshold_usd: parseInt(threshold),
        is_active: isActive,
        updated_by: userId || "system"
      });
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
          width: '400px'
        }
      }}
    >
      <DialogTitle sx={{ p: 3, pb: 2 }}>
        <Typography variant="h6" sx={{ color: '#f3f4f6', fontSize: '18px', fontWeight: 700 }}>
          Edit Materiality
        </Typography>
        <Typography variant="body2" sx={{ color: '#94a3b8', mt: 0.5 }}>
          {record?.schema} — {record?.risk_factor}
        </Typography>
      </DialogTitle>
      <Divider sx={{ borderColor: '#1e293b' }} />
      <DialogContent sx={{ p: 3, pt: 4 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TextField
            label="Materiality Threshold (USD)"
            type="number"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            fullWidth
            variant="outlined"
            size="small"
            autoFocus
            sx={{
              '& .MuiOutlinedInput-root': {
                color: '#f3f4f6',
                '& fieldset': { borderColor: '#334155' },
                '&:hover fieldset': { borderColor: '#3b82f6' },
              },
              '& .MuiInputLabel-root': { color: '#94a3b8' }
            }}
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
          disabled={saving}
          sx={{ 
            backgroundColor: '#3b82f6', 
            '&:hover': { backgroundColor: '#2563eb' },
            textTransform: 'none',
            borderRadius: '8px',
            px: 3
          }}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default MaterialityModal;
