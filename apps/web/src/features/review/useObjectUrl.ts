import { useEffect, useState } from 'react';

// Creating URLs only after a render commits also covers downloads that finish after navigation.
export function useObjectUrl(blob: Blob | null) {
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreview({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return preview?.blob === blob ? preview.url : '';
}
