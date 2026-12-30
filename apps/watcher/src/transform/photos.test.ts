import { describe, expect, it } from 'bun:test';
import sharp from 'sharp';
import { POLITENESS_UA } from '../config.js';
import {
  detectImageType,
  downloadPhotoByBiographyId,
  isPlaceholderRedirect,
  MAX_PHOTO_DIMENSION,
  MIN_PHOTO_FILE_SIZE,
  type PhotoSyncDeputy,
  resizePhotoForStorage,
  runPhotoSyncBatch,
  validatePhoto,
} from './photos-helpers.js';

async function makeNoisyPng(width: number, height: number): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 3);
  let state = 0x12345678;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const noise = (state >>> 24) & 0x0f;
      const offset = (y * width + x) * 3;
      pixels[offset] = Math.min(255, ((x * 200) / width) | (0 + noise));
      pixels[offset + 1] = Math.min(255, ((y * 200) / height) | (0 + noise));
      pixels[offset + 2] = Math.min(255, 80 + noise * 4);
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}

async function makeNoisyJpeg(width: number, height: number): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 3);
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = (i * 37) & 0xff;
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 90 })
    .toBuffer();
}

function makeDeputyRow(overrides: Partial<PhotoSyncDeputy> = {}): PhotoSyncDeputy {
  return {
    id: 'dep-uuid-1',
    name: 'Exemplo Completo',
    short_name: 'Exemplo Curto',
    external_id: '16848',
    biography_id: 4405,
    photo_url: 'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado',
    ...overrides,
  };
}

describe('detectImageType', () => {
  it('identifies WebP, PNG, and JPEG magic bytes', () => {
    const webp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(detectImageType(webp)).toEqual({ extension: 'webp', contentType: 'image/webp' });

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(detectImageType(png)).toEqual({ extension: 'png', contentType: 'image/png' });

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(detectImageType(jpeg)).toEqual({ extension: 'jpg', contentType: 'image/jpeg' });

    const garbage = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    expect(detectImageType(garbage)).toEqual({ extension: 'jpg', contentType: 'image/jpeg' });
  });
});

describe('validatePhoto', () => {
  it('flags small buffers as placeholders before parsing', async () => {
    const tiny = Buffer.alloc(MIN_PHOTO_FILE_SIZE - 1, 0xff);
    const result = await validatePhoto(tiny);

    expect(result.isValid).toBe(false);
    expect(result.isPlaceholder).toBe(true);
    expect(result.fileSize).toBe(MIN_PHOTO_FILE_SIZE - 1);
    expect(result.reason).toContain('File too small');
  });

  it('accepts a real-shape JPEG above all thresholds', async () => {
    const buffer = await makeNoisyJpeg(400, 400);
    expect(buffer.length).toBeGreaterThan(MIN_PHOTO_FILE_SIZE);

    const result = await validatePhoto(buffer);

    expect(result.isValid).toBe(true);
    expect(result.isPlaceholder).toBe(false);
    expect(result.width).toBe(400);
    expect(result.height).toBe(400);
  });
});

describe('resizePhotoForStorage', () => {
  it('downscales large portraits to <= 512px WebP while preserving aspect ratio', async () => {
    const bigPng = await makeNoisyPng(768, 1024);
    const resized = await resizePhotoForStorage(bigPng);

    expect(detectImageType(resized)).toEqual({ extension: 'webp', contentType: 'image/webp' });
    const meta = await sharp(resized).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(384);
    expect(meta.height).toBe(MAX_PHOTO_DIMENSION);
    expect(resized.length).toBeLessThan(bigPng.length);
  });

  it('does not upscale portraits that are already within 512px', async () => {
    const smallPng = await makeNoisyPng(200, 250);
    const resized = await resizePhotoForStorage(smallPng);

    const meta = await sharp(resized).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(200);
    expect(meta.height).toBe(250);
  });
});

describe('isPlaceholderRedirect', () => {
  it('detects relative and absolute redirects to nophoto.jpg', () => {
    expect(isPlaceholderRedirect(302, '/webutils/nophoto.jpg')).toBe(true);
    expect(isPlaceholderRedirect(301, 'https://app.parlamento.pt/webutils/NoPhoto.JPG')).toBe(true);
    expect(isPlaceholderRedirect(302, '/webutils/other.jpg')).toBe(false);
    expect(isPlaceholderRedirect(200, '/webutils/nophoto.jpg')).toBe(false);
    expect(isPlaceholderRedirect(302, null)).toBe(false);
  });
});

