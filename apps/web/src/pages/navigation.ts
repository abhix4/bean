import { useEffect, useState } from 'react';

export const paths = {
  home: '/',
  records: '/records',
  logs: '/records/logs',
  documents: '/records/documents',
  reports: '/records/reports',
  agent: '/ask-bean',
  medicines: '/medicines',
  profile: '/profile',
  knowledge: '/knowledge',
} as const;

export const pathname = () => window.location.pathname.replace(/\/+$/, '') || '/';

function readLocation() {
  return { path: pathname(), search: window.location.search };
}

export function usePageLocation() {
  const [location, setLocation] = useState(readLocation);
  useEffect(() => {
    const syncLocation = () => setLocation(readLocation());
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);

  function navigate(href: string) {
    if (
      href !==
      window.location.pathname + window.location.search + window.location.hash
    ) {
      window.history.pushState({ beanFrom: pathname() }, '', href);
      setLocation(readLocation());
    }
    window.scrollTo(0, 0);
  }

  function goBack(fallback: string) {
    const from = window.history.state?.beanFrom;
    if (from && from !== pathname()) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, '', fallback);
    setLocation(readLocation());
    window.scrollTo(0, 0);
  }

  return { ...location, navigate, goBack };
}
