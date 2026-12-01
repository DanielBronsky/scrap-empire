import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { analytics, session } from './state/store';
import { App } from './App';
import './styles.css';

const launched = performance.now();
analytics.track('game_launched', { ua_mobile: /Mobi|Android/i.test(navigator.userAgent) });
session.start();

// Errors are reported, never rethrown into gameplay.
window.addEventListener('error', (e) => analytics.track('game_error', { message: String(e.message).slice(0, 200) }));
window.addEventListener('unhandledrejection', (e) => analytics.track('game_error', { message: String(e.reason).slice(0, 200) }));

let first = true;
window.addEventListener(
  'pointerdown',
  () => {
    session.interaction();
    if (first) {
      first = false;
      analytics.track('first_interaction', { ms_since_launch: Math.round(performance.now() - launched) });
    }
  },
  { capture: true, passive: true },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
