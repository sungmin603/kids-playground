import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppProviders } from './providers/AppProviders';
import { RouteErrorBoundary } from './providers/RouteErrorBoundary';
import { env } from '../shared/config/env';
import { AppShell } from '../widgets/shell/AppShell';
import { HomePage } from '../pages/home/HomePage';
import { PaintingPage } from '../pages/painting/PaintingPage';
import { KidsBookPage } from '../pages/kids-book/KidsBookPage';
import { PrintableMakerPage } from '../pages/printable/PrintableMakerPage';
import { SceneMakerPage } from '../pages/scene-maker/SceneMakerPage';
import { PermissionDeniedPage } from '../pages/permission-denied/PermissionDeniedPage';
import { AuthCallbackPage } from '../pages/auth/AuthCallbackPage';

const StudioPage = lazy(() =>
  import('../pages/studio/StudioPage').then((module) => ({ default: module.StudioPage })),
);
const AdminModelsPage = lazy(() =>
  import('../pages/admin-models/AdminModelsPage').then((module) => ({
    default: module.AdminModelsPage,
  })),
);

export function App() {
  return (
    <AppProviders>
      <RouteErrorBoundary>
        <AppShell>
          <Suspense fallback={<div className="route-fallback">Loading studio...</div>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/painting" element={<PaintingPage />} />
              <Route path="/gallery" element={<Navigate to="/painting?view=gallery" replace />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/story" element={<KidsBookPage />} />
              <Route path="/printable" element={<PrintableMakerPage />} />
              <Route path="/scene" element={<SceneMakerPage />} />
              <Route path="/next" element={<Navigate to="/story" replace />} />
              <Route path="/studio/:modelSlug" element={<StudioPage />} />
              <Route
                path="/admin/models"
                element={
                  env.enableAdmin ? (
                    <AdminModelsPage />
                  ) : (
                    <PermissionDeniedPage feature="admin_models" />
                  )
                }
              />
              <Route path="/admin" element={<Navigate to="/admin/models" replace />} />
              <Route path="/permission-denied" element={<PermissionDeniedPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>
      </RouteErrorBoundary>
    </AppProviders>
  );
}
