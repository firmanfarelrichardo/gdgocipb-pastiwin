import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_PRESETS } from '@temuinrekan/shared';
import simulatedDirectoryRaw from '../data/simulatedDirectory.json' with { type: 'json' };
import {
  GOOGLE_PLACES_FIELD_MASK,
  hashSearchQuery,
  normalizeSearchQuery,
  searchBusinessDirectory,
  searchSimulatedDirectory,
  type NormalizedPlace,
  type PlacesCacheStore,
} from './placesClient.js';

function createMemoryCacheStore(): PlacesCacheStore & {
  records: Map<string, { queryText: string; results: NormalizedPlace[] }>;
} {
  const records = new Map<string, { queryText: string; results: NormalizedPlace[] }>();
  return {
    records,
    async get(queryHash) {
      return records.get(queryHash)?.results ?? null;
    },
    async set(queryHash, queryText, results) {
      records.set(queryHash, { queryText, results });
    },
  };
}

test('simulatedDirectory.json contains exactly 40 realistic businesses and >= 5 matches per demo preset', () => {
  assert.equal(Array.isArray(simulatedDirectoryRaw), true);
  assert.equal(simulatedDirectoryRaw.length, 40);

  const presetQueries = [
    { query: DEMO_PRESETS[0]!.goalPrompt, city: 'Lampung' },
    { query: DEMO_PRESETS[1]!.goalPrompt, city: 'Bandar Lampung' },
    { query: DEMO_PRESETS[2]!.goalPrompt, city: 'Lampung' },
  ];

  for (const item of presetQueries) {
    const matches = searchSimulatedDirectory(item.query, item.city, 10);
    assert.ok(
      matches.length >= 5,
      `Expected >= 5 matches for "${item.query.slice(0, 40)}...", got ${matches.length}`,
    );
  }
});

test('searchBusinessDirectory falls back to SIMULATED_FALLBACK when GOOGLE_PLACES_API_KEY is empty', async () => {
  const cacheStore = createMemoryCacheStore();
  let fetchCalled = false;

  const result = await searchBusinessDirectory(
    {
      searchQuery: 'pabrik obat distributor PBF farmasi',
      city: 'Lampung',
      maxResults: 5,
    },
    {
      apiKey: '',
      cacheStore,
      fetchImpl: async () => {
        fetchCalled = true;
        throw new Error('Should not call fetch when API key is empty');
      },
    },
  );

  assert.equal(fetchCalled, false);
  assert.equal(result.dataSource, 'SIMULATED_FALLBACK');
  assert.equal(result.cacheHit, false);
  assert.equal(result.places.length, 5);
  assert.equal(cacheStore.records.size, 0);
});

test('searchBusinessDirectory calls Google Places API (New), caches result, and serves cache hit on second query', async () => {
  const cacheStore = createMemoryCacheStore();
  let fetchCount = 0;
  let capturedFieldMask: string | null = null;
  let capturedApiKey: string | null = null;

  const mockFetch: typeof fetch = async (_url, init) => {
    fetchCount += 1;
    const headers = new Headers(init?.headers);
    capturedFieldMask = headers.get('X-Goog-FieldMask');
    capturedApiKey = headers.get('X-Goog-Api-Key');

    return new Response(
      JSON.stringify({
        places: [
          {
            id: 'gplace_1',
            displayName: { text: 'PT Farmasi Lampung Live', languageCode: 'id' },
            formattedAddress: 'Jl. Antasari No. 1, Bandar Lampung, Lampung',
            businessStatus: 'OPERATIONAL',
            rating: 4.8,
            userRatingCount: 40,
            nationalPhoneNumber: '0721-555999',
            websiteUri: 'https://farmasilampung.example',
            types: ['pharmaceutical_company', 'wholesaler'],
            reviews: [
              {
                text: { text: 'PBF resmi dan pengiriman cepat ke apotek.' },
                rating: 5,
                authorAttribution: { displayName: 'Apotek A' },
              },
            ],
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const first = await searchBusinessDirectory(
    { searchQuery: 'Pabrik Obat', city: 'Bandar Lampung', maxResults: 5 },
    { apiKey: 'google-key-test', cacheStore, fetchImpl: mockFetch },
  );

  assert.equal(fetchCount, 1);
  assert.equal(capturedApiKey, 'google-key-test');
  assert.equal(capturedFieldMask, GOOGLE_PLACES_FIELD_MASK);
  assert.equal(first.dataSource, 'GOOGLE_PLACES');
  assert.equal(first.cacheHit, false);
  assert.equal(first.places[0]?.companyName, 'PT Farmasi Lampung Live');

  const expectedHash = hashSearchQuery(normalizeSearchQuery('Pabrik Obat', 'Bandar Lampung'));
  assert.equal(cacheStore.records.has(expectedHash), true);

  const second = await searchBusinessDirectory(
    { searchQuery: '  pabrik   obat ', city: 'bandar lampung', maxResults: 5 },
    { apiKey: 'google-key-test', cacheStore, fetchImpl: mockFetch },
  );

  assert.equal(fetchCount, 1);
  assert.equal(second.dataSource, 'GOOGLE_PLACES');
  assert.equal(second.cacheHit, true);
  assert.equal(second.places[0]?.placeId, 'gplace_1');
});

test('searchBusinessDirectory falls back to SIMULATED_FALLBACK on 429 or timeout', async () => {
  const cacheStore = createMemoryCacheStore();

  const on429 = await searchBusinessDirectory(
    { searchQuery: 'roastery kopi', city: 'Bandar Lampung', maxResults: 5 },
    {
      apiKey: 'google-key-test',
      cacheStore,
      fetchImpl: async () => new Response('Rate limited', { status: 429 }),
    },
  );
  assert.equal(on429.dataSource, 'SIMULATED_FALLBACK');
  assert.ok(on429.places.length >= 5);

  const onTimeout = await searchBusinessDirectory(
    { searchQuery: 'klinik kesehatan', city: 'Bandar Lampung', maxResults: 5 },
    {
      apiKey: 'google-key-test',
      timeoutMs: 25,
      cacheStore,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    },
  );
  assert.equal(onTimeout.dataSource, 'SIMULATED_FALLBACK');
  assert.ok(onTimeout.places.length >= 5);
});
