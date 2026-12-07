import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import MapPage from './pages/MapPage.jsx';
import NeedDetail from './pages/NeedDetail.jsx';
import CoordinatorDashboard from './pages/CoordinatorDashboard.jsx';
import Profile from './pages/Profile.jsx';
import Login from './pages/Login.jsx';
import PostNeed from './pages/PostNeed.jsx';
import ModeratorQueue from './pages/ModeratorQueue.jsx';
import { USING_SUPABASE } from './lib/api.js';

export default function App() {
  return (
    <div className="min-h-screen text-slate-800">
      <Navbar />
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs text-amber-900">
        Demo app: all organisations, people and needs are fictional. Verification is a demo label.
        {!USING_SUPABASE && ' Running on local demo data (no database connected).'}
      </div>
      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4">
        <Routes>
          <Route path="/" element={<MapPage />} />
          <Route path="/needs/:id" element={<NeedDetail />} />
          <Route path="/coordinator" element={<CoordinatorDashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/coordinator/new" element={<PostNeed />} />
          <Route path="/moderator" element={<ModeratorQueue />} />
          <Route path="*" element={<p className="p-6">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
