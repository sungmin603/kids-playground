import { BookOpen, FileText, Palette, Printer, Shapes } from 'lucide-react';
import { ReactNode } from 'react';
import { useState } from 'react';
import { serviceCatalog } from '../../entities/service/catalog';
import { trackEvent } from '../../shared/lib/analytics';
import { Button } from '../../shared/ui/Button';
import { StatusBadge } from '../../shared/ui/StatusBadge';

type PrintableKind = 'coloring' | 'story' | 'cards';

const printableKinds: Array<{
  id: PrintableKind;
  title: string;
  description: string;
  icon: ReactNode;
}> = [
  {
    id: 'coloring',
    title: 'Coloring Sheet',
    description: 'A simple page with big shapes and wide empty spaces.',
    icon: <Palette size={22} aria-hidden />,
  },
  {
    id: 'story',
    title: 'Story Page',
    description: 'A printable story page for parent-child reading.',
    icon: <BookOpen size={22} aria-hidden />,
  },
  {
    id: 'cards',
    title: 'Character Cards',
    description: 'Small cards for naming, sorting, and pretend play.',
    icon: <Shapes size={22} aria-hidden />,
  },
];

export function PrintableMakerPage() {
  const [kind, setKind] = useState<PrintableKind>('coloring');
  const service = serviceCatalog.find((item) => item.id === 'printable');
  const selected = printableKinds.find((item) => item.id === kind) ?? printableKinds[0];

  function handlePrint() {
    trackEvent('printable_print_requested', { kind });
    window.print();
  }

  return (
    <section className="maker-page printable-maker-page">
      <div className="maker-heading">
        <div>
          <p className="eyebrow">Printable Maker</p>
          <h1>Make something to use away from the screen.</h1>
          <p>Choose a printable style, preview it, then print with a parent or teacher.</p>
        </div>
        {service ? <StatusBadge label={service.status} tone="processing" /> : null}
      </div>

      <div className="maker-grid">
        <section className="maker-options" aria-label="Printable choices">
          {printableKinds.map((item) => (
            <button
              key={item.id}
              type="button"
              className="maker-option-card"
              aria-pressed={item.id === kind}
              onClick={() => setKind(item.id)}
            >
              <span>{item.icon}</span>
              <strong>{item.title}</strong>
              <small>{item.description}</small>
            </button>
          ))}
        </section>

        <section className={`printable-preview printable-preview--${kind}`} aria-label="Printable preview">
          <div className="printable-sheet">
            <header>
              <FileText size={22} aria-hidden />
              <span>{selected.title}</span>
            </header>
            {kind === 'coloring' ? (
              <div className="printable-coloring-shapes">
                <span />
                <span />
                <span />
              </div>
            ) : kind === 'story' ? (
              <div className="printable-story-lines">
                <h2>Today we made a gentle story.</h2>
                <p>The little hero found a bright path and walked with a kind friend.</p>
                <p>Together, they learned that small brave choices can make a warm day.</p>
              </div>
            ) : (
              <div className="printable-card-grid">
                <span>Friend</span>
                <span>Place</span>
                <span>Feeling</span>
                <span>Lesson</span>
              </div>
            )}
          </div>
          <div className="maker-actions">
            <Button icon={<Printer size={18} />} onClick={handlePrint}>
              Print preview
            </Button>
            <Button variant="secondary" asLink="/story">
              Use Story Maker
            </Button>
          </div>
        </section>
      </div>
    </section>
  );
}
