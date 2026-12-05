import type { FC } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import useOnlineStatus from './hooks/useOnlineStatus';
import Offline from './components/Offline';
import InstallPrompt from './components/InstallPrompt';
import AppLayout from './components/AppLayout';
import { PublicOnly } from './auth/PublicOnly';
import { RequireAuth } from './auth/RequireAuth';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import ItemsPage from './pages/ItemsPage';
import ItemEditorPage from './pages/ItemEditorPage';

export const AppRoutes: FC = () => (
  <Routes>
    <Route element={<PublicOnly />}>
      <Route index element={<HomePage />} />
      <Route path='login' element={<LoginPage />} />
      <Route path='register' element={<RegisterPage />} />
    </Route>
    <Route element={<RequireAuth />}>
      <Route element={<AppLayout />}>
        <Route path='profile' element={<ProfilePage />} />
        <Route path='items' element={<ItemsPage />} />
        <Route path='items/new' element={<ItemEditorPage />} />
        <Route path='items/:itemUuid' element={<ItemEditorPage />} />
      </Route>
    </Route>
    <Route path='*' element={<Navigate to='/' replace />} />
  </Routes>
);

const App: FC = () => {
  const isOnline = useOnlineStatus();

  // The offline notice is shown over the routes, never instead of them: unmounting the
  // routes would throw away the state of the open page, such as unsaved changes in a form.
  return (
    <>
      <AppRoutes />
      {!isOnline && <Offline />}
      <InstallPrompt />
    </>
  );
};

export default App;
