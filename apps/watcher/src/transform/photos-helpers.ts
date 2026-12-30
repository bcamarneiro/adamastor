/**
 * Pure helpers for the photos transform and sequential photo sync.
 *
 * Extracted from `photos.ts` so download, placeholder detection, refusal
 * stopping, image validation/resizing, and summary counting can be unit-tested
 * without importing the Supabase client.
 */

import sharp from 'sharp';
import { HTTP_CONFIG, POLITENESS_UA } from '../config.js';
import {
  getPhotoUrl,
  isParlamentoPhotoUrl,
  isStoredPhotoUrl,
  parseBiographyId,
} from './deputies/helpers.js';

export {
  getPhotoUrl,
  isParlamentoPhotoUrl,
  isStoredPhotoUrl,
  PARLIAMENT_PHOTO_URL,
  parseBiographyId,
} from './deputies/helpers.js';

export const NOPHOTO_REDIRECT_MARKER = 'nophoto.jpg';

// Thresholds for detecting placeholder images.
export const MIN_PHOTO_FILE_SIZE = 5000; // 5KB - placeholders are usually smaller
export const MIN_PHOTO_DIMENSION = 50; // 50px - minimum width/height for valid photos

// Storage encoding target (max 512px on either axis, WebP via sharp).
export const MAX_PHOTO_DIMENSION = 512;
export const PHOTO_WEBP_QUALITY = 82;

// Politeness and refusal-stop defaults.
export const MAX_CONSECUTIVE_REFUSALS = 3;
export const DEFAULT_PHOTO_DELAY_MS = 500;

export interface PhotoValidation {
  isValid: boolean;
  isPlaceholder: boolean;
  width?: number;
  height?: number;
  fileSize: number;
  reason?: string;
}

export type DownloadPhotoResult =
  | { status: 'ok'; buffer: Buffer; url: string }
  | { status: 'no_photo'; reason: string; httpStatus?: number }
  | { status: 'refused'; httpStatus: number; reason: string }
  | { status: 'error'; reason: string; httpStatus?: number };

export interface DownloadPhotoOptions {
  fetchFn?: typeof fetch;
  userAgent?: string;
  timeoutMs?: number;
}

export interface PhotoSyncDeputy {
  id: string;
  name: string;
  short_name: string;
  external_id: string;
  biography_id: number | null;
  photo_url: string | null;
}

export type PhotoSyncItemOutcome = 'stored' | 'no_photo' | 'refused' | 'error';

export interface PhotoSyncItemResult {
  deputyId: string;
  name: string;
  externalId: number;
  biographyId: number | null;
  outcome: PhotoSyncItemOutcome;
  photoUrl?: string;
  httpStatus?: number;
  reason: string;
}

export interface PhotoSyncSummary {
  totalDeputies: number;
  alreadyStored: number;
  totalCandidates: number;
  processed: number;
  stored: number;
  noPhotoAtSource: number;
  refused: number;
  errors: number;
  stoppedAfterRefusals: boolean;
  lastRefusalStatus?: number;
  stopLine: string | null;
  warningAnnotation: string | null;
  results: PhotoSyncItemResult[];
}

export interface PhotoSyncDeps {
  downloadFn?: (biographyId: number | null) => Promise<DownloadPhotoResult>;
  validateFn?: (buffer: Buffer) => Promise<PhotoValidation>;
  resizeFn?: (buffer: Buffer) => Promise<Buffer>;
  uploadFn: (
    externalId: number,
    photoBuffer: Buffer
  ) => Promise<{ success: boolean; url?: string; error?: string }>;
  updateDbFn: (deputyId: string, photoUrl: string | null) => Promise<{ error: string | null }>;
  sleepFn?: (ms: number) => Promise<void>;
  onItem?: (item: PhotoSyncItemResult, index: number, total: number) => void;
}

export interface PhotoSyncOptions {
  dryRun?: boolean;
  force?: boolean;
  limit?: number | null;
  delayMs?: number;
  maxConsecutiveRefusals?: number;
}

/**
 * Returns true when an HTTP response is a redirect to Parliament's grey
 * placeholder image (`/webutils/nophoto.jpg`).
 */
