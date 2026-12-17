/**
 * Tests for validateCreateEvent utility — TZ-06 (create) + TZ-07 (edit mode regression).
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

// ── TZ-07: edit mode regression ───────────────────────────────────────────
//
// BUG (PR #401 regression): editMode setEventData block did not include
// venueTimezone from eventToEdit, so eventData.venueTimezone was always null
// in edit mode. The TZ-06 validator then blocked EVERY edit/cancel/spotlight
// change even when the stored event had a valid venueTimezone.
//
// FIX: add `venueTimezone: eventToEdit.venueTimezone || null` to the editMode
// setEventData block. The validator itself is correct — it should only fire
// when the resolved timezone is truly missing.

describe('TZ-07: edit mode venueTimezone initialisation', () => {

  // Helper that simulates editMode form state BEFORE the fix:
  // venueTimezone absent from the loaded event data (as if the Modal never set it)
  function makeEditModeEventPREFIX(storedEvent) {
    return makeValidEvent({
      _id: storedEvent._id,
      venueId: storedEvent.venueId,
      venueName: storedEvent.venueName,
      venueTimezone: undefined, // BUG: not loaded from storedEvent
    });
  }

  // Helper that simulates editMode form state AFTER the fix:
  // venueTimezone is loaded from the stored event
  function makeEditModeEventPOSTFIX(storedEvent) {
    return makeValidEvent({
      _id: storedEvent._id,
      venueId: storedEvent.venueId,
      venueName: storedEvent.venueName,
      venueTimezone: storedEvent.venueTimezone || null, // FIX: loaded from storedEvent
    });
  }

  const STORED_EVENT_WITH_TZ = {
    _id: '6b245cf6abc123',
    venueId: '69ccad59fd1bee1564621c9b',
    venueName: 'Lexington Community Center',
    venueTimezone: 'America/New_York',
  };

  // ── BUG documentation (Quinn's exact repro) ──────────────────────────────

  test('BUG TZ-07: edit mode with stored venueTimezone blocked when Modal did not load it', () => {
    // Repro: Organizer role → ZZ-REGTEST event at Lexington Community Center
    // (venueTimezone = America/New_York), open Edit → Spotlights → add Canceled → Update
    // → "Venue has no timezone" dialog blocks the save.
    const editState = makeEditModeEventPREFIX(STORED_EVENT_WITH_TZ);
    assert.equal(editState.venueTimezone, undefined, 'PRE-FIX: venueTimezone absent from form state');
    const errors = validateCreateEvent(editState);
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.ok(tzError, 'BUG: validator blocks edit even though venue has a timezone');
  });

  // ── FIX verification ─────────────────────────────────────────────────────

  test('FIX TZ-07 (1): edit with stored venueTimezone passes validation', () => {
    // After fix: Modal loads venueTimezone: eventToEdit.venueTimezone
    const editState = makeEditModeEventPOSTFIX(STORED_EVENT_WITH_TZ);
    assert.equal(editState.venueTimezone, 'America/New_York');
    const errors = validateCreateEvent(editState);
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.equal(tzError, undefined, 'edit with valid stored venueTimezone must NOT trigger timezone error');
    const blocking = errors.filter(e => e.required);
    assert.equal(blocking.length, 0, 'no blocking errors for a valid edit');
  });

  test('FIX TZ-07 (2): edit after changing venue to one with tz passes validation', () => {
    // User opens edit form (venueTimezone loaded from stored event), then picks a
    // different venue. The venue onChange in Basic sets venueTimezone from the new doc.
    // Simulated by overriding venueTimezone to the new venue's tz.
    const editStateAfterVenueChange = makeValidEvent({
      venueId: 'new-venue-abc',
      venueName: 'Cambridge Ballroom',
      venueTimezone: 'America/Chicago', // new venue's tz set by Basic's onChange
    });
    const errors = validateCreateEvent(editStateAfterVenueChange);
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.equal(tzError, undefined, 'edit after venue change to tz-bearing venue must pass');
  });

  test('FIX TZ-07 (3): create with tz-less venue still blocks (TZ-06 intact)', () => {
    // The TZ-06 blocking check must remain active for create mode.
    const createStateNoTZ = makeValidEvent({
      venueId: 'tz-less-venue-id',
      venueTimezone: null, // venue has no TZ in the DB
    });
    const errors = validateCreateEvent(createStateNoTZ);
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.ok(tzError, 'create with tz-less venue must still be blocked');
  });

  test('edit mode where stored event has no venueTimezone is blocked (correct — venue needs admin fix)', () => {
    // If the stored event's venueTimezone is null (legacy TZ-06 symptom), edit is
    // also blocked. This is correct — the admin must fix the venue before the event
    // can be edited without a venue change.
    const storedEventNoTZ = { ...STORED_EVENT_WITH_TZ, venueTimezone: null };
    const editState = makeEditModeEventPOSTFIX(storedEventNoTZ);
    const errors = validateCreateEvent(editState);
    const tzError = errors.find(e => e.field === 'Venue' && e.required && e.message.includes('timezone'));
    assert.ok(tzError, 'edit of event with no venueTimezone must still be blocked (venue needs admin fix)');
  });

});
