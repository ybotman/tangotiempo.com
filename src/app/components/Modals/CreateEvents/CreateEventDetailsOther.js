// src/components/CreateEventDetailsOther.js
// Secondary and Third category selectors.
// Audience flags (forBeginners / beginnerFriendly) live on the Basic tab.

import React, { useMemo } from 'react';
import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  MenuItem,
  Grid,
} from '@mui/material';
import Select from '@mui/material/Select';
import PropTypes from 'prop-types';
import useCategories from '@/hooks/useCategories';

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
      <Typography variant="h6" sx={{ mb: 2 }}>Additional Categories</Typography>

      <Grid container spacing={2}>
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
      </Grid>
    </Box>
  );
};

CreateEventDetailsOther.propTypes = {
  eventData: PropTypes.object.isRequired,
  setEventData: PropTypes.func.isRequired,
};

export default CreateEventDetailsOther;