export function isPlaceholderRedirect(status: number, location: string | null): boolean {
  if (status < 300 || status >= 400 || !location) return false;
  return location.toLowerCase().includes(NOPHOTO_REDIRECT_MARKER);
}

/**
 * Returns true when Parliament actively refuses the client (403 Forbidden or 429).
 * Refusals are never retried.
 */
export function isRefusalStatus(status: number): boolean {
  return status === 403 || status === 429;
}

function hasSupportedImageMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;
  return isJpeg || isPng || isWebp;
}

/**
 * Fetch a deputy portrait directly from `app.parlamento.pt` using `biography_id`.
 *
 * - Never uses `external_id`.
 * - Never retries HTTP 403 / 429 refusals.
 * - Treats any redirect to `nophoto.jpg` as `no_photo`, never a success.
 * - Sends our honest `POLITENESS_UA` without disguising the client.
 */
export async function downloadPhotoByBiographyId(
  biographyId: number | null | undefined,
  options: DownloadPhotoOptions = {}
): Promise<DownloadPhotoResult> {
  const validBiographyId = parseBiographyId(biographyId);
  if (validBiographyId === null) {
    return {
      status: 'no_photo',
      reason: 'Missing or invalid biography_id',
    };
  }

  const url = getPhotoUrl(validBiographyId);
  if (!url) {
    return {
      status: 'no_photo',
      reason: 'Missing or invalid biography_id',
    };
  }

  const fetchFn = options.fetchFn ?? fetch;
  const userAgent = options.userAgent ?? POLITENESS_UA;
  const timeoutMs = options.timeoutMs ?? HTTP_CONFIG.timeout;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = url;
    let response = await fetchFn(currentUrl, {
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        'User-Agent': userAgent,
      },
    });

    // Follow at most one non-placeholder redirect so a multi-hop or absolute
    // redirect to nophoto.jpg is still detected cleanly without auto-following it.
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || isPlaceholderRedirect(response.status, location)) {
        return {
          status: 'no_photo',
          httpStatus: response.status,
          reason: 'Redirected to placeholder (nophoto.jpg)',
        };
      }

      currentUrl = new URL(location, currentUrl).toString();
      response = await fetchFn(currentUrl, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': userAgent,
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const nextLocation = response.headers.get('location');
        if (!nextLocation || isPlaceholderRedirect(response.status, nextLocation)) {
          return {
            status: 'no_photo',
            httpStatus: response.status,
            reason: 'Redirected to placeholder (nophoto.jpg)',
          };
        }
        return {
          status: 'error',
          httpStatus: response.status,
          reason: `Too many redirects (HTTP ${response.status})`,
        };
      }
    }

    if (isRefusalStatus(response.status)) {
      return {
        status: 'refused',
        httpStatus: response.status,
        reason: `Refused by source (HTTP ${response.status})`,
      };
    }

    if (response.status === 404 || response.status === 204) {
      return {
        status: 'no_photo',
        httpStatus: response.status,
        reason: `No photo at source (HTTP ${response.status})`,
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        httpStatus: response.status,
        reason: `HTTP ${response.status}`,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length < 100 || !hasSupportedImageMagicBytes(buffer)) {
      return {
        status: 'no_photo',
        httpStatus: response.status,
        reason: 'Response body is not a supported image',
      };
    }

    return { status: 'ok', buffer, url: currentUrl };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { status: 'error', reason: `Timeout downloading photo for BID=${validBiographyId}` };
    }
    return {
      status: 'error',
      reason: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Validate a photo buffer to detect Parliament placeholder images.
 *
 * A buffer is valid only when it is at least `MIN_PHOTO_FILE_SIZE` bytes,
 * has dimensions >= `MIN_PHOTO_DIMENSION` on both axes, and parses as a
 * known image format via `sharp`.
 */
export async function validatePhoto(buffer: Buffer): Promise<PhotoValidation> {
  const fileSize = buffer.length;

  if (fileSize < MIN_PHOTO_FILE_SIZE) {
    return {
      isValid: false,
      isPlaceholder: true,
      fileSize,
      reason: `File too small (${fileSize} bytes < ${MIN_PHOTO_FILE_SIZE})`,
    };
  }

  try {
    const metadata = await sharp(buffer).metadata();
    const width = metadata.width || 0;
    const height = metadata.height || 0;

    if (width < MIN_PHOTO_DIMENSION || height < MIN_PHOTO_DIMENSION) {
      return {
        isValid: false,
        isPlaceholder: true,
        width,
        height,
        fileSize,
        reason: `Dimensions too small (${width}x${height})`,
      };
    }

    return {
      isValid: true,
      isPlaceholder: false,
      width,
      height,
      fileSize,
    };
  } catch (err) {
    return {
      isValid: false,
      isPlaceholder: false,
      fileSize,
      reason: `Failed to parse image metadata: ${err}`,
    };
  }
}

/**
 * Resize and encode a portrait to WebP bounded at `maxDimension` px on either axis
 * without upscaling smaller originals. Call sequentially (one image at a time)
 * per issue #192 to avoid Bun/sharp native memory corruption.
 */
export async function resizePhotoForStorage(
  buffer: Buffer,
  maxDimension = MAX_PHOTO_DIMENSION
): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize(maxDimension, maxDimension, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: PHOTO_WEBP_QUALITY })
    .toBuffer();
}

