import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startUpdateChecks } from './lib/appUpdate';
import './styles/index.css';

// Registered after the page's load event, so precaching never competes with the first paint.
startUpdateChecks();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
