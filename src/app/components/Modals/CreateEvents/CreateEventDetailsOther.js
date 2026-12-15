// src/components/CreateEventDetailsOther.js
// Categories + Audience Flags (forBeginners / beginnerFriendly)
// Self-scan: watches title+description and auto-sets flags when beginner keywords found.
// Manual toggle sets userOverride so auto-scan stops re-writing that flag.

import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  MenuItem,
  Grid,
  FormControlLabel,
  Checkbox,
  Alert,
  Collapse,
  Tooltip,
} from '@mui/material';
import Select from '@mui/material/Select';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PropTypes from 'prop-types';
import useCategories from '@/hooks/useCategories';

const FOR_BEGINNERS_KW = [
  'beginner class', 'beginner tango', 'beginner series', 'beginner course',
  'beginner workshop', 'for beginners', 'intro tango', 'beginning tango',
  'new to tango', 'newcomer class', 'newcomers class',
];
const BEGINNER_FRIENDLY_KW = [
  'beginner friendly', 'beginner-friendly', 'all levels', 'newcomers welcome',
  'beginners welcome', 'welcoming to', 'open to all',
];

function scanText(text) {
  const lower = (text || '').toLowerCase();
  return {
    forBeginners: FOR_BEGINNERS_KW.some(kw => lower.includes(kw)),
    beginnerFriendly: BEGINNER_FRIENDLY_KW.some(kw => lower.includes(kw)),
  };
}

const CreateEventDetailsOther = ({ eventData, setEventData }) => {
  const allCategories = useCategories();
  const categories = useMemo(() =>
    allCategories.filter(cat =>
      cat.categoryName !== 'DayWorkshop' &&
      cat.categoryName !== 'Trip' &&
      cat.categoryName !== 'Unknown'
    ),
    [allCategories]
  );

  // Track which flags were auto-set this session (show alert) and which user overrode
  const [autoAlert, setAutoAlert] = useState({ forBeginners: false, beginnerFriendly: false });
  const userOverride = useRef({ forBeginners: false, beginnerFriendly: false });

  // Self-scan: fires when title or description changes
  useEffect(() => {
    const combined = `${eventData.title || ''} ${eventData.description || ''}`;
    const detected = scanText(combined);

    let changed = false;
    const updates = {};
    const alerts = { ...autoAlert };

    for (const flag of ['forBeginners', 'beginnerFriendly']) {
      if (detected[flag] && !eventData[flag] && !userOverride.current[flag]) {
        updates[flag] = true;
        alerts[flag] = true;
        changed = true;
      }
    }

    if (changed) {
      setEventData(prev => ({ ...prev, ...updates }));
      setAutoAlert(alerts);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventData.title, eventData.description]);

  const handleFlag = (flag, checked) => {
    userOverride.current[flag] = true;
    setAutoAlert(prev => ({ ...prev, [flag]: false }));
    setEventData(prev => ({ ...prev, [flag]: checked }));
  };

  const handleSecondCategoryChange = (event) => {
    const id = event.target.value;
    const cat = categories.find(c => c._id === id);
    setEventData(prev => ({ ...prev, categorySecondId: id, categorySecond: cat ? cat.categoryName : '' }));
  };

  const handleThirdCategoryChange = (event) => {
    const id = event.target.value;
    const cat = categories.find(c => c._id === id);
    setEventData(prev => ({ ...prev, categoryThirdId: id, categoryThird: cat ? cat.categoryName : '' }));
  };

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>Categories &amp; Audience</Typography>

      <Grid container spacing={2}>
        {/* Secondary Category */}
        <Grid item xs={12} md={6}>
          <FormControl fullWidth>
            <InputLabel id="secondary-category-label">Secondary Category</InputLabel>
            <Select
              labelId="secondary-category-label"
              value={eventData.categorySecondId || ''}
              onChange={handleSecondCategoryChange}
              label="Secondary Category"
            >
              <MenuItem value=""><em>None</em></MenuItem>
              {categories.map(cat => (
                <MenuItem key={cat._id} value={cat._id}>{cat.categoryName}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {/* Third Category */}
        <Grid item xs={12} md={6}>
          <FormControl fullWidth>
            <InputLabel id="third-category-label">Third Category</InputLabel>
            <Select
              labelId="third-category-label"
              value={eventData.categoryThirdId || ''}
              onChange={handleThirdCategoryChange}
              label="Third Category"
            >
              <MenuItem value=""><em>None</em></MenuItem>
              {categories.map(cat => (
                <MenuItem key={cat._id} value={cat._id}>{cat.categoryName}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {/* Audience Flags */}
        <Grid item xs={12}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
            Audience
          </Typography>
          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {/* For Beginners */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={Boolean(eventData.forBeginners)}
                    onChange={e => handleFlag('forBeginners', e.target.checked)}
                    color="success"
                  />
                }
                label="For Beginners"
              />
              <Tooltip arrow title="Event is designed for beginners. Shows in the Beginner tab; excluded from the main Local calendar.">
                <HelpOutlineIcon fontSize="small" sx={{ color: 'text.secondary', cursor: 'help' }} />
              </Tooltip>
            </Box>

            {/* Beginner Friendly */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={Boolean(eventData.beginnerFriendly)}
                    onChange={e => handleFlag('beginnerFriendly', e.target.checked)}
                    color="info"
                  />
                }
                label="Beginner Friendly"
              />
              <Tooltip arrow title="Event welcomes beginners but isn't exclusively for them. Shows in both the main calendar and the Beginner tab.">
                <HelpOutlineIcon fontSize="small" sx={{ color: 'text.secondary', cursor: 'help' }} />
              </Tooltip>
            </Box>
          </Box>

          {/* Auto-scan alerts */}
          <Collapse in={autoAlert.forBeginners} sx={{ mt: 1 }}>
            <Alert
              severity="info"
              onClose={() => { userOverride.current.forBeginners = true; setAutoAlert(p => ({ ...p, forBeginners: false })); }}
            >
              Auto-detected: &ldquo;For Beginners&rdquo; flagged based on your title or description. Uncheck above to remove.
            </Alert>
          </Collapse>
          <Collapse in={autoAlert.beginnerFriendly} sx={{ mt: 1 }}>
            <Alert
              severity="info"
              onClose={() => { userOverride.current.beginnerFriendly = true; setAutoAlert(p => ({ ...p, beginnerFriendly: false })); }}
            >
              Auto-detected: &ldquo;Beginner Friendly&rdquo; flagged based on your title or description. Uncheck above to remove.
            </Alert>
          </Collapse>
        </Grid>
      </Grid>
    </Box>
  );
};

CreateEventDetailsOther.propTypes = {
  eventData: PropTypes.object.isRequired,
  setEventData: PropTypes.func.isRequired,
};

export default CreateEventDetailsOther;
