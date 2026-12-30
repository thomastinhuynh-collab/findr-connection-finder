import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

import VintageBackground from "@/components/VintageBackground";
import ScrollToTop from "@/components/ScrollToTop";
import BackButton from "./components/BackButton";
import Navbar from "./components/Navbar";
import MySpaceBottomBar from "./components/MySpaceBottomBar";
import ProtectedRoute, { AuthCallback, AuthContinuation } from "@/components/ProtectedRoute";

const Index = lazy(() => import("./pages/Index"));
const Searches = lazy(() => import("./pages/Searches"));
const PostSearch = lazy(() => import("./pages/PostSearch"));
const EditSearch = lazy(() => import("./pages/EditSearch"));
const SearchDetail = lazy(() => import("./pages/SearchDetail"));
const MessagingList = lazy(() => import("./pages/MessagingList"));
const MakeProposal = lazy(() => import("./pages/MakeProposal"));
const EditProposal = lazy(() => import("./pages/EditProposal"));
const MySpace = lazy(() => import("./pages/MySpace"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const UserEvaluations = lazy(() => import("./pages/UserEvaluations"));
const Premium = lazy(() => import("./pages/Premium"));
const RequestReservation = lazy(() => import("./pages/RequestReservation"));
const HowItWorksPage = lazy(() => import("./pages/HowItWorksPage"));
const BecomeBuyrPage = lazy(() => import("./pages/BecomeBuyrPage"));
const BecomeFindrPage = lazy(() => import("./pages/BecomeFindrPage"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const LegalNotice = lazy(() => import("./pages/LegalNotice"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Contact = lazy(() => import("./pages/Contact"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const AdminDisputes = lazy(() => import("./pages/AdminDisputes"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const AdminShippingRates = lazy(() => import("./pages/AdminShippingRates"));
const AdminKpis = lazy(() => import("./pages/AdminKpis"));
const Transaction = lazy(() => import("./pages/Transaction"));
const Earnings = lazy(() => import("./pages/Earnings"));
const Orders = lazy(() => import("./pages/Orders"));
const MyAccount = lazy(() => import("./pages/MyAccount"));
const Welcome = lazy(() => import("./pages/Welcome"));
const Favorites = lazy(() => import("./pages/Favorites"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <Loader2 className="w-6 h-6 animate-spin text-primary" aria-label="Chargement" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthContinuation />
          <ScrollToTop />
          <Navbar />
          <BackButton />
          <VintageBackground />

          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/recherches" element={<Searches />} />
              <Route path="/recherche/:id" element={<SearchDetail />} />
              <Route path="/modifier-recherche/:id" element={<ProtectedRoute><EditSearch /></ProtectedRoute>} />
              <Route path="/messagerie" element={<ProtectedRoute><MessagingList /></ProtectedRoute>} />
              <Route path="/messagerie/:id" element={<ProtectedRoute><MessagingList /></ProtectedRoute>} />
              <Route path="/proposition/:id" element={<ProtectedRoute><MakeProposal /></ProtectedRoute>} />
              <Route path="/modifier-proposition/:id" element={<ProtectedRoute><EditProposal /></ProtectedRoute>} />
              <Route path="/mes-propositions" element={<Navigate to="/messagerie" replace />} />
              <Route path="/poster" element={<ProtectedRoute><PostSearch /></ProtectedRoute>} />
              <Route path="/mon-espace" element={<ProtectedRoute><MySpace /></ProtectedRoute>} />
              <Route path="/bienvenue" element={<ProtectedRoute><Welcome /></ProtectedRoute>} />
              <Route path="/mon-compte" element={<ProtectedRoute><MyAccount /></ProtectedRoute>} />
              <Route path="/commandes" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
              <Route path="/gains" element={<ProtectedRoute><Earnings /></ProtectedRoute>} />
              <Route path="/favoris" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
              <Route path="/parametres" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/profil/:userId" element={<PublicProfile />} />
              <Route path="/profil/:userId/evaluations" element={<UserEvaluations />} />
              <Route path="/premium" element={<Premium />} />
              <Route path="/reservation/:id" element={<ProtectedRoute><RequestReservation /></ProtectedRoute>} />
              <Route path="/comment-ca-marche" element={<HowItWorksPage />} />
              <Route path="/je-deviens-buyr" element={<BecomeBuyrPage />} />
              <Route path="/je-deviens-findr" element={<BecomeFindrPage />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/mentions-legales" element={<LegalNotice />} />
              <Route path="/cgu" element={<Terms />} />
              <Route path="/confidentialite" element={<Privacy />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="/admin/litiges" element={<ProtectedRoute><AdminDisputes /></ProtectedRoute>} />
              <Route path="/admin/signalements" element={<ProtectedRoute><AdminReports /></ProtectedRoute>} />
              <Route path="/admin/tarifs-port" element={<ProtectedRoute><AdminShippingRates /></ProtectedRoute>} />
              <Route path="/admin/indicateurs" element={<ProtectedRoute><AdminKpis /></ProtectedRoute>} />
              <Route path="/transaction/:reservationId" element={<ProtectedRoute><Transaction /></ProtectedRoute>} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <MySpaceBottomBar />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
