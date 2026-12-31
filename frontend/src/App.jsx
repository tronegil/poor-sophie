import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BoatProfile from './pages/BoatProfile';
import AddBoat from './pages/AddBoat';
import EditBoat from './pages/EditBoat';
import Settings from './pages/Settings';
import PublicBoat from './pages/PublicBoat';
import Maintenance from './pages/Maintenance';
import Wiki from './pages/Wiki';
import Chat from './pages/Chat';
import Admin from './pages/Admin';
import Home, { INDEX_PATH } from './pages/Home';
import Sensors from './pages/Sensors';
import Monitor from './pages/Monitor';
import Screens from './pages/Screens';
import Saildash from './pages/Saildash';

// Leaflet is heavy; only load it when someone actually plans a passage
const Landing = lazy(() => import('./pages/Landing'));

function NavLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 container mx-auto px-4 py-6 max-w-4xl">
        <Outlet />
      </main>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ocean-600" />
    </div>
  );
}

// The boat's own planner has moved into the public page. Alerts already sent
// still point here, with ?trip=<id>.
function PassageRedirect() {
  const { id } = useParams();
  const { search } = useLocation();
  const q = new URLSearchParams(search);
  q.set('boat', id);
  return <Navigate to={`${INDEX_PATH}?${q}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kvalmeindeks" element={<ErrorBoundary><Suspense fallback={<Spinner />}><Landing /></Suspense></ErrorBoundary>} />
          <Route path="/login" element={<Login />} />
          <Route path="/boats/public/:id" element={<PublicBoat />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<NavLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/saildash" element={<Navigate to="/monitor" replace />} />
              <Route element={<Saildash />}>
                <Route path="/monitor" element={<Monitor />} />
                <Route path="/skjerm" element={<ErrorBoundary><Screens /></ErrorBoundary>} />
              </Route>
              <Route path="/boats/new" element={<AddBoat />} />
              <Route path="/boats/:id" element={<BoatProfile />} />
              <Route path="/boats/:id/edit" element={<EditBoat />} />
              <Route path="/boats/:id/maintenance" element={<Maintenance />} />
              <Route path="/boats/:id/wiki" element={<Wiki />} />
              <Route path="/boats/:id/chat" element={<Chat />} />
              <Route path="/boats/:id/passage" element={<PassageRedirect />} />
              <Route path="/boats/:id/sensors" element={<Sensors />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
