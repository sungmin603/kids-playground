import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getArtworks } from './api';

describe('artwork api', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('normalizes saved artwork rows from the backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'artwork-1',
            title: 'Fox painting',
            model: 'Fox',
            axis: 'front',
            status: 'saved',
            visibility: 'private',
            painted_url: '/static/target_models/Fox/painted_front.png',
            canvas_state_url: '/static/target_models/Fox/canvas_state_front.png',
            created_at: '2026-05-03T00:00:00Z',
            updated_at: '2026-05-03T00:01:00Z',
          },
        ]),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    await expect(getArtworks()).resolves.toEqual([
      expect.objectContaining({
        id: 'artwork-1',
        title: 'Fox painting',
        modelSlug: 'Fox',
        axis: 'front',
        visibility: 'private',
        paintedUrl: '/static/target_models/Fox/painted_front.png',
      }),
    ]);
  });
});
