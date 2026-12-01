import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDevHooks } from './devHooks';
import './styles.css';

// Automation hooks for scripts/verify-lab.mjs (dev server only; tree-shaken from builds).
if (import.meta.env.DEV) installDevHooks();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