describe('downloadPhotoByBiographyId', () => {
  it('requests app.parlamento.pt directly by biography_id with honest POLITENESS_UA', async () => {
    const validPng = await makeNoisyPng(160, 200);
    const calls: Array<{ url: string; init?: RequestInit }> = [];

    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(new Uint8Array(validPng), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }) as typeof fetch;

    const result = await downloadPhotoByBiographyId(4405, { fetchFn: mockFetch });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado'
    );
    expect(calls[0]?.init?.redirect).toBe('manual');
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers['User-Agent']).toBe(POLITENESS_UA);
    expect(headers['User-Agent']).toContain('https://github.com/bcamarneiro/debaixo-dolho');

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.buffer.length).toBe(validPng.length);
    }
  });

  it('returns no_photo without making HTTP requests when biography_id is null or invalid', async () => {
    let fetchCalled = false;
    const mockFetch = (async () => {
      fetchCalled = true;
      return new Response('', { status: 200 });
    }) as unknown as typeof fetch;

    expect((await downloadPhotoByBiographyId(null, { fetchFn: mockFetch })).status).toBe(
      'no_photo'
    );
    expect((await downloadPhotoByBiographyId(0, { fetchFn: mockFetch })).status).toBe('no_photo');
    expect((await downloadPhotoByBiographyId(-10, { fetchFn: mockFetch })).status).toBe('no_photo');
    expect(fetchCalled).toBe(false);
  });

  it('treats 302 redirect to /webutils/nophoto.jpg as no_photo, never a success', async () => {
    let fetchCount = 0;
    const mockFetch = (async () => {
      fetchCount++;
      return new Response(null, {
        status: 302,
        headers: { location: '/webutils/nophoto.jpg' },
      });
    }) as unknown as typeof fetch;

    const result = await downloadPhotoByBiographyId(4405, { fetchFn: mockFetch });

    expect(fetchCount).toBe(1);
    expect(result.status).toBe('no_photo');
    if (result.status === 'no_photo') {
      expect(result.httpStatus).toBe(302);
      expect(result.reason).toContain('nophoto.jpg');
    }
  });

  it('does not retry HTTP 403 and classifies it as refused', async () => {
    let fetchCount = 0;
    const mockFetch = (async () => {
      fetchCount++;
      return new Response('Forbidden', { status: 403 });
    }) as unknown as typeof fetch;

    const result = await downloadPhotoByBiographyId(4405, { fetchFn: mockFetch });

    expect(fetchCount).toBe(1);
    expect(result.status).toBe('refused');
    if (result.status === 'refused') {
      expect(result.httpStatus).toBe(403);
    }
  });
});

