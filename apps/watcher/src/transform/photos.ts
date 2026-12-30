import { supabase } from '../supabase.js';
import {
  DEFAULT_PHOTO_DELAY_MS,
  type DownloadPhotoResult,
  detectImageType,
  downloadPhotoByBiographyId,
  formatRefusalStopLine,
  formatRefusalWarning,
  MAX_CONSECUTIVE_REFUSALS,
  resizePhotoForStorage,
  validatePhoto,
} from './photos-helpers.js';

export {
  DEFAULT_PHOTO_DELAY_MS,
  type DownloadPhotoResult,
  detectImageType,
  downloadPhotoByBiographyId,
  formatRefusalStopLine,
  formatRefusalWarning,
  isPlaceholderRedirect,
  isRefusalStatus,
  MAX_CONSECUTIVE_REFUSALS,
  MAX_PHOTO_DIMENSION,
  MIN_PHOTO_DIMENSION,
  MIN_PHOTO_FILE_SIZE,
  type PhotoSyncDeps,
  type PhotoSyncDeputy,
  type PhotoSyncItemOutcome,
  type PhotoSyncItemResult,
  type PhotoSyncOptions,
  type PhotoSyncSummary,
  resizePhotoForStorage,
  runPhotoSyncBatch,
  selectDeputiesToSync,
  validatePhoto,
} from './photos-helpers.js';

export interface PhotoUploadResult {
  success: boolean;
  url?: string;
  error?: string;
}

/**
 * Download a deputy photo directly from `app.parlamento.pt` by `biography_id`.
 * Never uses `external_id` as an image ID.
 * Returns `null` if the photo is a placeholder (redirects to `nophoto.jpg`),
 * refused, or unavailable.
 */
export async function downloadPhoto(biographyId: number | null): Promise<Buffer | null> {
  const result = await downloadPhotoByBiographyId(biographyId);
  return result.status === 'ok' ? result.buffer : null;
}

export async function uploadPhotoToStorage(
  externalId: number,
  photoBuffer: Buffer
): Promise<PhotoUploadResult> {
  const { extension, contentType } = detectImageType(photoBuffer);
  const fileName = `${externalId}.${extension}`;

  try {
    const { error } = await supabase.storage.from('deputy-photos').upload(fileName, photoBuffer, {
      contentType,
      upsert: true,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    const { data } = supabase.storage.from('deputy-photos').getPublicUrl(fileName);
    return { success: true, url: data.publicUrl };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export type PhotoSource = 'parliament_api' | 'none';

export interface EnhancedPhotoResult {
  success: boolean;
  status: 'stored' | 'no_photo' | 'refused' | 'error';
  photoUrl?: string;
  source: PhotoSource;
  httpStatus?: number;
  reason?: string;
}

/**
 * Sync a single deputy photo directly from `app.parlamento.pt` by `biography_id`,
 * validate it, resize sequentially to <= 512px WebP, and upload under `external_id`.
 * Never scrapes `www.parlamento.pt` and never falls back to `external_id`.
 */
export async function syncDeputyPhotoEnhanced(
  externalId: number,
  biographyId: number | null
): Promise<EnhancedPhotoResult> {
  const download: DownloadPhotoResult = await downloadPhotoByBiographyId(biographyId);

  if (download.status === 'refused') {
    return {
      success: false,
      status: 'refused',
      source: 'none',
      httpStatus: download.httpStatus,
      reason: download.reason,
    };
  }

  if (download.status === 'no_photo') {
    return {
      success: false,
      status: 'no_photo',
      source: 'none',
      httpStatus: download.httpStatus,
      reason: download.reason,
    };
  }

  if (download.status === 'error') {
    return {
      success: false,
      status: 'error',
      source: 'none',
      httpStatus: download.httpStatus,
      reason: download.reason,
    };
  }

  const validation = await validatePhoto(download.buffer);
  if (!validation.isValid || validation.isPlaceholder) {
    return {
      success: false,
      status: 'no_photo',
      source: 'none',
      reason: validation.reason || 'Placeholder or invalid image',
    };
  }

  let resizedBuffer: Buffer;
  try {
    resizedBuffer = await resizePhotoForStorage(download.buffer);
  } catch (err) {
    return {
      success: false,
      status: 'error',
      source: 'parliament_api',
      reason: `Resize failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const uploadResult = await uploadPhotoToStorage(externalId, resizedBuffer);
  if (!uploadResult.success || !uploadResult.url) {
    return {
      success: false,
      status: 'error',
      source: 'parliament_api',
      reason: `Upload failed: ${uploadResult.error || 'no public URL returned'}`,
    };
  }

  return {
    success: true,
    status: 'stored',
    photoUrl: uploadResult.url,
    source: 'parliament_api',
  };
}

export async function syncDeputyPhoto(
  externalId: number,
  biographyId: number | null
): Promise<string | null> {
  const result = await syncDeputyPhotoEnhanced(externalId, biographyId);
  return result.success ? (result.photoUrl ?? null) : null;
}

/**
 * Sequentially sync photos for a list of deputies (respecting source rate limits
 * and issue #192 sequential sharp requirement). Stops after 3 consecutive refusals.
 */
export async function syncAllPhotos(
  deputies: Array<{ externalId: number; biographyId: number | null }>
): Promise<Map<number, string>> {
  console.log(`📸 Syncing photos for ${deputies.length} deputies...`);

  const photoUrls = new Map<number, string>();
  let stored = 0;
  let noPhoto = 0;
  let refused = 0;
  let errors = 0;
  let consecutiveRefusals = 0;
  let stoppedAfterRefusals = false;

  for (let i = 0; i < deputies.length; i++) {
    const entry = deputies[i];
    if (!entry) continue;

    const result = await syncDeputyPhotoEnhanced(entry.externalId, entry.biographyId);

    if (result.status === 'stored' && result.photoUrl) {
      consecutiveRefusals = 0;
      photoUrls.set(entry.externalId, result.photoUrl);
      stored++;
    } else if (result.status === 'refused') {
      refused++;
      consecutiveRefusals++;
      if (consecutiveRefusals >= MAX_CONSECUTIVE_REFUSALS) {
        stoppedAfterRefusals = true;
        console.log(formatRefusalStopLine(MAX_CONSECUTIVE_REFUSALS, result.httpStatus));
        break;
      }
    } else if (result.status === 'no_photo') {
      consecutiveRefusals = 0;
      noPhoto++;
    } else {
      consecutiveRefusals = 0;
      errors++;
    }

    if (i < deputies.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, DEFAULT_PHOTO_DELAY_MS));
    }
  }

  console.log(
    `📸 Photos synced: ${stored} stored, ${noPhoto} no photo at source, ${refused} refused, ${errors} errors\n`
  );

  const warning = formatRefusalWarning({
    refused,
    stored,
    noPhotoAtSource: noPhoto,
    stoppedAfterRefusals,
  });
  if (warning) {
    console.log(warning);
  }

  return photoUrls;
}
