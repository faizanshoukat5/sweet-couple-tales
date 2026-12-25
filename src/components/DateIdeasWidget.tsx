import React, { useState, useEffect } from 'react';
import { Heart, Shuffle, Plus, Tag } from 'lucide-react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { AddDateIdeaModal } from './AddDateIdeaModal';

const CATEGORIES = [
  'Romantic', 'Adventurous', 'At Home', 'Outdoors', 'Food & Drink', 'Budget-Friendly', 'Seasonal', 'Double Date'
];

export const DateIdeasWidget: React.FC = () => {
  const [ideas, setIdeas] = useState<any[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  // goes up when an idea is added, so the list is read again and the new one (newest first) is shown
  const [added, setAdded] = useState(0);
  // the ideas this person saved with the heart (the same list the date ideas card on the dashboard uses)
  const userId = useAuth().user?.id;
  const { toast } = useToast();
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [onlySaved, setOnlySaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase.from('date_idea_favorites').select('idea_id').eq('user_id', userId).then(({ data }) => {
      if (!cancelled && data) setFavs(new Set(data.map(f => f.idea_id)));
    });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    const fetchIdeas = async () => {
      setLoading(true);
      let query = (supabase as any).from('date_ideas').select('*').order('created_at', { ascending: false });
      if (category) query = query.eq('category', category);
      const { data } = await query;
      setIdeas(data || []);
      setCurrentIdx(0);
      setLoading(false);
    };
    fetchIdeas();
  }, [category, added]);

  const shown = onlySaved ? ideas.filter(i => favs.has(i.id)) : ideas;
  // the list can get shorter while you look at it (a saved idea taken out), so stay inside it
  const index = Math.min(currentIdx, Math.max(shown.length - 1, 0));
  const currentIdea = shown[index];
  const isSaved = !!currentIdea && favs.has(currentIdea.id);

  const shuffleIdea = () => {
    if (shown.length > 1) {
      let idx;
      do {
        idx = Math.floor(Math.random() * shown.length);
      } while (idx === index);
      setCurrentIdx(idx);
    }
  };

  const toggleSaved = async () => {
    if (!userId || !currentIdea || saving) return;
    const id: string = currentIdea.id;
    const next = new Set(favs);
    if (isSaved) next.delete(id); else next.add(id);
    setSaving(true);
    setFavs(next);
    const table = supabase.from('date_idea_favorites');
    const { error } = isSaved ? await table.delete().eq('idea_id', id).eq('user_id', userId) : await table.insert({ idea_id: id, user_id: userId });
    setSaving(false);
    if (error) {
      console.error('Could not update the saved idea:', error);
      setFavs(favs);
      toast({ title: 'Could not save that idea', description: 'Please try again.', variant: 'destructive' });
    }
  };

  return (
    <Card className="bg-gradient-to-br from-rose-50 via-white to-pink-100 border-0 shadow-lg rounded-2xl mb-8">
      <CardContent className="flex flex-col items-center gap-4 py-6 px-4 text-center">
        <div className="flex flex-wrap gap-2 mb-2 justify-center">
          {CATEGORIES.map(cat => (
            <Button key={cat} variant={category === cat ? 'romantic' : 'outline'} size="sm" onClick={() => setCategory(cat === category ? null : cat)}>
              <Tag className="w-4 h-4 mr-1" />{cat}
            </Button>
          ))}
          <Button variant={onlySaved ? 'romantic' : 'outline'} size="sm" aria-pressed={onlySaved} onClick={() => { setOnlySaved(v => !v); setCurrentIdx(0); }}>
            <Heart className={cn('w-4 h-4 mr-1', onlySaved && 'fill-current')} />Saved
          </Button>
        </div>
        {loading ? (
          <div className="text-rose-400">Loading date ideas...</div>
        ) : !currentIdea ? (
          <div className="text-rose-400">{onlySaved ? 'No saved ideas here yet. Tap the heart on one you like.' : 'No date ideas found for this category.'}</div>
        ) : (
          <div className="w-full max-w-md mx-auto flex flex-col items-center gap-3">
            <div className="bg-white/80 rounded-xl shadow p-6 flex flex-col items-center gap-2">
              <h3 className="font-serif text-2xl font-bold text-rose-600 mb-1">{currentIdea.title}</h3>
              <div className="text-rose-500 text-sm font-medium mb-2">{currentIdea.category}</div>
              <p className="text-base text-rose-700 mb-2">{currentIdea.description}</p>
              {currentIdea.image_url && <img src={currentIdea.image_url} alt="Date idea" className="rounded-lg max-h-40 object-cover mb-2" />}
              <div className="flex gap-3 mt-2">
                <Button variant="ghost" size="icon" aria-label={isSaved ? 'Remove from saved ideas' : 'Save this idea'} aria-pressed={isSaved} disabled={saving} onClick={toggleSaved}>
                  <Heart className={cn('w-5 h-5', isSaved && 'fill-rose-500 text-rose-500')} />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Shuffle" onClick={shuffleIdea}><Shuffle className="w-5 h-5" /></Button>
              </div>
            </div>
          </div>
        )}
        <Button variant="romantic" className="mt-4 px-6 py-2 rounded-full" onClick={() => setShowAddModal(true)}>
          <Plus className="w-5 h-5 mr-2" /> Add Your Own Date Idea
        </Button>
        <AddDateIdeaModal open={showAddModal} onOpenChange={setShowAddModal} onAdded={() => { setCategory(null); setOnlySaved(false); setAdded(n => n + 1); }} />
      </CardContent>
    </Card>
  );
};
