import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom';

import { App } from './App';
import { WizardProbe } from './pages/WizardProbe';
import { WizardDeps } from './pages/WizardDeps';
import { WizardRecommend } from './pages/WizardRecommend';
import { ChatPlaceholder } from './pages/ChatPlaceholder';

import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <Routes>
        <Route element={<App />}>
          <Route index element={<Navigate to="/wizard/probe" replace />} />
          <Route path="/wizard/probe" element={<WizardProbe />} />
          <Route path="/wizard/deps" element={<WizardDeps />} />
          <Route path="/wizard/recommend" element={<WizardRecommend />} />
          <Route path="/chat" element={<ChatPlaceholder />} />
        </Route>
      </Routes>
    </HashRouter>
  </React.StrictMode>,
);
