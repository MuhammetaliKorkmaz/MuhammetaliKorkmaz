import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/kufam/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-mono/wght.css';
import './design/theme'; // tokenları yazar; stilden önce
import './design/base.css';
import { App } from './app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