/**
 * Detect whether a buffer's leading magic bytes match WebP, PNG, or JPEG.
 *
 * Used to pick the storage filename extension and MIME type.
 */
export function detectImageType(buffer: Buffer): {
  extension: 'webp' | 'png' | 'jpg';
  contentType: string;
} {
  const isWebp =
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (isWebp) {
    return { extension: 'webp', contentType: 'image/webp' };
  }

  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  return isPng
    ? { extension: 'png', contentType: 'image/png' }
    : { extension: 'jpg', contentType: 'image/jpeg' };
}

/**
 * Format the single stop line printed when consecutive refusals hit the threshold.
 */
export function formatRefusalStopLine(maxConsecutiveRefusals: number, httpStatus?: number): string {
  const statusPart = httpStatus ? ` (HTTP ${httpStatus})` : '';
  return `Stopping photo sync after ${maxConsecutiveRefusals} consecutive refusals from app.parlamento.pt${statusPart}.`;
}

/**
 * Format a GitHub Actions `::warning::` annotation whenever one or more photo
 * requests were refused, without failing the surrounding data sync.
 */
export function formatRefusalWarning(summary: {
  refused: number;
  stored: number;
  noPhotoAtSource: number;
  stoppedAfterRefusals: boolean;
  maxConsecutiveRefusals?: number;
}): string | null {
  if (summary.refused <= 0) return null;
  const maxRefusals = summary.maxConsecutiveRefusals ?? MAX_CONSECUTIVE_REFUSALS;
  const stoppedNote = summary.stoppedAfterRefusals
    ? `; stopped after ${maxRefusals} consecutive refusals`
    : '';
  return `::warning::Photo sync refused by app.parlamento.pt (${summary.refused} refused, ${summary.stored} stored, ${summary.noPhotoAtSource} no photo at source${stoppedNote}).`;
}

/**
 * Select deputies that need photo syncing. Unless `force` is true, skips deputies
 * that already have a stored Supabase Storage URL so stored photos are never
 * overwritten. Applies `limit` after filtering.
 */
