import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { HomeProvider } from '@/components/home/HomeContext';
import { HomeShell } from '@/components/home/HomeShell';
import { HOME_PATH } from '@/components/home/FeatureHeader';
import Hub from '@/components/home/Hub';
import ExplorePage from '@/components/home/pages/ExplorePage';
import MemoriesPage from '@/components/home/pages/MemoriesPage';
import GoalsPage from '@/components/home/pages/GoalsPage';
import DatesPage from '@/components/home/pages/DatesPage';
import CalendarPage from '@/components/home/pages/CalendarPage';
import { IdeasPage, MoodPage, QuizPage } from '@/components/home/pages/WrappedPages';
import AlbumsPage from '@/components/home/albums/AlbumsPage';
import AlbumPage from '@/components/home/albums/AlbumPage';
import CycleTrackerPage from '@/components/home/cycle/CycleTrackerPage';
import { LegacyLinks } from '@/components/home/LegacyLinks';

/**
 * The dashboard (served at /dashboard): a calm home screen with one card per job, and a page of its own for every
 * feature.
 */
const DashboardNew = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="theme-sunset flex min-h-[60vh] items-center justify-center bg-background" role="status" aria-label="Loading">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;

  return (
    <HomeProvider>
      <LegacyLinks />
      <HomeShell>
        <Routes>
          <Route index element={<Hub />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="memories" element={<MemoriesPage />} />
          <Route path="albums" element={<AlbumsPage />} />
          <Route path="albums/:albumId" element={<AlbumPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="dates" element={<DatesPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="quiz" element={<QuizPage />} />
          <Route path="mood" element={<MoodPage />} />
          <Route path="cycle" element={<CycleTrackerPage />} />
          <Route path="*" element={<Navigate to={HOME_PATH} replace />} />
        </Routes>
      </HomeShell>
    </HomeProvider>
  );
};

export default DashboardNew;
