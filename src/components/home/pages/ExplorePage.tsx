import { FeatureHeader } from '../FeatureHeader';
import { FEATURES, FeatureTile, useFeatureHints } from '../features';

/** Every feature, one tile each. This is where "not everything lives on the home screen" pays off. */
export default function ExplorePage() {
  const hints = useFeatureHints();
  return (
    <>
      <FeatureHeader title="Explore" subtitle="Everything you can do together." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {FEATURES.map(f => <FeatureTile key={f.key} feature={f} hint={hints[f.key]} from="explore" />)}
      </div>
    </>
  );
}
