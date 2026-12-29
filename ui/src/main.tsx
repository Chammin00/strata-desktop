import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import DesktopShell from './DesktopShell';
import FoldShell from './FoldShell';
import LibraryWing from './LibraryWing';
import WorkspaceApp from './WorkspaceApp';
import { isAndroidApp } from './utils/apiBase';
import './styles.css';
import './desktop-shell.css';
import './workspace.css';

const params = new URLSearchParams(window.location.search);
const mode = params.get('mode');

function RootView() {
  if (mode === 'workspace') return <WorkspaceApp />;
  if (mode === 'library-wing') return <LibraryWing />;
  if (mode === 'mobile-classic') return <App />;
  if (mode === 'desktop') return <DesktopShell />;
  if (mode === 'fold' || isAndroidApp()) return <FoldShell />;
  return <DesktopShell />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootView />
  </StrictMode>
);
