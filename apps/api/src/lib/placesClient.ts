import { createHash } from 'node:crypto';
import type { DataSource } from '@temuinrekan/shared';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import simulatedDirectoryRaw from '../data/simulatedDirectory.json' with { type: 'json' };

export const GOOGLE_PLACES_TEXT_SEARCH_URL =
  'https://places.googleapis.com/v1/places:searchText';

export const GOOGLE_PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.businessStatus',
  'places.rating',
  'places.userRatingCount',
  'places.nationalPhoneNumber',
  'places.websiteUri',
  'places.types',
  'places.reviews',
].join(',');

export const DEFAULT_PLACES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_PLACES_TIMEOUT_MS = 8000;

export interface PlaceReview {
  text: string;
  rating: number | null;
  author: string | null;
}

export interface NormalizedPlace {
  placeId: string;
  companyName: string;
  category: string;
  city: string;
  address: string;
  businessStatus: string;
  rating: number | null;
  userRatingCount: number;
  phone: string | null;
  website: string | null;
  types: string[];
  reviews: PlaceReview[];
  rawPlaceData: Record<string, unknown>;
}

interface RawGooglePlace {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  city?: string;
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
  nationalPhoneNumber?: string | null;
  websiteUri?: string | null;
  types?: string[];
  categoryLabel?: string;
  reviews?: Array<{
    text?: { text?: string };
    rating?: number;
    authorAttribution?: { displayName?: string };
  }>;
}

export interface PlacesCacheStore {
  get: (queryHash: string) => Promise<NormalizedPlace[] | null>;
  set: (
    queryHash: string,
    queryText: string,
    results: NormalizedPlace[],
    ttlMs: number,
  ) => Promise<void>;
}

export interface SearchBusinessDirectoryInput {
  searchQuery: string;
  city: string;
  maxResults?: number;
}

export interface SearchBusinessDirectoryResult {
  places: NormalizedPlace[];
  dataSource: Extract<DataSource, 'GOOGLE_PLACES' | 'SIMULATED_FALLBACK'>;
  cacheHit: boolean;
  queryHash: string;
  normalizedQuery: string;
}

export interface PlacesClientDeps {
  apiKey?: string;
  timeoutMs?: number;
  cacheTtlMs?: number;
  fetchImpl?: typeof fetch;
  cacheStore?: PlacesCacheStore;
}

export function normalizeSearchQuery(searchQuery: string, city: string): string {
  const cleanQuery = searchQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanCity = city.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleanCity || cleanQuery.includes(cleanCity)) {
    return cleanQuery;
  }
  return `${cleanQuery} ${cleanCity}`.trim();
}

export function hashSearchQuery(normalizedQuery: string): string {
  return createHash('sha256').update(normalizedQuery).digest('hex');
}

function formatCategoryFromTypes(types: string[]): string {
  const ignored = new Set(['point_of_interest', 'establishment', 'store', 'food', 'health']);
  const candidate = types.find((item) => !ignored.has(item)) ?? types[0];
  if (!candidate) return 'Bisnis B2B';
  return candidate
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function extractCityFromAddress(address: string, fallbackCity: string): string {
  if (fallbackCity.trim().length > 0) {
    const lowerAddress = address.toLowerCase();
    const trimmedCity = fallbackCity.trim();
    if (lowerAddress.includes(trimmedCity.toLowerCase())) {
      return trimmedCity;
    }
  }

  const segments = address
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    const candidate = segments[segments.length - 2] ?? '';
    const cleaned = candidate.replace(/\d{5}/g, '').trim();
    if (cleaned.length >= 2) {
      return cleaned;
    }
  }

  return fallbackCity.trim() || 'Indonesia';
}

