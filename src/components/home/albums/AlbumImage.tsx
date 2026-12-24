import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { getSignedAlbumPhotoUrl } from '@/utils/getSignedAlbumPhotoUrl';
import { cn } from '@/lib/utils';

/** a link that can be shown for a stored photo (private files need a signed one) */
export async function openPhoto(ref: string): Promise<string | null> {
  const elsewhere = /^(data:|blob:)/.test(ref) || (/^https?:/.test(ref) && !ref.includes('/storage/v1/object/'));
  return elsewhere ? ref : getSignedAlbumPhotoUrl(ref);
}

/** signed links for many photos at once, by ref */
export function usePhotoLinks(refs: string[]): Record<string, string> {
  const [links, setLinks] = useState<Record<string, string>>({});
  const key = refs.join('|');
  useEffect(() => {
    let cancelled = false;
    void Promise.all(refs.map(async r => [r, await openPhoto(r)] as const)).then(found => {
      if (!cancelled) setLinks(Object.fromEntries(found.filter((f): f is [string, string] => !!f[1])));
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return links;
}

/** a stored photo; a calm placeholder while it loads, or if it is gone */
export function AlbumImage({ url, alt, className }: { url?: string; alt: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) {
    return (
      <span role="img" aria-label={alt} data-photo-missing={url ? '' : undefined} className={cn('grid place-items-center bg-gradient-to-br from-rose-100 to-pink-50 text-rose-300', className)}>
        <ImageIcon className="h-8 w-8" />
      </span>
    );
  }
  return <img src={url} alt={alt} loading="lazy" onError={() => setBroken(url)} className={cn('object-cover', className)} />;
}