export function selectDeputiesToSync(
  deputies: PhotoSyncDeputy[],
  options: { force?: boolean; limit?: number | null } = {}
): { candidates: PhotoSyncDeputy[]; alreadyStored: number } {
  const force = options.force ?? false;
  let alreadyStored = 0;
  const filtered: PhotoSyncDeputy[] = [];

  for (const deputy of deputies) {
    if (!force && isStoredPhotoUrl(deputy.photo_url)) {
      alreadyStored++;
      continue;
    }
    filtered.push(deputy);
  }

  const limit = options.limit ?? null;
  const candidates = limit && limit > 0 ? filtered.slice(0, limit) : filtered;
  return { candidates, alreadyStored };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run photo sync sequentially across candidates:
 * - One HTTP request and one `sharp` operation at a time (issue #192).
 * - Pauses between HTTP requests to respect the source.
 * - Never uses `external_id` to fetch from Parliament.
 * - Stops immediately after `maxConsecutiveRefusals` refusals in a row.
 * - Reports truthful counts (`stored`, `noPhotoAtSource`, `refused`, `errors`).
 */
export async function runPhotoSyncBatch(
  deputies: PhotoSyncDeputy[],
  deps: PhotoSyncDeps,
  options: PhotoSyncOptions = {}
): Promise<PhotoSyncSummary> {
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const limit = options.limit ?? null;
  const delayMs = options.delayMs ?? DEFAULT_PHOTO_DELAY_MS;
  const maxConsecutiveRefusals = options.maxConsecutiveRefusals ?? MAX_CONSECUTIVE_REFUSALS;

  const downloadFn = deps.downloadFn ?? ((bid) => downloadPhotoByBiographyId(bid));
  const validateFn = deps.validateFn ?? validatePhoto;
  const resizeFn = deps.resizeFn ?? resizePhotoForStorage;
  const sleepFn = deps.sleepFn ?? defaultSleep;

  const { candidates, alreadyStored } = selectDeputiesToSync(deputies, { force, limit });

  const results: PhotoSyncItemResult[] = [];
  let stored = 0;
  let noPhotoAtSource = 0;
  let refused = 0;
  let errors = 0;
  let consecutiveRefusals = 0;
  let stoppedAfterRefusals = false;
  let lastRefusalStatus: number | undefined;

  for (let i = 0; i < candidates.length; i++) {
    const deputy = candidates[i];
    if (!deputy) continue;

    const externalId = Number.parseInt(deputy.external_id, 10);
    if (!Number.isInteger(externalId) || externalId <= 0) {
      errors++;
      const item: PhotoSyncItemResult = {
        deputyId: deputy.id,
        name: deputy.short_name,
        externalId: 0,
        biographyId: deputy.biography_id,
        outcome: 'error',
        reason: 'Invalid external_id',
      };
      results.push(item);
      deps.onItem?.(item, i + 1, candidates.length);
      continue;
    }

    const biographyId = parseBiographyId(deputy.biography_id);
    if (biographyId === null) {
      noPhotoAtSource++;
      // If a legacy parlamento.pt fallback URL is stored, clear it so the site
      // does not show Parliament's grey placeholder. Never clear a stored Supabase URL.
      if (!dryRun && isParlamentoPhotoUrl(deputy.photo_url)) {
        await deps.updateDbFn(deputy.id, null);
      }
      const item: PhotoSyncItemResult = {
        deputyId: deputy.id,
        name: deputy.short_name,
        externalId,
        biographyId: null,
        outcome: 'no_photo',
        reason: 'No biography_id',
      };
      results.push(item);
      deps.onItem?.(item, i + 1, candidates.length);
      continue;
    }

    const download = await downloadFn(biographyId);

    if (download.status === 'refused') {
      refused++;
      consecutiveRefusals++;
      lastRefusalStatus = download.httpStatus;

      const item: PhotoSyncItemResult = {
        deputyId: deputy.id,
        name: deputy.short_name,
        externalId,
        biographyId,
        outcome: 'refused',
        httpStatus: download.httpStatus,
        reason: download.reason,
      };
      results.push(item);
      deps.onItem?.(item, i + 1, candidates.length);

      if (consecutiveRefusals >= maxConsecutiveRefusals) {
        stoppedAfterRefusals = true;
        break;
      }
    } else if (download.status === 'no_photo') {
      consecutiveRefusals = 0;
      noPhotoAtSource++;

      if (!dryRun && isParlamentoPhotoUrl(deputy.photo_url)) {
        await deps.updateDbFn(deputy.id, null);
      }

      const item: PhotoSyncItemResult = {
        deputyId: deputy.id,
        name: deputy.short_name,
        externalId,
        biographyId,
        outcome: 'no_photo',
        httpStatus: download.httpStatus,
        reason: download.reason,
      };
      results.push(item);
      deps.onItem?.(item, i + 1, candidates.length);
    } else if (download.status === 'error') {
      consecutiveRefusals = 0;
      errors++;

      const item: PhotoSyncItemResult = {
        deputyId: deputy.id,
        name: deputy.short_name,
        externalId,
        biographyId,
        outcome: 'error',
        httpStatus: download.httpStatus,
        reason: download.reason,
      };
      results.push(item);
      deps.onItem?.(item, i + 1, candidates.length);
    } else {
      consecutiveRefusals = 0;

      const validation = await validateFn(download.buffer);
      if (!validation.isValid || validation.isPlaceholder) {
        noPhotoAtSource++;
        if (!dryRun && isParlamentoPhotoUrl(deputy.photo_url)) {
          await deps.updateDbFn(deputy.id, null);
        }
        const item: PhotoSyncItemResult = {
          deputyId: deputy.id,
          name: deputy.short_name,
          externalId,
          biographyId,
          outcome: 'no_photo',
          reason: validation.reason || 'Placeholder or invalid image',
        };
        results.push(item);
        deps.onItem?.(item, i + 1, candidates.length);
      } else {
        let resizedBuffer: Buffer;
        try {
          resizedBuffer = await resizeFn(download.buffer);
        } catch (err) {
          errors++;
          const item: PhotoSyncItemResult = {
            deputyId: deputy.id,
            name: deputy.short_name,
            externalId,
            biographyId,
            outcome: 'error',
            reason: `Resize failed: ${err instanceof Error ? err.message : String(err)}`,
          };
          results.push(item);
          deps.onItem?.(item, i + 1, candidates.length);
          if (i < candidates.length - 1 && delayMs > 0) {
            await sleepFn(delayMs);
          }
          continue;
        }

        if (dryRun) {
          stored++;
          const item: PhotoSyncItemResult = {
            deputyId: deputy.id,
            name: deputy.short_name,
            externalId,
            biographyId,
            outcome: 'stored',
            reason: `[DRY RUN] Would store ${resizedBuffer.length} bytes WebP (from ${validation.width}x${validation.height}, ${validation.fileSize} bytes)`,
          };
          results.push(item);
          deps.onItem?.(item, i + 1, candidates.length);
        } else {
          const upload = await deps.uploadFn(externalId, resizedBuffer);
          if (!upload.success || !upload.url) {
            errors++;
            const item: PhotoSyncItemResult = {
              deputyId: deputy.id,
              name: deputy.short_name,
              externalId,
              biographyId,
              outcome: 'error',
              reason: `Upload failed: ${upload.error || 'no public URL returned'}`,
            };
            results.push(item);
            deps.onItem?.(item, i + 1, candidates.length);
          } else {
            const dbUpdate = await deps.updateDbFn(deputy.id, upload.url);
            if (dbUpdate.error) {
              errors++;
              const item: PhotoSyncItemResult = {
                deputyId: deputy.id,
                name: deputy.short_name,
                externalId,
                biographyId,
                outcome: 'error',
                reason: `DB update failed: ${dbUpdate.error}`,
              };
              results.push(item);
              deps.onItem?.(item, i + 1, candidates.length);
            } else {
              stored++;
              const item: PhotoSyncItemResult = {
                deputyId: deputy.id,
                name: deputy.short_name,
                externalId,
                biographyId,
                outcome: 'stored',
                photoUrl: upload.url,
                reason: `stored ${resizedBuffer.length} bytes WebP`,
              };
              results.push(item);
              deps.onItem?.(item, i + 1, candidates.length);
            }
          }
        }
      }
    }

    // Pause between HTTP requests to respect app.parlamento.pt.
    if (i < candidates.length - 1 && delayMs > 0) {
      await sleepFn(delayMs);
    }
  }

  const stopLine = stoppedAfterRefusals
    ? formatRefusalStopLine(maxConsecutiveRefusals, lastRefusalStatus)
    : null;
  const warningAnnotation = formatRefusalWarning({
    refused,
    stored,
    noPhotoAtSource,
    stoppedAfterRefusals,
    maxConsecutiveRefusals,
  });

  return {
    totalDeputies: deputies.length,
    alreadyStored,
    totalCandidates: candidates.length,
    processed: results.length,
    stored,
    noPhotoAtSource,
    refused,
    errors,
    stoppedAfterRefusals,
    lastRefusalStatus,
    stopLine,
    warningAnnotation,
    results,
  };
}
