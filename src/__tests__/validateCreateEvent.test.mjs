/**
 * Tests for validateCreateEvent utility — Issue 1 (TZ-06).
 * Run: node --test src/__tests__/validateCreateEvent.test.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateCreateEvent } from '../app/utils/validateCreateEvent.js';

function makeValidEvent(overrides = {}) {
  return {
    title: 'Milonga Test',
    shortTitle: 'Mil Test',
    startDate: { isValid: () => true, isBefore: () => false },
    endDate:   { isValid: () => true, isBefore: () => false },
    categoryFirstId: 'cat123',
    venueId: 'venue456',
    venueTimezone: 'America/New_York',
    description: 'A test milonga',
    eventImage: 'img.jpg',
    isRepeating: false,
    ...overrides,
  };
}

describe('venue timezone validation (Issue 1)', () => {

  test('no blocking error when venue has a timezone', () => {
    const errors = validateCreateEvent(makeValidEvent({ venueTimezone: 'America/Chicago' }));
    const blocking = errors.filter(e => e.required && e.field === 'Venue');
    assert.equal(blocking.length, 0, 'expected no blocking venue errors');
  });

  test('blocking error when venue selected but timezone is null', () => {
    const errors = validateCreateEvent(makeValidEvent({ venueTimezone: null }));
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.ok(tzError, 'expected venue-timezone blocking error');
    assert.equal(tzError.required, true);
  });

  test('blocking error when venue selected but timezone is empty string', () => {
    const errors = validateCreateEvent(makeValidEvent({ venueTimezone: '' }));
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.ok(tzError, 'expected venue-timezone blocking error for empty string');
  });

  test('venue-required error fires when no venue; timezone error does NOT also appear', () => {
    const errors = validateCreateEvent(makeValidEvent({ venueId: '', venueTimezone: null }));
    const venueRequired = errors.find(e => e.field === 'Venue' && e.message.includes('select a venue'));
    const tzError = errors.find(e => e.field === 'Venue' && e.message.includes('timezone'));
    assert.ok(venueRequired, 'should have venue-required error');
    assert.equal(tzError, undefined, 'should NOT have timezone error when no venue selected');
  });

  test('no blocking errors on a fully valid event', () => {
    const errors = validateCreateEvent(makeValidEvent());
    const blocking = errors.filter(e => e.required);
    assert.equal(blocking.length, 0, 'fully valid event should produce zero blocking errors');
  });

});
