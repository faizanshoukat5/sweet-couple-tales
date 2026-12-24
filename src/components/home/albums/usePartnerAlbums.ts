import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { AlbumMemory, AlbumPhotoRow, MemoryLink } from '@/lib/albums';
import type { AlbumRow } from './useAlbumLibrary';

export type SharedMemory = AlbumMemory & { content?: string | null; user_id?: string };

export interface PartnerAlbums {
  name: string;
  albums: AlbumRow[];
  links: MemoryLink[];
  photos: AlbumPhotoRow[];
  /** only the memories that are in one of those albums (theirs, and any of yours they put there) */
  memories: SharedMemory[];
}

/** Your partner's albums, to look at only (the database hands them out through partner_albums). Null when there is no partner. */
export function usePartnerAlbums() {
  const { user } = useAuth();
  const [partner, setPartner] = useState<PartnerAlbums | null>(null);
  const [loading, setLoading] = useState(true);
  const uid = user?.id;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void supabase.rpc('partner_albums').then(({ data, error }) => {
      if (cancelled) return;
      if (error) console.warn('Could not load your partner\'s albums:', error.message);
      const found = data as unknown as (Omit<PartnerAlbums, 'name'> & { name: string | null }) | null;
      setPartner(found && Array.isArray(found.albums) ? { ...found, name: found.name || 'your partner' } : null);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [uid]);

  return { partner, loading };
}
