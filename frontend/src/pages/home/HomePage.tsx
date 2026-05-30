import { BookOpen, Palette, Sparkles } from 'lucide-react';
import { creativeMissions, serviceCatalog } from '../../entities/service/catalog';
import { Button } from '../../shared/ui/Button';
import { StatusBadge } from '../../shared/ui/StatusBadge';

export function HomePage() {
  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero__icon">
          <Palette size={28} aria-hidden />
        </div>
        <div className="home-hero__copy">
          <p className="eyebrow">Deeping</p>
          <h1>Made for children to paint, imagine, and make gentle stories.</h1>
          <p>Start with 3D Painting or open Story Maker.</p>
        </div>
        <div className="home-hero__actions">
          <Button asLink="/painting">Open 3D Painting</Button>
          <Button asLink="/story" variant="secondary" icon={<BookOpen size={18} />}>
            Open Story Maker
          </Button>
        </div>
      </section>

      <section className="creative-missions" aria-label="Creative missions">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">Today</p>
            <h2>Creative missions</h2>
          </div>
          <Sparkles size={22} aria-hidden />
        </div>
        <div className="mission-grid">
          {creativeMissions.map((mission) => (
            <a key={mission.id} href={mission.route} className="mission-card">
              <strong>{mission.title}</strong>
              <span>{mission.prompt}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="service-catalog-section" aria-label="Deeping services">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">Services</p>
            <h2>Choose a creative space</h2>
          </div>
        </div>
        <div className="service-catalog-grid">
          {serviceCatalog
            .filter((service) => service.id !== 'story_theater')
            .map((service) => (
              <a key={service.id} href={service.route} className="service-catalog-card">
                <div>
                  <StatusBadge label={service.status} tone={service.status === 'public' ? 'success' : 'processing'} />
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                </div>
                <span>{service.primaryAction}</span>
              </a>
            ))}
        </div>
      </section>
    </div>
  );
}
