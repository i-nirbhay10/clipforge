import { useEffect, useState } from 'react';
import { getOrGenerateThumbnail } from '../services/deviceMediaService';
import { DeviceMediaKind } from '../types';

export function useMediaThumbnail(
  uri: string,
  mediaType: DeviceMediaKind,
  initialThumbnailUri?: string | null,
): string | null {
  const [thumbnailUri, setThumbnailUri] = useState<string | null>(
    initialThumbnailUri ?? (mediaType === 'photo' ? uri : null),
  );

  useEffect(() => {
    let isMounted = true;

    if (initialThumbnailUri) {
      setThumbnailUri(initialThumbnailUri);
      return;
    }

    if (mediaType === 'photo') {
      setThumbnailUri(uri);
      return;
    }

    getOrGenerateThumbnail(uri, 0).then(resolved => {
      if (isMounted && resolved) {
        setThumbnailUri(resolved);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [initialThumbnailUri, mediaType, uri]);

  return thumbnailUri;
}
