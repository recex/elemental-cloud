import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/components/layout/AppLayout';
import { Spinner } from '@/components/ui/Misc';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import AICenter from '@/pages/AICenter';
import CloudInfra from '@/pages/CloudInfra';
import DatabaseCenter from '@/pages/DatabaseCenter';
import ApiCenter from '@/pages/ApiCenter';
import AutomationCenter from '@/pages/AutomationCenter';
import Settings from '@/pages/Settings';
import NotFound from '@/pages/NotFound';

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-grid">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <AppLayout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route index element={<Dashboard />} />
        <Route path="ai" element={<AICenter />} />
        <Route path="cloud" element={<CloudInfra />} />
        <Route path="database" element={<DatabaseCenter />} />
        <Route path="api" element={<ApiCenter />} />
        <Route path="automation" element={<AutomationCenter />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
