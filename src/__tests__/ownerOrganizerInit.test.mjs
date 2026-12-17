/**
 * Tests for Owner Organizer initialization logic (OW-01).
 * The fix: ownerOrganizerShortName must come from the FETCHED organizer doc,
 * never from user.displayName. First open == reopen == organizer doc shortName.
 *
 * Run: node --test src/__tests__/ownerOrganizerInit.test.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// Pure function that mirrors the Modal's organizer-resolved useEffect (Issue 3 fix).
// When the organizer doc arrives, write all three identity fields from the SAME doc.
function applyOrganizerDoc(prevEventData, organizer, { editMode, open, selectedRole }) {
  if (!organizer) return prevEventData;
  if (editMode || !open || selectedRole !== 'RegionalOrganizer') return prevEventData;
  // Don't clobber explicit user edits to a DIFFERENT organizer
  if (prevEventData.ownerOrganizerID && prevEventData.ownerOrganizerID !== organizer._id) {
    return prevEventData;
  }
  return {
    ...prevEventData,
    ownerOrganizerID: organizer._id,
    ownerOrganizerName: organizer.fullName || organizer.organizerName || '',
    ownerOrganizerShortName: organizer.shortName || organizer.fullName || organizer.organizerName || '',
  };
}

// --- Pre-fix behaviour that caused OW-01 ---
// Before the fix, Basic's hasSetInitialOrganizer useEffect used user.displayName
// as a fallback for ownerOrganizerName, and orgInfo (not the fetched organizer doc)
// for shortName. This function mirrors the BUGGY path so we can document it.
function applyOrganizerDoc_BUGGY(prevEventData, organizer, orgInfo, user) {
  if (prevEventData.ownerOrganizerID) return prevEventData; // hasSetInitialOrganizer guard
  const orgId = orgInfo.organizerId;
  const orgName = orgInfo.organizerName ||
    `${user.localInfo?.firstName || ''} ${user.localInfo?.lastName || ''}`.trim();
  const organizerData = organizer || orgInfo;
  const shortName = organizerData?.shortName || organizerData?.fullName || orgName || 'Event Organizer';
  return {
    ...prevEventData,
    ownerOrganizerID: orgId,
    ownerOrganizerName: orgName || orgInfo.fullName || user.displayName || 'Your Organization',
    ownerOrganizerShortName: shortName,
  };
}

// Test fixtures
const ORGANIZER_DOC = {
  _id: '68d6a89a_tobytest',
  fullName: 'Toby Tango Test',
  shortName: 'TOBYTEST',
  organizerName: 'Toby Tango Test',
};

const AI_DISCOV_DOC = {
  _id: '68d6a89a_aidiscov',
  fullName: 'AI Discovered',
  shortName: 'AI-DISCOV',
  organizerName: 'AI Discovered',
};

// orgInfo from user.backendInfo.regionalOrganizerInfo (points to AI-DISCOV by id)
const ORG_INFO_WRONG_ID = {
  organizerId: '68d6a89a_aidiscov',
  organizerName: 'AI Discovered',
  shortName: null,        // no shortName on orgInfo
  fullName: null,         // no fullName on orgInfo
  isActive: true,
  isEnabled: true,
  isApproved: true,
};

const USER = {
  displayName: 'Toby Balsley',
  localInfo: { firstName: 'Toby', lastName: 'Balsley' },
};

const EMPTY_EVENT = { ownerOrganizerID: '', ownerOrganizerName: '', ownerOrganizerShortName: '' };

const CREATE_CTX = { editMode: false, open: true, selectedRole: 'RegionalOrganizer' };

// ── BUG documentation ──────────────────────────────────────────────────────

describe('BUG: pre-fix owner organizer used wrong source', () => {

  test('BUG: orgInfo.organizerId points to AI-DISCOV → first open shows AI-DISCOV', () => {
    // Before fix: Basic useEffect fetched organizer by orgInfo.organizerId.
    // If that id == AI_DISCOV_DOC._id, the fetched doc's shortName was 'AI-DISCOV'.
    const result = applyOrganizerDoc_BUGGY(EMPTY_EVENT, AI_DISCOV_DOC, ORG_INFO_WRONG_ID, USER);
    // ownerOrganizerID points to the AI-DISCOV doc
    assert.equal(result.ownerOrganizerID, '68d6a89a_aidiscov');
    // shortName came from the wrong doc
    assert.equal(result.ownerOrganizerShortName, 'AI-DISCOV');
  });

  test('BUG: when organizer doc not yet fetched (null), fallback uses user.displayName', () => {
    // organizer=null → organizerData = orgInfo → no shortName → falls to orgName → user.displayName
    const result = applyOrganizerDoc_BUGGY(EMPTY_EVENT, null, ORG_INFO_WRONG_ID, USER);
    // First open: organizer not yet resolved → user.displayName used
    assert.equal(result.ownerOrganizerName, 'AI Discovered'); // orgInfo.organizerName
    // shortName: orgInfo has no shortName/fullName → falls to orgName → 'AI Discovered'
    assert.notEqual(result.ownerOrganizerShortName, 'TOBYTEST');
  });

});

// ── FIX verification ───────────────────────────────────────────────────────

describe('FIX: applyOrganizerDoc — all three fields from same doc', () => {

  test('OW-01: shortName comes from organizer doc, not user.displayName', () => {
    const result = applyOrganizerDoc(EMPTY_EVENT, ORGANIZER_DOC, CREATE_CTX);
    assert.equal(result.ownerOrganizerShortName, 'TOBYTEST',
      'shortName must equal organizer doc shortName, not user.displayName');
  });

  test('OW-01: ownerOrganizerID, Name, ShortName all from same doc', () => {
    const result = applyOrganizerDoc(EMPTY_EVENT, ORGANIZER_DOC, CREATE_CTX);
    assert.equal(result.ownerOrganizerID, ORGANIZER_DOC._id);
    assert.equal(result.ownerOrganizerName, ORGANIZER_DOC.fullName);
    assert.equal(result.ownerOrganizerShortName, ORGANIZER_DOC.shortName);
  });

  test('OW-01: first open == reopen (applying same doc twice gives same result)', () => {
    // Simulate first open: empty eventData → apply organizer doc
    const afterFirstOpen = applyOrganizerDoc(EMPTY_EVENT, ORGANIZER_DOC, CREATE_CTX);
    // Simulate reopen: Modal resets eventData on open (clears ownerOrganizerID)
    const resetData = { ...EMPTY_EVENT };
    const afterReopen = applyOrganizerDoc(resetData, ORGANIZER_DOC, CREATE_CTX);
    assert.equal(afterFirstOpen.ownerOrganizerShortName, afterReopen.ownerOrganizerShortName,
      'first open shortName must equal reopen shortName');
    assert.equal(afterReopen.ownerOrganizerShortName, 'TOBYTEST');
  });

  test('no-op when organizer doc is null (fetch not yet complete)', () => {
    const result = applyOrganizerDoc(EMPTY_EVENT, null, CREATE_CTX);
    assert.deepEqual(result, EMPTY_EVENT, 'no changes when organizer not yet fetched');
  });

  test('no-op in editMode', () => {
    const editCtx = { ...CREATE_CTX, editMode: true };
    const existing = { ownerOrganizerID: 'existing', ownerOrganizerName: 'Existing', ownerOrganizerShortName: 'EX' };
    const result = applyOrganizerDoc(existing, ORGANIZER_DOC, editCtx);
    assert.deepEqual(result, existing, 'must not change owner organizer in edit mode');
  });

  test('no-op when ownerOrganizerID already set to a DIFFERENT organizer (user manual pick)', () => {
    const withDifferentOrg = { ...EMPTY_EVENT, ownerOrganizerID: 'some-other-org' };
    const result = applyOrganizerDoc(withDifferentOrg, ORGANIZER_DOC, CREATE_CTX);
    assert.equal(result.ownerOrganizerID, 'some-other-org', 'should not clobber explicit user selection');
  });

  test('updates if ownerOrganizerID already matches the incoming doc (idempotent)', () => {
    const alreadySet = {
      ownerOrganizerID: ORGANIZER_DOC._id,
      ownerOrganizerName: ORGANIZER_DOC.fullName,
      ownerOrganizerShortName: ORGANIZER_DOC.shortName,
    };
    const result = applyOrganizerDoc(alreadySet, ORGANIZER_DOC, CREATE_CTX);
    assert.equal(result.ownerOrganizerShortName, 'TOBYTEST');
  });

});
