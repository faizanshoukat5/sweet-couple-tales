import { useState } from 'react';
import { Grid } from 'lucide-react';
import AlbumsList from '@/components/AlbumsList';
import AlbumBrowser from '@/components/AlbumBrowser';
import { DateIdeasWidget } from '@/components/DateIdeasWidget';
import { LoveLanguageQuiz, PartnerQuizResults } from '@/components';
import { MoodTracker } from '@/components/MoodTracker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { HomeCard } from '../bits';

/**
 * These five features already have working, self-contained widgets. For now they sit inside the new page frame
 * (back button, title, theme) unchanged; each can be given its own redesign later, one at a time.
 */

export function AlbumsPage() {
  const [browser, setBrowser] = useState(false);
  return (
    <>
      <FeatureHeader
        title="Albums"
        subtitle="Photos, grouped the way you remember them."
        action={<Button variant="romantic" className="h-11 rounded-full px-5 hover:scale-100" onClick={() => setBrowser(true)}><Grid className="h-4 w-4" /> Manage</Button>}
      />
      <HomeCard className="overflow-hidden"><AlbumsList cardStyle="carousel" /></HomeCard>
      <Dialog open={browser} onOpenChange={setBrowser}>
        <DialogContent className="flex h-[88dvh] max-w-5xl flex-col gap-0 overflow-hidden rounded-3xl p-0">
          <div className="border-b border-border px-5 py-4">
            <DialogTitle className="font-serif text-xl">All albums</DialogTitle>
            <DialogDescription className="sr-only">Browse and manage your photo albums</DialogDescription>
          </div>
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6"><AlbumBrowser /></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function IdeasPage() {
  return (
    <>
      <FeatureHeader title="Date ideas" subtitle="Something new to do together." />
      <DateIdeasWidget />
    </>
  );
}

export function QuizPage() {
  return (
    <>
      <FeatureHeader title="Love language quiz" subtitle="Find out how each of you gives and feels love." />
      <div className="space-y-8">
        <LoveLanguageQuiz />
        <PartnerQuizResults />
      </div>
    </>
  );
}

export function MoodPage() {
  const { userId, partnerId, partnerLookupDone } = useHome();
  return (
    <>
      <FeatureHeader title="Mood history" subtitle="How you have both been feeling." />
      {!partnerLookupDone ? (
        <p className="py-10 text-center text-muted-foreground" role="status">Loading...</p>
      ) : partnerId ? (
        <MoodTracker userId={userId} partnerId={partnerId} />
      ) : (
        <HomeCard className="py-10 text-center text-muted-foreground">Connect your partner to share moods and see your history together.</HomeCard>
      )}
    </>
  );
}
