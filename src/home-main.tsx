import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { HomePage } from './components/HomePage';

if (window.location.pathname === '/dashboard') {
  window.location.replace('/dashboard.html' + window.location.search);
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HomePage />
    </StrictMode>
  );
}
