import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { LanguageProvider } from "./context/LanguageContext.jsx";
import { MainLayout } from "./layouts/MainLayout.jsx";
import { CreditsPage } from "./pages/CreditsPage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { LeaderboardPage } from "./pages/LeaderboardPage.jsx";
import { LiveMatchesPage } from "./pages/LiveMatchesPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { MatchCentrePage } from "./pages/MatchCentrePage.jsx";
import { NewsPage } from "./pages/NewsPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";
import { PredictionsPage } from "./pages/PredictionsPage.jsx";
import { RealMatchCentrePage } from "./pages/RealMatchCentrePage.jsx";
import { ResultsPage } from "./pages/ResultsPage.jsx";
import { SignupPage } from "./pages/SignupPage.jsx";
import { UpcomingMatchesPage } from "./pages/UpcomingMatchesPage.jsx";

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/live" element={<LiveMatchesPage />} />
              <Route path="/live/:matchId" element={<RealMatchCentrePage />} />
              <Route path="/upcoming" element={<UpcomingMatchesPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/predictions" element={<PredictionsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/demo" element={<MatchCentrePage />} />
              <Route path="/matches/:matchId" element={<MatchCentrePage />} />
              <Route path="/credits" element={<CreditsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
