import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/app';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Ideas from './pages/Ideas';
import Create from './pages/Create';
import Editor from './pages/Editor';
import Calendar from './pages/Calendar';
import Campaigns from './pages/Campaigns';
import Hashtags from './pages/Hashtags';
import Analytics from './pages/Analytics';
import Brands from './pages/Brands';
import Settings from './pages/Settings';
import Admin from './pages/Admin';

function Gate() {
  const { ready, user } = useApp();
  if (!ready) return <div className="grid h-full place-items-center"><Spinner /></div>;
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="ideas" element={<Ideas />} />
        <Route path="create" element={<Create />} />
        <Route path="editor" element={<Editor />} />
        <Route path="editor/:id" element={<Editor />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="campaigns" element={<Campaigns />} />
        <Route path="hashtags" element={<Hashtags />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="brands" element={<Brands />} />
        <Route path="settings" element={<Settings />} />
        <Route path="admin" element={user.isAdmin ? <Admin /> : <Navigate to="/" />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter><Gate /></HashRouter>
    </AppProvider>
  );
}
