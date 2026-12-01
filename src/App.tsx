import { manifest } from './manifest';
import { LeftPanel } from './ui/LeftPanel';
import { RightPanel } from './ui/RightPanel';
import { ViewportToolbar } from './ui/ViewportToolbar';
import { Viewport } from './viewer/Viewport';

export function App() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" />
          SCRAP EMPIRE <span className="brand-sub">ASSET LAB</span>
        </div>
        <div className="topbar-meta">
          {manifest.libraries.length} libraries · {manifest.models.length} models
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