export function normalizeGooglePlace(raw: RawGooglePlace, fallbackCity: string): NormalizedPlace {
  const companyName = raw.displayName?.text?.trim() || 'Bisnis Tanpa Nama';
  const address = raw.formattedAddress?.trim() || fallbackCity.trim() || 'Indonesia';
  const types = Array.isArray(raw.types) ? raw.types.filter((t) => typeof t === 'string') : [];
  const category = raw.categoryLabel?.trim() || formatCategoryFromTypes(types);
  const city = raw.city?.trim() || extractCityFromAddress(address, fallbackCity);
  const reviews: PlaceReview[] = Array.isArray(raw.reviews)
    ? raw.reviews
        .slice(0, 5)
        .map((review) => ({
          text: review.text?.text?.trim() || '',
          rating: typeof review.rating === 'number' ? review.rating : null,
          author: review.authorAttribution?.displayName?.trim() || null,
        }))
        .filter((review) => review.text.length > 0)
    : [];

  const rating = typeof raw.rating === 'number' && Number.isFinite(raw.rating) ? raw.rating : null;
  const userRatingCount =
    typeof raw.userRatingCount === 'number' && Number.isFinite(raw.userRatingCount)
      ? Math.max(0, Math.round(raw.userRatingCount))
      : 0;
  const phone = raw.nationalPhoneNumber?.trim() || null;
  const website = raw.websiteUri?.trim() || null;
  const businessStatus = raw.businessStatus?.trim() || 'OPERATIONAL';

  return {
    placeId: raw.id?.trim() || `place_${hashSearchQuery(`${companyName}_${address}`).slice(0, 12)}`,
    companyName,
    category,
    city,
    address,
    businessStatus,
    rating,
    userRatingCount,
    phone,
    website,
    types,
    reviews,
    rawPlaceData: {
      id: raw.id ?? null,
      displayName: companyName,
      formattedAddress: address,
      businessStatus,
      rating,
      userRatingCount,
      nationalPhoneNumber: phone,
      websiteUri: website,
      types,
      reviews,
    },
  };
}

const TOKEN_SYNONYMS: Record<string, readonly string[]> = {
  obat: ['farmasi', 'pbf', 'apotek', 'medis', 'biofarma', 'suplemen'],
  pabrik: ['manufacturer', 'industri', 'produsen', 'pbf', 'farmasi'],
  pbf: ['farmasi', 'pedagang besar farmasi', 'distributor', 'obat'],
  farmasi: ['obat', 'pbf', 'apotek', 'medis'],
  kopi: ['roastery', 'arabika', 'robusta', 'coffee', 'biji'],
  roastery: ['kopi', 'coffee', 'sangrai', 'arabika', 'robusta'],
  kafe: ['kopi', 'coffee', 'roastery', 'minuman', 'f&b'],
  supplier: ['pemasok', 'distributor', 'wholesaler', 'grosir', 'roastery'],
  pemasok: ['supplier', 'distributor', 'wholesaler', 'grosir'],
  klinik: ['medis', 'kesehatan', 'gigi', 'fisioterapi', 'dokter', 'medical'],
  umkm: ['kuliner', 'bengkel', 'katering', 'oleh-oleh', 'usaha', 'klinik'],
  kemasan: ['karton', 'botol', 'packaging', 'kardus', 'label', 'plastik'],
  logistik: ['ekspedisi', 'kargo', 'cold chain', 'pengiriman', 'storage'],
  website: ['situs', 'online', 'reservasi', 'booking', 'digitalisasi'],
};

