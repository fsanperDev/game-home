import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import PlayDicePage from './pages/PlayDice';
import Settings from './pages/Settings';

/** Game Home: el Salón de juegos (inicio) y Ajustes. */
export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<PlayDicePage />} />
        <Route path="ajustes" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
