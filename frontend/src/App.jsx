import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { LanguageProvider } from "./context/LanguageContext.jsx";
import { MainLayout } from "./layouts/MainLayout.jsx";
import { CreditsPage } from "./pages/CreditsPage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { MatchCentrePage } from "./pages/MatchCentrePage.jsx";
import { NewsPage } from "./pages/NewsPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";
import { RealMatchCentrePage } from "./pages/RealMatchCentrePage.jsx";
import { SignupPage } from "./pages/SignupPage.jsx";

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/matches/:matchId" element={<MatchCentrePage />} />
              <Route path="/live/:matchId" element={<RealMatchCentrePage />} />
              <Route path="/news" element={<NewsPage />} />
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
