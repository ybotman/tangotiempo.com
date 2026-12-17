/**
 * Tests for recurrence-fields sanitization (RR-01).
 *
 * Bug: user toggles Repeating on → fills weekly settings → toggles Repeating OFF →
 * saves → recurrenceRule/Type/Days/Count/EndDate still in payload.
 * Real incident: 'Milonga NUEVA!' (6b0c488f) saved with isRepeating=false but
 * recurrenceType=weekly, recurrenceDays=['Sa'], recurrenceCount=53.
 *
 * Fix: two-layer defence —
 *  (1) handleToggleRepeating clears recurrence fields when turning OFF
 *  (2) buildEventPayload nulls recurrence fields when isRepeating=false
 *
 * Run: node --test src/__tests__/recurrenceSanitize.test.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// ── Pure-function mirrors of the two fix layers ────────────────────────────

/**
 * Mirrors handleToggleRepeating (toggle-time layer).
 * When turning repeating OFF, all recurrence fields are cleared immediately.
 */
function toggleRepeating(prevData) {
  const turningOff = prevData.isRepeating;
  return {
    ...prevData,
    isRepeating: !prevData.isRepeating,
    ...(turningOff ? {
      recurrenceRule: '',
      recurrenceType: '',
      recurrenceDays: [],
      recurrenceCount: null,
      recurrenceEndDate: null,
    } : {}),
  };
}

/**
 * Mirrors the eventDataWithDefaults construction (save-time layer).
 * When effectiveIsRepeating is false, null/clear all recurrence fields
 * regardless of what is in eventData.
 */
function buildEventPayload(eventData, isMultiDay = false) {
  const effectiveIsRepeating = isMultiDay ? false : eventData.isRepeating;
  return {
    ...eventData,
    isRepeating: effectiveIsRepeating,
    recurrenceRule: effectiveIsRepeating ? (eventData.recurrenceRule || null) : null,
    recurrenceType: effectiveIsRepeating ? (eventData.recurrenceType || null) : null,
    recurrenceDays: effectiveIsRepeating ? (eventData.recurrenceDays || []) : [],
    recurrenceCount: effectiveIsRepeating ? (eventData.recurrenceCount || null) : null,
    recurrenceEndDate: effectiveIsRepeating ? (eventData.recurrenceEndDate || null) : null,
  };
}

// ── BUG documentation ──────────────────────────────────────────────────────

describe('BUG RR-01: recurrence fields survive isRepeating toggle-off', () => {

  test('BUG: pre-fix handleToggleRepeating left recurrence fields in state', () => {
    // Before fix: toggle only flipped isRepeating; recurrence fields stayed in state.
    function buggyToggle(prevData) {
      return { ...prevData, isRepeating: !prevData.isRepeating };
    }
    const withRecurrence = {
      isRepeating: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 53,
      recurrenceEndDate: '2028-01-08',
    };
    const afterToggle = buggyToggle(withRecurrence);
    // BUG: isRepeating=false but recurrence fields still present
    assert.equal(afterToggle.isRepeating, false);
    assert.equal(afterToggle.recurrenceRule, 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      'BUG: recurrenceRule still in state after toggle-off');
    assert.deepEqual(afterToggle.recurrenceDays, ['Sa'],
      'BUG: recurrenceDays still in state after toggle-off');
  });

  test('BUG: pre-fix save-time only nulled recurrenceRule for multi-day, not all fields when isRepeating=false', () => {
    // Before fix: eventDataWithDefaults spread ...eventData without clearing recurrence fields
    function buggyBuildPayload(eventData, isMultiDay) {
      return {
        ...eventData,
        isRepeating: isMultiDay ? false : eventData.isRepeating,
        recurrenceRule: isMultiDay ? null : eventData.recurrenceRule, // only this one, only for multi-day
      };
    }
    const dirtyState = {
      isRepeating: false,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 53,
      recurrenceEndDate: '2028-01-08',
    };
    const payload = buggyBuildPayload(dirtyState, false);
    // BUG: isRepeating=false but recurrence fields still in payload
    assert.equal(payload.isRepeating, false);
    assert.equal(payload.recurrenceRule, 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      'BUG: recurrenceRule in payload when isRepeating=false');
    assert.equal(payload.recurrenceType, 'weekly',
      'BUG: recurrenceType in payload when isRepeating=false');
    assert.deepEqual(payload.recurrenceDays, ['Sa'],
      'BUG: recurrenceDays in payload when isRepeating=false');
  });

});

// ── Layer 1 fix: toggle-time ───────────────────────────────────────────────

