/**
 * Pure validation function for create/edit event form.
 * Extracted from CreateEventDetailModal so it can be unit-tested independently.
 * Returns array of { field, message, required } error objects.
 * Required errors block save; non-required are warnings.
 */
export function validateCreateEvent(eventData) {
  const errors = [];

  if (!eventData.title || eventData.title.trim() === '') {
    errors.push({ field: 'Title', message: 'Event title is required', required: true });
  }

  if ((!eventData.shortTitle || eventData.shortTitle.trim() === '') &&
      (!eventData.shortName || eventData.shortName.trim() === '')) {
    errors.push({ field: 'Short Title', message: 'Short title is required (max 15 characters)', required: true });
  }

  if (!eventData.startDate) {
    errors.push({ field: 'Start Date', message: 'Event start date is required', required: true });
  } else if (!eventData.startDate.isValid || !eventData.startDate.isValid()) {
    errors.push({ field: 'Start Date', message: 'Start date is invalid. Please select a valid date.', required: true });
  }

  if (!eventData.endDate) {
    errors.push({ field: 'End Date', message: 'Event end date is required', required: true });
  } else if (!eventData.endDate.isValid || !eventData.endDate.isValid()) {
    errors.push({ field: 'End Date', message: 'End date is invalid. Please select a valid date.', required: true });
  }

  if (eventData.startDate && eventData.endDate &&
      eventData.startDate.isValid && eventData.startDate.isValid() &&
      eventData.endDate.isValid && eventData.endDate.isValid()) {
    if (eventData.endDate.isBefore(eventData.startDate)) {
      errors.push({ field: 'End Date', message: 'End date cannot be before start date', required: true });
    }
  }

  if (!eventData.categoryFirstId) {
    errors.push({ field: 'Category', message: 'Please select a category for the event', required: true });
  }

  if (!eventData.venueId) {
    errors.push({ field: 'Venue', message: 'Please select a venue for the event', required: true });
  } else if (!eventData.venueTimezone) {
    // Venue selected but has no timezone — block save with a clear message.
    // Defense-in-depth: Fulton's geo-tz backfill is the upstream fix.
    errors.push({
      field: 'Venue',
      message: 'The selected venue has no timezone. Please choose a different venue, or ask an admin to update this venue\'s timezone.',
      required: true,
    });
  }

  if (!eventData.description || eventData.description.trim() === '') {
    errors.push({ field: 'Description', message: 'Event description is required', required: true });
  }

  if (!eventData.eventImage) {
    errors.push({ field: 'image', message: 'Adding an image helps attract attendees', required: false });
  }

  if (eventData.isRepeating) {
    if (!eventData.recurrenceType) {
      errors.push({ field: 'Recurrence', message: 'Please select a recurrence type', required: true });
    }

    if (eventData.recurrenceType === 'weekly' && (!eventData.recurrenceDays || eventData.recurrenceDays.length === 0)) {
      errors.push({ field: 'Recurrence Days', message: 'Please select at least one day for weekly recurrence', required: true });
    }

    if (eventData.useEndDate) {
      if (!eventData.recurrenceEndDate) {
        errors.push({ field: 'End Date', message: 'Please specify when the recurring events should end', required: true });
      } else {
        const endDate = new Date(eventData.recurrenceEndDate);
        const oneYearFromNow = new Date();
        oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
        if (endDate > oneYearFromNow) {
          errors.push({ field: 'End Date', message: 'Recurring events cannot be scheduled more than 1 year in advance', required: true });
        }
      }
    } else {
      if (!eventData.recurrenceCount) {
        errors.push({ field: 'Occurrences', message: 'Please specify how many times the event should repeat', required: true });
      } else {
        const count = parseInt(eventData.recurrenceCount);
        if (eventData.recurrenceType === 'daily' && count > 8) {
          errors.push({ field: 'Occurrences', message: 'Daily events cannot repeat more than 8 times', required: true });
        } else if (eventData.recurrenceType === 'weekly' && count > 53) {
          errors.push({ field: 'Occurrences', message: 'Weekly events cannot repeat more than 53 times', required: true });
        } else if (eventData.recurrenceType === 'monthly' && count > 12) {
          errors.push({ field: 'Occurrences', message: 'Monthly events cannot repeat more than 12 times', required: true });
        }
      }
    }
  }

  return errors;
}
