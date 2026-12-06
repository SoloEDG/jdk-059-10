import { useEffect, useState } from 'react';
import { AfterglowWorkspace } from '../features/afterglow';
import { FacadeWorkspace } from './FacadeWorkspace';

type StudioMode = 'afterglow' | 'facade';

const MODE_KEY = '幕面-studio-mode';

function initialMode(): StudioMode {
  try {
    return window.localStorage.getItem(MODE_KEY) === 'facade' ? 'facade' : 'afterglow';
  } catch {
    return 'afterglow';
  }
}

export function Workspace() {
  const [mode, setMode] = useState<StudioMode>(initialMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(MODE_KEY, mode);
    } catch {
      // The mode switch still works without persistence.
    }
  }, [mode]);

  return mode === 'afterglow'
    ? <AfterglowWorkspace onOpenFacade={() => setMode('facade')} />
    : <FacadeWorkspace onOpenAfterglow={() => setMode('afterglow')} />;
}
