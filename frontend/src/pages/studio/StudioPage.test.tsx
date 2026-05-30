import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudioPage } from './StudioPage';

vi.mock('../../features/paint-canvas/PaintCanvas', () => ({
  PaintCanvas: () => <div aria-label="Paint canvas" />,
}));

vi.mock('../../widgets/viewer-panel/ViewerPanel', () => ({
  ViewerPanel: () => <div>3D Preview</div>,
}));

describe('StudioPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads a model project and renders the studio controls', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'rocket_ship',
          display_name: 'Rocket Ship',
          ready: true,
          projection_url: '/assets/projection_front.png',
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/studio/rocket_ship']}>
          <Routes>
            <Route path="/studio/:modelSlug" element={<StudioPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Rocket Ship' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Brush' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });
});
