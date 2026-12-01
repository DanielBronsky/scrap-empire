import { useEffect } from 'react';
import { manifest } from './manifest';
import { useLab, type LabMode } from './store';
import { Segmented } from './ui/controls';
import { LeftPanel } from './ui/LeftPanel';
import { RightPanel } from './ui/RightPanel';
import { ViewportToolbar } from './ui/ViewportToolbar';
import { Viewport } from './viewer/Viewport';

/** C = flip Original/Styled materials (quick A/B comparison). */
function useCompareShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'c' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      const { view, setView } = useLab.getState();
      setView('look', view.look === 'styled' ? 'original' : 'styled');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  const mode = useLab((s) => s.mode);
  useCompareShortcut();
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" />
          SCRAP EMPIRE <span className="brand-sub">ASSET LAB</span>
        </div>
        <Segmented<LabMode>
          options={[
            { value: 'lab', label: 'Asset Lab' },
            { value: 'yard', label: 'Demo Yard' },
          ]}
          value={mode}
          onChange={(m) => useLab.getState().setMode(m)}
        />
        <div className="topbar-meta">
          {manifest.libraries.length} libraries · {manifest.models.length} models · internal tool
        </div>
      </header>
      <LeftPanel />
      <main className="viewport">
        <Viewport />
        <ViewportToolbar />
      </main>
      <RightPanel />
    </div>
  );
}
