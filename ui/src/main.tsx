import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import DesktopShell from './DesktopShell';
import LibraryWing from './LibraryWing';
import WorkspaceApp from './WorkspaceApp';
import './styles.css';
import './desktop-shell.css';
import './workspace.css';

const params = new URLSearchParams(window.location.search);
const mode = params.get('mode');

function RootView() {
  if (mode === 'workspace') return <WorkspaceApp />;
  if (mode === 'library-wing') return <LibraryWing />;
  if (mode === 'mobile-classic') return <App />;
  return <DesktopShell />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootView />
  </StrictMode>
);
