import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from '@/hooks/use-toast';

export interface Memory {
  id: string;
  user_id: string;
  title: string;
  content?: string;
  memory_date: string;
  photos: string[];
  tags: string[];
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  cover_photo?: string | null; // storage path of chosen cover
  /** your partner can see it (the default). Missing on a database without sharing yet. */
  shared?: boolean;
}

export interface CreateMemoryData {
  shared?: boolean;
  title: string;
  content?: string;
  memory_date: string;
  photos?: string[];
  tags?: string[];
  is_favorite?: boolean;
  cover_photo?: string | null;
}

// every screen keeps its own copy of the list, so a change made in one (the add form, say) is passed to the others
type Change = { save: Memory } | { remove: string };
const listeners = new Set<(change: Change) => void>();
const announce = (change: Change) => listeners.forEach(listener => listener(change));

export const useMemories = () => {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchMemories = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('memories')
        .select('*')
        .order('memory_date', { ascending: false });

      if (error) throw error;
      const normalized: Memory[] = [];
      const updates: { id: string; photos: string[]; cover_photo?: string | null }[] = [];
      (data || []).forEach((m: any) => {
        const originalPhotos: string[] = m.photos || [];
        let changed = false;
        const converted = originalPhotos.map(p => {
          if (p && p.includes('/storage/v1/object/public/memory-photos/')) {
            const path = p.split('/storage/v1/object/public/memory-photos/')[1];
            if (path) { changed = true; return path; }
          }
          return p;
        });
        let cover = m.cover_photo;
        if (!cover && converted.length > 0) {
          cover = converted[0];
          changed = true; // ensure we persist cover
        } else if (cover && cover.includes('/storage/v1/object/public/memory-photos/')) {
          const cpath = cover.split('/storage/v1/object/public/memory-photos/')[1];
            if (cpath) { cover = cpath; changed = true; }
        }
        if (changed) {
          updates.push({ id: m.id, photos: converted, cover_photo: cover });
        }
        normalized.push({ ...m, photos: converted, cover_photo: cover });
      });
      setMemories(normalized);
      // Persist any needed migrations silently (no toast)
      if (updates.length > 0) {
        try {
          await Promise.all(
            updates.map(u => supabase.from('memories').update({ photos: u.photos, cover_photo: u.cover_photo }).eq('id', u.id))
          );
        } catch (e) {
          console.warn('Silent memory photo path normalization failed', e);
        }
      }
    } catch (error) {
      console.error('Error fetching memories:', error);
      toast({
        title: "Error",
        description: "Failed to load memories",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const apply = (change: Change) => setMemories(prev => {
      if ('remove' in change) return prev.filter(m => m.id !== change.remove);
      return prev.some(m => m.id === change.save.id) ? prev.map(m => (m.id === change.save.id ? change.save : m)) : [change.save, ...prev];
    });
    listeners.add(apply);
    return () => { listeners.delete(apply); };
  }, []);

  const createMemory = async (memoryData: CreateMemoryData) => {
    if (!user) throw new Error('User not authenticated');

    try {
      const { data, error } = await supabase
        .from('memories')
        .insert({
          user_id: user.id,
          ...memoryData,
        })
        .select()
        .single();

      if (error) throw error;

      announce({ save: data as Memory });
      toast({
        title: "Memory Created",
        description: "Your beautiful memory has been saved!",
      });

      return data;
    } catch (error) {
      console.error('Error creating memory:', error);
      toast({
        title: "Error",
        description: "Failed to create memory",
        variant: "destructive",
      });
      throw error;
    }
  };

  const updateMemory = async (id: string, updates: Partial<CreateMemoryData>) => {
    if (!user) throw new Error('User not authenticated');

    try {
      // If the backend hasn't migrated yet (no cover_photo column), strip it out to avoid 400
      if ('cover_photo' in updates && updates.cover_photo === undefined) {
        delete (updates as any).cover_photo;
      }
      const { data, error } = await supabase
        .from('memories')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      announce({ save: data as Memory });

      toast({
        title: "Memory Updated",
        description: "Your memory has been updated successfully!",
      });

      return data;
    } catch (error) {
      console.error('Error updating memory:', error);
      toast({
        title: "Error",
        description: "Failed to update memory",
        variant: "destructive",
      });
      throw error;
    }
  };

  const deleteMemory = async (id: string) => {
    if (!user) throw new Error('User not authenticated');

    try {
      const { error } = await supabase
        .from('memories')
        .delete()
        .eq('id', id);

      if (error) throw error;

      announce({ remove: id });
      toast({
        title: "Memory Deleted",
        description: "Your memory has been removed.",
      });
    } catch (error) {
      console.error('Error deleting memory:', error);
      toast({
        title: "Error",
        description: "Failed to delete memory",
        variant: "destructive",
      });
      throw error;
    }
  };

  const toggleFavorite = async (id: string, isFavorite: boolean) => {
    await updateMemory(id, { is_favorite: isFavorite });
  };

  const uploadPhoto = async (file: File): Promise<string> => {
    if (!user) throw new Error('User not authenticated');

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('memory-photos')
        .upload(fileName, file);

      if (uploadError) throw uploadError;
  // Return the storage path (not a public URL). Components will request signed URLs when rendering.
  return fileName;
    } catch (error) {
      console.error('Error uploading photo:', error);
      toast({
        title: "Upload Error",
        description: "Failed to upload photo",
        variant: "destructive",
      });
      throw error;
    }
  };

  const uploadMultiplePhotos = async (files: FileList): Promise<string[]> => {
    if (!user) throw new Error('User not authenticated');

    const uploadPromises = Array.from(files).map(file => uploadPhoto(file));
    
    try {
      const results = await Promise.allSettled(uploadPromises);
      const successfulUploads = results
        .filter((result): result is PromiseFulfilledResult<string> => result.status === 'fulfilled')
        .map(result => result.value);
      
      const failedCount = results.length - successfulUploads.length;
      
      if (failedCount > 0) {
        toast({
          title: "Partial Upload Success",
          description: `${successfulUploads.length} photos uploaded, ${failedCount} failed`,
          variant: "destructive",
        });
      }
      
      return successfulUploads;
    } catch (error) {
      console.error('Error uploading multiple photos:', error);
      throw error;
    }
  };

  useEffect(() => {
    fetchMemories();
  }, [user]);

  // Realtime updates for memories: reflect inserts/updates/deletes instantly
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`memories-changes-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'memories' }, (payload) => {
        const newMemory: any = (payload as any).new;
        if (!newMemory || newMemory.user_id !== user.id) return;
        setMemories((prev) => {
          const filtered = prev.filter((m) => m.id !== newMemory.id);
          return [newMemory, ...filtered];
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'memories' }, (payload) => {
        const updated: any = (payload as any).new;
        if (!updated || updated.user_id !== user.id) return;
        setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'memories' }, (payload) => {
        const oldRow: any = (payload as any).old;
        if (!oldRow) return;
        setMemories((prev) => prev.filter((m) => m.id !== oldRow.id));
      })
      .subscribe();

    return () => {
      try { supabase.removeChannel(channel); } catch { /* the channel is already closed */ }
    };
  }, [user]);

  return {
    memories,
    loading,
    createMemory,
    updateMemory,
    deleteMemory,
    toggleFavorite,
    uploadPhoto,
    uploadMultiplePhotos,
  };
};

const toDataUrl = async (url: string) => {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    xhr.responseType = 'blob';
    xhr.onload = () => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = reject;
    xhr.send();
  });
};