import { Castle, Cloud, Flower2, Sparkles, Star, Trees, Waves } from 'lucide-react';
import { ReactNode } from 'react';
import { useState } from 'react';
import { serviceCatalog } from '../../entities/service/catalog';
import { Button } from '../../shared/ui/Button';
import { StatusBadge } from '../../shared/ui/StatusBadge';

type SceneBackground = 'garden' | 'sea' | 'castle';

const backgrounds: Array<{ id: SceneBackground; label: string; icon: ReactNode }> = [
  { id: 'garden', label: 'Garden', icon: <Trees size={22} aria-hidden /> },
  { id: 'sea', label: 'Sea', icon: <Waves size={22} aria-hidden /> },
  { id: 'castle', label: 'Castle', icon: <Castle size={22} aria-hidden /> },
];

const stickers = [
  { id: 'star', label: 'Star', icon: <Star size={24} aria-hidden /> },
  { id: 'cloud', label: 'Cloud', icon: <Cloud size={24} aria-hidden /> },
  { id: 'flower', label: 'Flower', icon: <Flower2 size={24} aria-hidden /> },
  { id: 'sparkle', label: 'Sparkle', icon: <Sparkles size={24} aria-hidden /> },
];

export function SceneMakerPage() {
  const [background, setBackground] = useState<SceneBackground>('garden');
  const [activeStickers, setActiveStickers] = useState(['star', 'cloud', 'flower']);
  const service = serviceCatalog.find((item) => item.id === 'scene');

  function toggleSticker(id: string) {
    setActiveStickers((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <section className="maker-page scene-maker-page">
      <div className="maker-heading">
        <div>
          <p className="eyebrow">Sticker Scene Maker</p>
          <h1>Build one bright scene.</h1>
          <p>Choose a background, add friendly stickers, and use it as a story idea.</p>
        </div>
        {service ? <StatusBadge label={service.status} tone="processing" /> : null}
      </div>

      <div className="maker-grid">
        <section className="maker-options" aria-label="Scene choices">
          <div className="scene-choice-group">
            <h2>Background</h2>
            {backgrounds.map((item) => (
              <button
                key={item.id}
                type="button"
                className="maker-option-card"
                aria-pressed={item.id === background}
                onClick={() => setBackground(item.id)}
              >
                <span>{item.icon}</span>
                <strong>{item.label}</strong>
              </button>
            ))}
          </div>
          <div className="scene-choice-group">
            <h2>Stickers</h2>
            {stickers.map((item) => (
              <button
                key={item.id}
                type="button"
                className="maker-option-card"
                aria-pressed={activeStickers.includes(item.id)}
                onClick={() => toggleSticker(item.id)}
              >
                <span>{item.icon}</span>
                <strong>{item.label}</strong>
              </button>
            ))}
          </div>
        </section>

        <section className={`scene-stage scene-stage--${background}`} aria-label="Scene preview">
          <div className="scene-sky" />
          <div className="scene-ground" />
          {activeStickers.map((id, index) => {
            const sticker = stickers.find((item) => item.id === id);
            if (!sticker) return null;
            return (
              <div key={id} className={`scene-sticker scene-sticker--${index + 1}`}>
                {sticker.icon}
                <span>{sticker.label}</span>
              </div>
            );
          })}
          <div className="maker-actions">
            <Button asLink="/story">Turn into story</Button>
            <Button variant="secondary" asLink="/printable">
              Make printable
            </Button>
          </div>
        </section>
      </div>
    </section>
  );
}
