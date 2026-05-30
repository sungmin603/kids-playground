import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getModelProject, processModel, savePaint } from './api';

describe('model api', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('normalizes the current FastAPI model project schema', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'bear',
          processed: true,
          axis: 'front',
          model_path: '/static/target_models/bear/bear.glb',
          projection_image: '/static/target_models/bear/projection_front.png',
          reference_image: '/static/target_models/bear/reference_front.png',
          projmap_image: '/static/target_models/bear/projmap_front.png',
          projection_mapping_data: '/static/target_models/bear/projection_mapping_front.json',
          diffuse_texture_image: '/static/target_models/bear/diffuse_origin.png',
          painted_url: '/static/target_models/bear/painted_front.png',
          canvas_state_url: '/static/target_models/bear/canvas_state_front.png',
          image_size: 1024,
          texture_size: 1024,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    const project = await getModelProject('bear', 'front');

    expect(project).toMatchObject({
      slug: 'bear',
      name: 'Bear',
      axis: 'front',
      isReady: true,
      projectionUrl: '/static/target_models/bear/projection_front.png',
      referenceUrl: '/static/target_models/bear/reference_front.png',
      modelUrl: '/static/target_models/bear/bear.glb',
      textureUrl: '/static/target_models/bear/diffuse_origin.png',
      paintedUrl: '/static/target_models/bear/painted_front.png',
      canvasStateUrl: '/static/target_models/bear/canvas_state_front.png',
      mappingUrl: '/static/target_models/bear/projmap_front.png',
      mapJsonUrl: '/static/target_models/bear/projection_mapping_front.json',
    });
  });

  it('sends save_paint payload as FastAPI form fields', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', painted_url: '/static/target_models/bear/painted_front.png', timestamp: 123, artwork_id: 'artwork-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const result = await savePaint('bear', 'front', 'data:image/png;base64,paint', 'data:image/png;base64,state');
    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body;

    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('axis')).toBe('front');
    expect((body as FormData).get('image')).toBe('data:image/png;base64,paint');
    expect((body as FormData).get('canvas_state')).toBe('data:image/png;base64,state');
    expect((request?.headers as Record<string, string>)['X-Request-Id']).toBeTruthy();
    expect((request?.headers as Record<string, string>)['X-Guest-Session-Id']).toBeTruthy();
    expect(result).toMatchObject({
      status: 'ok',
      paintedUrl: '/static/target_models/bear/painted_front.png',
      timestamp: 123,
      artworkId: 'artwork-1',
    });
  });

  it('sends selected projection renderer when processing a model', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', renderer: 'blender', requested_renderer: 'blender' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await processModel('/static/target_models/Car.gltf', 'top', 'blender');
    const request = fetchMock.mock.calls[0]?.[1];
    const body = request?.body;

    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('source_path')).toBe('/static/target_models/Car.gltf');
    expect((body as FormData).get('axis')).toBe('top');
    expect((body as FormData).get('renderer')).toBe('blender');
  });

  it('normalizes backend error envelopes with request ids', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'error',
          code: 'MODEL_NOT_FOUND',
          message: 'Project not found: bear',
          request_id: 'backend-request-id',
        }),
        {
          status: 404,
          headers: {
            'content-type': 'application/json',
            'x-request-id': 'backend-request-id',
          },
        },
      ),
    );

    await expect(getModelProject('bear', 'front')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      message: 'Project not found: bear',
      requestId: 'backend-request-id',
    });
  });
});