describe('FIX layer 1: toggleRepeating clears fields when turning OFF', () => {

  test('RR-01: toggling OFF clears all five recurrence fields', () => {
    const withRecurrence = {
      isRepeating: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 53,
      recurrenceEndDate: '2028-01-08',
      title: 'Milonga NUEVA!', // other fields unaffected
    };
    const result = toggleRepeating(withRecurrence);
    assert.equal(result.isRepeating, false);
    assert.equal(result.recurrenceRule, '');
    assert.equal(result.recurrenceType, '');
    assert.deepEqual(result.recurrenceDays, []);
    assert.equal(result.recurrenceCount, null);
    assert.equal(result.recurrenceEndDate, null);
    assert.equal(result.title, 'Milonga NUEVA!', 'other fields must be preserved');
  });

  test('toggling ON does NOT pre-fill recurrence fields (user fills them on the tab)', () => {
    const withoutRecurrence = {
      isRepeating: false,
      recurrenceRule: '',
      recurrenceType: '',
      recurrenceDays: [],
      recurrenceCount: null,
      recurrenceEndDate: null,
    };
    const result = toggleRepeating(withoutRecurrence);
    assert.equal(result.isRepeating, true);
    // fields stay as-is; user fills them on the repeating tab
    assert.equal(result.recurrenceRule, '');
    assert.deepEqual(result.recurrenceDays, []);
  });

  test('toggling OFF then ON → fields remain cleared (user must re-enter)', () => {
    const withRecurrence = {
      isRepeating: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 53,
      recurrenceEndDate: '2028-01-08',
    };
    const afterOff = toggleRepeating(withRecurrence);
    const afterOnAgain = toggleRepeating(afterOff);
    // isRepeating is true again, but fields are empty (user must re-enter)
    assert.equal(afterOnAgain.isRepeating, true);
    assert.equal(afterOnAgain.recurrenceRule, '');
    assert.deepEqual(afterOnAgain.recurrenceDays, []);
  });

});

// ── Layer 2 fix: save-time ─────────────────────────────────────────────────

describe('FIX layer 2: buildEventPayload nulls recurrence fields when isRepeating=false', () => {

  test('RR-01: dirty state (isRepeating=false, fields still set) produces clean payload', () => {
    // This is the exact Milonga NUEVA! scenario
    const dirtyState = {
      isRepeating: false,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=53',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 53,
      recurrenceEndDate: '2028-01-08',
    };
    const payload = buildEventPayload(dirtyState, false);
    assert.equal(payload.isRepeating, false);
    assert.equal(payload.recurrenceRule, null);
    assert.equal(payload.recurrenceType, null);
    assert.deepEqual(payload.recurrenceDays, []);
    assert.equal(payload.recurrenceCount, null);
    assert.equal(payload.recurrenceEndDate, null);
  });

  test('multi-day event (isMultiDay=true) also clears recurrence fields even if isRepeating=true', () => {
    const multiDayWithRecurrence = {
      isRepeating: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 10,
      recurrenceEndDate: '2027-01-01',
    };
    const payload = buildEventPayload(multiDayWithRecurrence, true);
    assert.equal(payload.isRepeating, false);
    assert.equal(payload.recurrenceRule, null);
    assert.equal(payload.recurrenceType, null);
    assert.deepEqual(payload.recurrenceDays, []);
  });

  test('when isRepeating=true, recurrence fields are PRESERVED in payload', () => {
    const cleanRepeating = {
      isRepeating: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SA;COUNT=52',
      recurrenceType: 'weekly',
      recurrenceDays: ['Sa'],
      recurrenceCount: 52,
      recurrenceEndDate: '2027-12-31',
    };
    const payload = buildEventPayload(cleanRepeating, false);
    assert.equal(payload.isRepeating, true);
    assert.equal(payload.recurrenceRule, 'FREQ=WEEKLY;BYDAY=SA;COUNT=52');
    assert.equal(payload.recurrenceType, 'weekly');
    assert.deepEqual(payload.recurrenceDays, ['Sa']);
    assert.equal(payload.recurrenceCount, 52);
    assert.equal(payload.recurrenceEndDate, '2027-12-31');
  });

  test('isRepeating=false with no recurrence fields set → payload is clean (non-repeating create)', () => {
    const cleanNonRepeating = {
      isRepeating: false,
      title: 'Regular Milonga',
    };
    const payload = buildEventPayload(cleanNonRepeating, false);
    assert.equal(payload.isRepeating, false);
    assert.equal(payload.recurrenceRule, null);
    assert.equal(payload.recurrenceType, null);
    assert.deepEqual(payload.recurrenceDays, []);
    assert.equal(payload.recurrenceCount, null);
    assert.equal(payload.recurrenceEndDate, null);
  });

});
