import { BookOpen, Palette, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { ReactNode } from 'react';
import { env } from '../../shared/config/env';
import { clearAuthSession, getAuthClaims } from '../../shared/lib/authSession';

export function AppShell({ children }: { children: ReactNode }) {
  const claims = getAuthClaims();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <NavLink to="/" className="brand">
            <span className="brand__mark">
              <Palette size={22} aria-hidden />
            </span>
            <span className="brand__text">
              Deeping
              <small>Creative Studio</small>
            </span>
          </NavLink>
          <nav className="app-nav" aria-label="Main navigation">
            <NavLink to="/">Home</NavLink>
            <NavLink to="/painting">3D Painting</NavLink>
            <NavLink to="/story">
              <BookOpen size={16} aria-hidden />
              <span>Story Maker</span>
            </NavLink>
          </nav>
          {env.enableAdmin ? (
            <NavLink to="/admin/models" className="app-admin-link">
              <Settings size={16} aria-hidden />
              <span>Admin</span>
            </NavLink>
          ) : null}
          <div className="app-auth">
            {claims ? (
              <button
                type="button"
                onClick={() => {
                  clearAuthSession();
                  if (env.cognitoLogoutUrl) {
                    window.location.href = env.cognitoLogoutUrl;
                  } else {
                    window.location.reload();
                  }
                }}
              >
                Sign out
              </button>
            ) : env.cognitoLoginUrl ? (
              <a href={env.cognitoLoginUrl}>Sign in</a>
            ) : (
              <span>Guest</span>
            )}
          </div>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}
