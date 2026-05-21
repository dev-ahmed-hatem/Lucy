import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom';

import { App } from './App';
import { BootGate } from './components/BootGate';
import { WizardProbe } from './pages/WizardProbe';
import { WizardDeps } from './pages/WizardDeps';
import { WizardRecommend } from './pages/WizardRecommend';
import { WizardInstall } from './pages/WizardInstall';
import { WizardModel } from './pages/WizardModel';
import { WizardGitHub } from './pages/WizardGitHub';
import { WizardApiKeys } from './pages/WizardApiKeys';
import { WizardLaunch } from './pages/WizardLaunch';
import { Chat } from './pages/Chat';
import { Settings } from './pages/Settings';

import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <BootGate>
      <Routes>
        <Route element={<App />}>
          <Route index element={<Navigate to="/wizard/probe" replace />} />
          <Route path="/wizard/probe"     element={<WizardProbe />} />
          <Route path="/wizard/recommend" element={<WizardRecommend />} />
          <Route path="/wizard/install"   element={<WizardInstall />} />
          <Route path="/wizard/model"     element={<WizardModel />} />
          <Route path="/wizard/github"    element={<WizardGitHub />} />
          <Route path="/wizard/apikeys"   element={<WizardApiKeys />} />
          <Route path="/wizard/launch"    element={<WizardLaunch />} />
          <Route path="/wizard/deps"      element={<WizardDeps />} />
          <Route path="/chat"             element={<Chat />} />
          <Route path="/settings"         element={<Settings />} />
        </Route>
      </Routes>
      </BootGate>
    </HashRouter>
  </React.StrictMode>,
);
