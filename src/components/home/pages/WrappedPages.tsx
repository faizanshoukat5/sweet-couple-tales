import { DateIdeasWidget } from '@/components/DateIdeasWidget';
import { LoveLanguageQuiz, PartnerQuizResults } from '@/components';
import { MoodTracker } from '@/components/MoodTracker';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { HomeCard } from '../bits';

/**
 * These four features already have working, self-contained widgets. For now they sit inside the new page frame
 * (back button, title, theme) unchanged; each can be given its own redesign later, one at a time.
 */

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
