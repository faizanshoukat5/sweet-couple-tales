import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { photoKey, type AlbumPhotoRow, type MemoryLink } from '@/lib/albums';
import { shrinkPhoto } from '@/lib/shrinkPhoto';

export interface AlbumRow {
  id: string;
  user_id: string | null;
  name: string;
  description: string | null;
  cover_photo: string | null;
  created_at: string | null;
}

export interface NewAlbum {
  name: string;
  description: string;
  memoryIds: string[];
  files: File[];
  /** a stored photo to use as the cover, or the position of one of `files` */
  cover: string | number | null;
}

type Progress = (done: number, total: number) => void;
const fail = (error: { message: string } | null) => { if (error) throw new Error(error.message); };

/**
 * Your albums with what is in them, and everything you can do to them. Three reads for all albums together (not three per
 * album). `load: false` is for screens that only create one.
 */
export function useAlbumLibrary({ load = true }: { load?: boolean } = {}) {
  const { user } = useAuth();
  const uid = user?.id;
  const [albums, setAlbums] = useState<AlbumRow[]>([]);
  const [links, setLinks] = useState<MemoryLink[]>([]);
  const [photos, setPhotos] = useState<AlbumPhotoRow[]>([]);
  const [loading, setLoading] = useState(load);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    if (!uid) return;
    const [a, l, p] = await Promise.all([
      supabase.from('albums').select('id, user_id, name, description, cover_photo, created_at').eq('user_id', uid).order('created_at', { ascending: false }),
      supabase.from('album_memories').select('album_id, memory_id'),
      supabase.from('album_photos').select('id, album_id, url').order('created_at', { ascending: true }),
    ]);
    if (a.error || l.error || p.error) {
      console.error('Could not load albums:', a.error ?? l.error ?? p.error);
      setFailed(true);
    } else {
      setFailed(false);
      setAlbums((a.data ?? []) as AlbumRow[]);
      setLinks((l.data ?? []) as MemoryLink[]);
      setPhotos((p.data ?? []) as AlbumPhotoRow[]);
    }
    setLoading(false);
  }, [uid]);

  useEffect(() => { if (load) void reload(); }, [load, reload]);

  /** shrink and store photos from the device; returns their storage paths in the same order (all of them, or it throws) */
  const upload = useCallback(async (albumId: string, files: File[], stored: string[], progress?: Progress) => {
    for (const [i, file] of files.entries()) {
      progress?.(i, files.length);
      const blob = await shrinkPhoto(file);
      const path = `${uid}/albums/${albumId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
      fail((await supabase.storage.from('album-photos').upload(path, blob, { contentType: 'image/jpeg' })).error);
      stored.push(path);
      fail((await supabase.from('album_photos').insert([{ album_id: albumId, url: path }])).error);
    }
    return stored;
  }, [uid]);

  /** all or nothing: if any part fails the half-made album is removed again, and the error is passed on */
  const create = useCallback(async (input: NewAlbum, progress?: Progress): Promise<string> => {
    if (!uid) throw new Error('Please sign in again.');
    const { data, error } = await supabase
      .from('albums')
      .insert([{ user_id: uid, name: input.name.trim(), description: input.description.trim() || null, cover_photo: typeof input.cover === 'string' ? input.cover : null }])
      .select('id')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'The album was not saved.');
    const albumId = data.id as string;
    const stored: string[] = [];
    try {
      if (input.memoryIds.length) fail((await supabase.from('album_memories').insert(input.memoryIds.map(memory_id => ({ album_id: albumId, memory_id })))).error);
      await upload(albumId, input.files, stored, progress);
      if (typeof input.cover === 'number' && stored[input.cover]) fail((await supabase.from('albums').update({ cover_photo: stored[input.cover] }).eq('id', albumId)).error);
      return albumId;
    } catch (err) {
      if (stored.length) await supabase.storage.from('album-photos').remove(stored);
      await supabase.from('albums').delete().eq('id', albumId);
      throw err;
    }
  }, [uid, upload]);

  const add = useCallback(async (albumId: string, memoryIds: string[], files: File[], progress?: Progress) => {
    const have = new Set(links.filter(l => l.album_id === albumId).map(l => l.memory_id));
    const fresh = memoryIds.filter(id => !have.has(id));
    try {
      if (fresh.length) fail((await supabase.from('album_memories').insert(fresh.map(memory_id => ({ album_id: albumId, memory_id })))).error);
      await upload(albumId, files, [], progress);
    } finally {
      await reload(); // whatever did get saved is shown
    }
  }, [links, upload, reload]);

  const update = useCallback(async (albumId: string, patch: { name?: string; description?: string | null; cover_photo?: string | null }) => {
    fail((await supabase.from('albums').update(patch).eq('id', albumId)).error);
    await reload();
  }, [reload]);

  /** if the cover is one of these pictures, the album goes back to showing its first one */
  const dropCover = useCallback(async (albumId: string, refs: string[]) => {
    const cover = albums.find(a => a.id === albumId)?.cover_photo;
    if (cover && refs.map(photoKey).includes(photoKey(cover))) await supabase.from('albums').update({ cover_photo: null }).eq('id', albumId);
  }, [albums]);

  const removeMemory = useCallback(async (albumId: string, memoryId: string, refs: string[]) => {
    fail((await supabase.from('album_memories').delete().eq('album_id', albumId).eq('memory_id', memoryId)).error);
    await dropCover(albumId, refs);
    await reload();
  }, [dropCover, reload]);

  /** only files uploaded into this album are deleted from storage: a memory's own photo is never touched */
  const ownFiles = useCallback((albumId: string, urls: string[]) => urls.map(photoKey).filter(k => k.startsWith(`album-photos/${uid}/albums/${albumId}/`)).map(k => k.slice('album-photos/'.length)), [uid]);

  const removePhoto = useCallback(async (photo: AlbumPhotoRow) => {
    fail((await supabase.from('album_photos').delete().eq('id', photo.id)).error);
    const files = ownFiles(photo.album_id, [photo.url]);
    if (files.length) await supabase.storage.from('album-photos').remove(files);
    await dropCover(photo.album_id, [photo.url]);
    await reload();
  }, [dropCover, ownFiles, reload]);

  const destroy = useCallback(async (albumId: string) => {
    const files = ownFiles(albumId, photos.filter(p => p.album_id === albumId).map(p => p.url));
    fail((await supabase.from('albums').delete().eq('id', albumId)).error);
    if (files.length) await supabase.storage.from('album-photos').remove(files);
    await reload();
  }, [photos, ownFiles, reload]);

  return { albums, links, photos, loading, failed, reload, create, add, update, removeMemory, removePhoto, destroy };
}
