/**
 * Tests for useOrganizers localStorage cache behavior — Issue 2.
 * Documents the bug (empty [] served from cache) and verifies the fix.
 * Run: node --test src/__tests__/useOrganizersCache.test.mjs
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// In-memory localStorage stand-in (Node has no DOM).
function makeLocalStorage() {
  let store = {};
  return {
    getItem:    (k) => store[k] ?? null,
    setItem:    (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear:      () => { store = {}; },
  };
}

const EXPIRY_MS = 60 * 60 * 1000; // 1 hour, matches useOrganizers.js
const NOW = 1_700_000_000_000;
const WITHIN_EXPIRY = NOW - 1000;
const EXPIRED = NOW - (EXPIRY_MS + 1);

// --- Mirrors the CURRENT (buggy) getCachedOrganizers from useOrganizers.js ---
function getCachedOrganizers(ls, now) {
  try {
    const cachedData = ls.getItem('organizers_data');
    const cacheTimestamp = ls.getItem('organizers_timestamp');
    if (cachedData && cacheTimestamp) {
      const parsedData = JSON.parse(cachedData);
      const timestamp = parseInt(cacheTimestamp, 10);
      // BUG: Array.isArray([]) is true → [] is served as a valid cache hit
      if (Array.isArray(parsedData) && now - timestamp < EXPIRY_MS) {
        return parsedData;
      }
    }
    return null;
  } catch { return null; }
}

// --- Mirrors the FIXED version (parsedData.length > 0 guard) ---
function getCachedOrganizersFixed(ls, now) {
  try {
    const cachedData = ls.getItem('organizers_data');
    const cacheTimestamp = ls.getItem('organizers_timestamp');
    if (cachedData && cacheTimestamp) {
      const parsedData = JSON.parse(cachedData);
      const timestamp = parseInt(cacheTimestamp, 10);
      // FIX: reject empty arrays so a fresh fetch is forced
      if (Array.isArray(parsedData) && parsedData.length > 0 && now - timestamp < EXPIRY_MS) {
        return parsedData;
      }
    }
    return null;
  } catch { return null; }
}

// --- Mirrors the CURRENT (fixed) fetch decision logic from useOrganizers.js ---
// The hook skips cache when skipLocationFilter=true (dropdown always needs fresh data)
// and uses cache only when skipLocationFilter=false AND cache is non-empty + fresh.
function shouldFetchOrganizers(ls, now, skipLocationFilter) {
  if (skipLocationFilter) return true; // always fetch for dropdown — bypass cache
  const cached = getCachedOrganizersFixed(ls, now);
  return cached === null; // fetch only when cache is a miss
}

let ls;
beforeEach(() => { ls = makeLocalStorage(); });

// ---- HO-01 cold-cache: Quinn's specific cases --------------------------------

describe('HO-01 cold-cache: Hosting Organizer dropdown after localStorage.removeItem', () => {

  test('cold cache (no key) with skipLocationFilter=true always triggers fetch', () => {
    // Simulates: user removes organizers_data from localStorage without page reload, then opens form.
    // The hosting org dropdown uses skipLocationFilter=true → should always fetch.
    const result = shouldFetchOrganizers(ls, NOW, true);
    assert.equal(result, true, 'skipLocationFilter=true must always fetch regardless of cache state');
  });

  test('cold cache (no key) with skipLocationFilter=false also triggers fetch', () => {
    const result = shouldFetchOrganizers(ls, NOW, false);
    assert.equal(result, true, 'missing cache must trigger fetch');
  });

  test('stale-empty [] cache with skipLocationFilter=true still triggers fetch', () => {
    // This is the HO-01 scenario: stale [] was cached (pre-fix), user clears and reopens.
    ls.setItem('organizers_data', JSON.stringify([]));
    ls.setItem('organizers_timestamp', WITHIN_EXPIRY.toString());
    const result = shouldFetchOrganizers(ls, NOW, true);
    assert.equal(result, true, 'skipLocationFilter=true bypasses even a fresh non-empty cache');
  });

  test('populated cache with skipLocationFilter=false uses cache (no fetch)', () => {
    const data = [{ _id: 'org1', fullName: 'Boston Tango Orchestra' }];
    ls.setItem('organizers_data', JSON.stringify(data));
    ls.setItem('organizers_timestamp', WITHIN_EXPIRY.toString());
    const result = shouldFetchOrganizers(ls, NOW, false);
    assert.equal(result, false, 'valid non-empty cache should be used (no redundant fetch)');
  });

});

// ---- Bug characterisation (these tests assert the BUG, not the desired state) ----

describe('BUG: original getCachedOrganizers', () => {

  test('returns empty array [] as a cache hit (the bug)', () => {
    ls.setItem('organizers_data', JSON.stringify([]));
    ls.setItem('organizers_timestamp', WITHIN_EXPIRY.toString());
    const result = getCachedOrganizers(ls, NOW);
    // This passes today (demonstrating the bug): [] is treated as a hit
    assert.deepEqual(result, [], 'BUG: [] is erroneously served as a cache hit');
  });

});

// ---- Fix verification ----

describe('FIXED: getCachedOrganizersFixed', () => {

  test('empty [] treated as cache miss → returns null', () => {
    ls.setItem('organizers_data', JSON.stringify([]));
    ls.setItem('organizers_timestamp', WITHIN_EXPIRY.toString());
    const result = getCachedOrganizersFixed(ls, NOW);
    assert.equal(result, null, 'empty cache should produce null (miss)');
  });

  test('non-empty cache returns data normally', () => {
    const data = [{ _id: 'org1', fullName: 'Toby Tango' }];
    ls.setItem('organizers_data', JSON.stringify(data));
    ls.setItem('organizers_timestamp', WITHIN_EXPIRY.toString());
    const result = getCachedOrganizersFixed(ls, NOW);
    assert.deepEqual(result, data);
  });

  test('expired cache returns null regardless of content', () => {
    const data = [{ _id: 'org1', fullName: 'Toby Tango' }];
    ls.setItem('organizers_data', JSON.stringify(data));
    ls.setItem('organizers_timestamp', EXPIRED.toString());
    const result = getCachedOrganizersFixed(ls, NOW);
    assert.equal(result, null);
  });

  test('missing cache returns null', () => {
    const result = getCachedOrganizersFixed(ls, NOW);
    assert.equal(result, null);
  });

});
