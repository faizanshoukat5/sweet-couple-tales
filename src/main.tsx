// first: it notes a password-reset link before the Supabase client reads the address away
import './lib/recovery'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { registerWorker } from './lib/pushClient'

// the service worker (public/sw.js) is what puts notifications in the phone's panel; it only works on https / localhost
void registerWorker();

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
