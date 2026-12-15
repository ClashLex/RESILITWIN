import { useEffect, useState } from 'react';
import { readWorkspaceLocation, workspaceHref } from '../utils/workspaceLocation.js';

export default function useWorkspaceNavigation() {
  const [route, setRoute] = useState(() => readWorkspaceLocation(window.location.href));

  useEffect(() => {
    function onBackOrForward() {
      setRoute(readWorkspaceLocation(window.location.href));
    }
    window.addEventListener('popstate', onBackOrForward);
    return () => window.removeEventListener('popstate', onBackOrForward);
  }, []);

  function hrefFor(view, machine = route.machine, eventHistory = false, eventId = null) {
    return workspaceHref(window.location.href, { view, machine, eventHistory, eventId });
  }

  function navigate(view, { machine = route.machine, eventHistory = false, eventId = null, focus = true } = {}) {
    const href = hrefFor(view, machine, eventHistory, eventId);
    const current = window.location;
    if (href !== `${current.pathname}${current.search}${current.hash}`) {
      window.history.pushState(null, '', href);
      setRoute(readWorkspaceLocation(window.location.href));
    }
    if (focus && !eventHistory) {
      window.scrollTo(0, 0);
      document.getElementById('workspace-main')?.focus({ preventScroll: true });
    }
  }

  return { route, hrefFor, navigate };
}