describe('runPhotoSyncBatch', () => {
  it('fetches by biography_id, resizes to <=512px WebP, uploads under external_id, and never overwrites stored photos', async () => {
    const bigPng = await makeNoisyPng(800, 1000);
    const downloadedBids: Array<number | null> = [];
    const uploaded: Array<{ externalId: number; size: number; format: string }> = [];
    const dbUpdates: Array<{ deputyId: string; photoUrl: string | null }> = [];
    const sleepCalls: number[] = [];

    const deputies: PhotoSyncDeputy[] = [
      makeDeputyRow({
        id: 'dep-stored',
        short_name: 'Already Stored',
        external_id: '16001',
        biography_id: 1001,
        photo_url: 'https://example.supabase.co/storage/v1/object/public/deputy-photos/16001.webp',
      }),
      makeDeputyRow({
        id: 'dep-needs-sync',
        short_name: 'Needs Sync',
        external_id: '16848',
        biography_id: 4405,
        photo_url: 'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado',
      }),
      makeDeputyRow({
        id: 'dep-no-bid',
        short_name: 'No Biography Id',
        external_id: '16999',
        biography_id: null,
        photo_url: 'https://app.parlamento.pt/webutils/getimage.aspx?id=16999&type=deputado',
      }),
      makeDeputyRow({
        id: 'dep-placeholder',
        short_name: 'Placeholder At Source',
        external_id: '17000',
        biography_id: 7777,
        photo_url: 'https://app.parlamento.pt/webutils/getimage.aspx?id=7777&type=deputado',
      }),
    ];

    const summary = await runPhotoSyncBatch(
      deputies,
      {
        downloadFn: async (bid) => {
          downloadedBids.push(bid);
          if (bid === 4405) {
            return {
              status: 'ok',
              buffer: bigPng,
              url: 'https://app.parlamento.pt/webutils/getimage.aspx?id=4405&type=deputado',
            };
          }
          return {
            status: 'no_photo',
            httpStatus: 302,
            reason: 'Redirected to placeholder (nophoto.jpg)',
          };
        },
        uploadFn: async (externalId, buffer) => {
          const meta = await sharp(buffer).metadata();
          uploaded.push({
            externalId,
            size: Math.max(meta.width || 0, meta.height || 0),
            format: meta.format || 'unknown',
          });
          return {
            success: true,
            url: `https://example.supabase.co/storage/v1/object/public/deputy-photos/${externalId}.webp`,
          };
        },
        updateDbFn: async (deputyId, photoUrl) => {
          dbUpdates.push({ deputyId, photoUrl });
          return { error: null };
        },
        sleepFn: async (ms) => {
          sleepCalls.push(ms);
        },
      },
      { delayMs: 250 }
    );

    // Stored photo was skipped; no_bid never hit the network; 4405 and 7777 used biography_id (never external_id).
    expect(downloadedBids).toEqual([4405, 7777]);
    expect(uploaded).toEqual([{ externalId: 16848, size: MAX_PHOTO_DIMENSION, format: 'webp' }]);
    expect(dbUpdates).toEqual([
      {
        deputyId: 'dep-needs-sync',
        photoUrl: 'https://example.supabase.co/storage/v1/object/public/deputy-photos/16848.webp',
      },
      { deputyId: 'dep-no-bid', photoUrl: null },
      { deputyId: 'dep-placeholder', photoUrl: null },
    ]);
    expect(sleepCalls).toEqual([250]);

    expect(summary.totalDeputies).toBe(4);
    expect(summary.alreadyStored).toBe(1);
    expect(summary.totalCandidates).toBe(3);
    expect(summary.processed).toBe(3);
    expect(summary.stored).toBe(1);
    expect(summary.noPhotoAtSource).toBe(2);
    expect(summary.refused).toBe(0);
    expect(summary.errors).toBe(0);
    expect(summary.stoppedAfterRefusals).toBe(false);
    expect(summary.stopLine).toBeNull();
    expect(summary.warningAnnotation).toBeNull();
  });

  it('stops after 3 consecutive refusals with one clear stop line and emits a GitHub ::warning::', async () => {
    const requestedBids: Array<number | null> = [];
    const deputies: PhotoSyncDeputy[] = [1, 2, 3, 4, 5].map((n) =>
      makeDeputyRow({
        id: `dep-${n}`,
        short_name: `Deputy ${n}`,
        external_id: String(16000 + n),
        biography_id: 4000 + n,
        photo_url: null,
      })
    );

    const summary = await runPhotoSyncBatch(
      deputies,
      {
        downloadFn: async (bid) => {
          requestedBids.push(bid);
          return { status: 'refused', httpStatus: 403, reason: 'Refused by source (HTTP 403)' };
        },
        uploadFn: async () => ({ success: true, url: 'https://example.supabase.co/unused.webp' }),
        updateDbFn: async () => ({ error: null }),
        sleepFn: async () => {},
      },
      { delayMs: 100 }
    );

    expect(requestedBids).toEqual([4001, 4002, 4003]);
    expect(summary.processed).toBe(3);
    expect(summary.refused).toBe(3);
    expect(summary.stored).toBe(0);
    expect(summary.noPhotoAtSource).toBe(0);
    expect(summary.stoppedAfterRefusals).toBe(true);
    expect(summary.stopLine).toBe(
      'Stopping photo sync after 3 consecutive refusals from app.parlamento.pt (HTTP 403).'
    );
    expect(summary.warningAnnotation).toStartWith('::warning::');
    expect(summary.warningAnnotation).toContain('3 refused');
    expect(summary.warningAnnotation).toContain('0 stored');
    expect(summary.warningAnnotation).toContain('stopped after 3 consecutive refusals');
  });

  it('resets the consecutive refusal counter on a non-refusal response while still emitting ::warning::', async () => {
    const requestedBids: Array<number | null> = [];
    const deputies: PhotoSyncDeputy[] = [1, 2, 3, 4].map((n) =>
      makeDeputyRow({
        id: `dep-${n}`,
        short_name: `Deputy ${n}`,
        external_id: String(16000 + n),
        biography_id: 5000 + n,
        photo_url: null,
      })
    );

    const summary = await runPhotoSyncBatch(
      deputies,
      {
        downloadFn: async (bid) => {
          requestedBids.push(bid);
          if (bid === 5003) {
            return { status: 'no_photo', httpStatus: 302, reason: 'placeholder' };
          }
          return { status: 'refused', httpStatus: 403, reason: 'HTTP 403' };
        },
        uploadFn: async () => ({ success: true, url: 'https://example.supabase.co/unused.webp' }),
        updateDbFn: async () => ({ error: null }),
        sleepFn: async () => {},
      },
      { delayMs: 0 }
    );

    expect(requestedBids).toEqual([5001, 5002, 5003, 5004]);
    expect(summary.stoppedAfterRefusals).toBe(false);
    expect(summary.stopLine).toBeNull();
    expect(summary.refused).toBe(3);
    expect(summary.noPhotoAtSource).toBe(1);
    expect(summary.warningAnnotation).toStartWith('::warning::');
    expect(summary.warningAnnotation).toContain('3 refused');
  });

  it('never clears an existing stored Supabase URL even when force=true encounters no_photo', async () => {
    const dbUpdates: Array<{ deputyId: string; photoUrl: string | null }> = [];
    const deputies: PhotoSyncDeputy[] = [
      makeDeputyRow({
        id: 'dep-stored',
        external_id: '16848',
        biography_id: 4405,
        photo_url: 'https://example.supabase.co/storage/v1/object/public/deputy-photos/16848.jpg',
      }),
    ];

    const summary = await runPhotoSyncBatch(
      deputies,
      {
        downloadFn: async () => ({
          status: 'no_photo',
          httpStatus: 302,
          reason: 'Redirected to placeholder (nophoto.jpg)',
        }),
        uploadFn: async () => ({ success: true, url: 'https://example.supabase.co/unused.webp' }),
        updateDbFn: async (deputyId, photoUrl) => {
          dbUpdates.push({ deputyId, photoUrl });
          return { error: null };
        },
        sleepFn: async () => {},
      },
      { force: true, delayMs: 0 }
    );

    expect(summary.noPhotoAtSource).toBe(1);
    expect(dbUpdates).toHaveLength(0);
  });

  it('runs strictly sequentially (never overlaps requests) and supports dry-run without writes', async () => {
    const validPng = await makeNoisyPng(300, 350);
    let inFlight = 0;
    let maxInFlight = 0;
    let uploadCalls = 0;
    let dbCalls = 0;

    const deputies: PhotoSyncDeputy[] = [1, 2].map((n) =>
      makeDeputyRow({
        id: `dep-${n}`,
        external_id: String(16100 + n),
        biography_id: 6000 + n,
        photo_url: null,
      })
    );

    const summary = await runPhotoSyncBatch(
      deputies,
      {
        downloadFn: async (bid) => {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise((r) => setTimeout(r, 10));
          inFlight--;
          return {
            status: 'ok',
            buffer: validPng,
            url: `https://app.parlamento.pt/webutils/getimage.aspx?id=${bid}&type=deputado`,
          };
        },
        uploadFn: async () => {
          uploadCalls++;
          return { success: true, url: 'https://example.supabase.co/unused.webp' };
        },
        updateDbFn: async () => {
          dbCalls++;
          return { error: null };
        },
        sleepFn: async () => {},
      },
      { dryRun: true, delayMs: 0 }
    );

    expect(maxInFlight).toBe(1);
    expect(uploadCalls).toBe(0);
    expect(dbCalls).toBe(0);
    expect(summary.stored).toBe(2);
    expect(summary.errors).toBe(0);
  });
});
