import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import Navigation from "./components/Navigation";
import { LivePresence } from "./components/LivePresence";
import Index from "./pages/Index";
import { Suspense, lazy } from "react";

// Lazy load route components that aren't needed immediately
const Auth = lazy(() => import("./pages/Auth"));
const Demo = lazy(() => import("./pages/Demo"));
// the previous (single long page) dashboard, kept reachable at /dashboard-old
const DashboardOld = lazy(() => import("./pages/Dashboard"));
// the redesigned dashboard: this is what /dashboard shows
const Dashboard = lazy(() => import("./pages/DashboardNew"));
const CycleTracker = lazy(() => import("./pages/CycleTracker"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const FAQPage = lazy(() => import("./pages/FAQ"));

const queryClient = new QueryClient();

// /dashboard-new was the preview address of the redesign: send old bookmarks to the same page under /dashboard
const PreviewAddressRedirect = () => {
  const rest = useParams()["*"];
  return <Navigate to={`/dashboard${rest ? `/${rest}` : ""}`} replace />;
};

const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <LivePresence />
          <Navigation />
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/dashboard/*" element={<Dashboard />} />
              <Route path="/dashboard-old" element={<DashboardOld />} />
              <Route path="/dashboard-new/*" element={<PreviewAddressRedirect />} />
              <Route path="/cycle" element={<CycleTracker />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/faq" element={<FAQPage />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