const STOPWORDS = new Set([
  'cari',
  'atau',
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'untuk',
  'dengan',
  'aktif',
  'resmi',
  'minimal',
  'memiliki',
  'punya',
  'belum',
  'masih',
  'butuh',
  'membutuhkan',
  'kontak',
  'kantor',
  'rating',
  'ulasan',
  'baik',
  'suplai',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

export function searchSimulatedDirectory(
  searchQuery: string,
  city: string,
  maxResults: number = 10,
): NormalizedPlace[] {
  const rawList = simulatedDirectoryRaw as RawGooglePlace[];
  const queryTokens = tokenize(searchQuery);
  const cityTokens = tokenize(city);

  const scored = rawList.map((raw) => {
    const place = normalizeGooglePlace(raw, city);
    const haystack = [
      place.companyName,
      place.category,
      place.city,
      place.address,
      place.types.join(' '),
      place.reviews.map((r) => r.text).join(' '),
    ]
      .join(' ')
      .toLowerCase();

    let relevance = 0;

    for (const token of queryTokens) {
      if (haystack.includes(token)) {
        relevance += 6;
      }
      const synonyms = TOKEN_SYNONYMS[token] ?? [];
      for (const syn of synonyms) {
        if (haystack.includes(syn)) {
          relevance += 2;
        }
      }
    }

    let cityMatched = cityTokens.length === 0;
    for (const cToken of cityTokens) {
      if (
        place.city.toLowerCase().includes(cToken) ||
        place.address.toLowerCase().includes(cToken)
      ) {
        relevance += 4;
        cityMatched = true;
      }
    }

    // Prefer operational businesses gently when scores tie, while keeping distractors discoverable.
    const statusTieBreaker = place.businessStatus === 'OPERATIONAL' ? 0.5 : 0;

    return {
      place,
      relevance,
      cityMatched,
      sortScore: relevance + statusTieBreaker,
    };
  });

  const matching = scored
    .filter((entry) => entry.relevance >= (cityTokens.length > 0 && entry.cityMatched ? 6 : 4))
    .sort((a, b) => b.sortScore - a.sortScore)
    .slice(0, maxResults)
    .map((entry) => entry.place);

  return matching;
}

export function createSupabasePlacesCacheStore(): PlacesCacheStore {
  return {
    async get(queryHash) {
      if (!supabaseAdmin) return null;
      try {
        const { data, error } = await supabaseAdmin
          .from('places_cache')
          .select('results_json, expires_at')
          .eq('query_hash', queryHash)
          .gt('expires_at', new Date().toISOString())
          .maybeSingle();

        if (error || !data) return null;
        if (!Array.isArray(data.results_json)) return null;
        return data.results_json as NormalizedPlace[];
      } catch {
        return null;
      }
    },
    async set(queryHash, queryText, results, ttlMs) {
      if (!supabaseAdmin) return;
      try {
        const expiresAt = new Date(Date.now() + ttlMs).toISOString();
        await supabaseAdmin.from('places_cache').upsert(
          {
            query_hash: queryHash,
            query_text: queryText,
            results_json: results,
            expires_at: expiresAt,
          },
          { onConflict: 'query_hash' },
        );
      } catch {
        // Cache persistence is best-effort and must not fail discovery.
      }
    },
  };
}

export async function searchBusinessDirectory(
  input: SearchBusinessDirectoryInput,
  deps: PlacesClientDeps = {},
): Promise<SearchBusinessDirectoryResult> {
  const maxResults = Math.max(1, Math.min(10, input.maxResults ?? 10));
  const normalizedQuery = normalizeSearchQuery(input.searchQuery, input.city);
  const queryHash = hashSearchQuery(normalizedQuery);
  const cacheStore = deps.cacheStore ?? createSupabasePlacesCacheStore();
  const cacheTtlMs = deps.cacheTtlMs ?? DEFAULT_PLACES_CACHE_TTL_MS;

  const cached = await cacheStore.get(queryHash);
  if (cached && cached.length > 0) {
    return {
      places: cached.slice(0, maxResults),
      dataSource: 'GOOGLE_PLACES',
      cacheHit: true,
      queryHash,
      normalizedQuery,
    };
  }

  const apiKey = deps.apiKey !== undefined ? deps.apiKey : env.GOOGLE_PLACES_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    const fetchImpl = deps.fetchImpl ?? fetch;
    const timeoutMs = deps.timeoutMs ?? DEFAULT_PLACES_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(GOOGLE_PLACES_TEXT_SEARCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey.trim(),
          'X-Goog-FieldMask': GOOGLE_PLACES_FIELD_MASK,
        },
        body: JSON.stringify({
          textQuery: normalizedQuery,
          pageSize: 10,
          languageCode: 'id',
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        const json = (await response.json()) as { places?: RawGooglePlace[] };
        const rawPlaces = Array.isArray(json.places) ? json.places : [];
        const normalizedPlaces = rawPlaces.map((item) => normalizeGooglePlace(item, input.city));
        await cacheStore.set(queryHash, normalizedQuery, normalizedPlaces, cacheTtlMs);

        return {
          places: normalizedPlaces.slice(0, maxResults),
          dataSource: 'GOOGLE_PLACES',
          cacheHit: false,
          queryHash,
          normalizedQuery,
        };
      }
    } catch {
      // Automatically fall back to Simulated Business Directory on network error, 429, or timeout.
    } finally {
      clearTimeout(timer);
    }
  }

  const fallbackPlaces = searchSimulatedDirectory(input.searchQuery, input.city, maxResults);
  return {
    places: fallbackPlaces,
    dataSource: 'SIMULATED_FALLBACK',
    cacheHit: false,
    queryHash,
    normalizedQuery,
  };
}
