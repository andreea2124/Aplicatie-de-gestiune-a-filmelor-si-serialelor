import { Navigate, Route, Routes } from "react-router-dom";
import ListaProvider from "./ListaProvider.jsx";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import FilmePage from "./pages/FilmePage.jsx";
import CatalogPage from "./pages/CatalogPage.jsx";
import FilmDetaliuPage from "./pages/FilmDetaliuPage.jsx";
import CatalogDetaliuPage from "./pages/CatalogDetaliuPage.jsx";
import DesprePage from "./pages/DesprePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProfilPage from "./pages/ProfilPage.jsx";

// Harta rutelor. Layout înconjoară fiecare pagină, iar ListaProvider dă tuturor datele listei.
// Ruta de detaliu folosește numele resursei din tw.json: /lista/:id;
// catalogul are pagina /catalog, iar fiecare titlu din el /catalog/:id
export default function App() {
  return (
    <ListaProvider>
      <Routes>
        <Route element={<Layout />}>
          {/* Publice: catalogul se poate răsfoi fără cont */}
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/catalog/:id" element={<CatalogDetaliuPage />} />
          <Route path="/despre" element={<DesprePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Private: My List, doar pentru utilizatori autentificați */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<FilmePage />} />
            <Route path="/lista" element={<Navigate to="/" replace />} />
            <Route path="/lista/:id" element={<FilmDetaliuPage />} />
            <Route path="/profil" element={<ProfilPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </ListaProvider>
  );
}
