import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from './App';
import { PwaUpdateBanner } from './components/PwaUi';
import { initPwa } from './lib/pwa';
import { ConfirmProvider } from './components/ui/Confirm';
import './index.css';
import { applyAppearanceToDom } from './lib/themes';
import { VOICE_CONFIG_EVENT } from './lib/voiceConfig';

applyAppearanceToDom();
import { setApi } from './lib/api';
import { initAutomaticCloudSync } from './lib/cloudSync';
import { setBackup } from './lib/local/backup';
import { createLocalApi } from './lib/local/localApi';
import { hydrateKits } from './lib/kit/store';
import { hydrateArcadeCoversFromDb } from './lib/arcadeStore';
import { STORAGE_ERROR_EVENT } from './lib/local/localRepo';
import { toast } from 'sonner';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: true, retry: 1 } },
});

// PWA: Service Worker (sin conexión), aviso de versión nueva e instalación.
initPwa();

// Arranque 100 % local en IndexedDB antes de montar React
const local = await createLocalApi();
setApi(local);
setBackup(local.backup);
await hydrateKits();
await hydrateArcadeCoversFromDb();
initAutomaticCloudSync(async () => {
  window.dispatchEvent(new Event(VOICE_CONFIG_EVENT));
  await hydrateKits();
  await hydrateArcadeCoversFromDb();
  await queryClient.resetQueries();
});

// Almacenamiento persistente: sin él, el navegador puede borrar los datos (y las imágenes subidas)
// cuando le falta espacio o tras días sin abrir la app (Safari).
try {
  void navigator.storage?.persisted?.().then((p) => (p ? true : navigator.storage.persist?.()));
} catch {
  /* no disponible */
}

// Si algo no se puede guardar en el dispositivo, se avisa (antes se perdía sin decir nada).
let lastStorageWarn = 0;
window.addEventListener(STORAGE_ERROR_EVENT, (e) => {
  if (Date.now() - lastStorageWarn < 8000) return;
  lastStorageWarn = Date.now();
  const quota = (e as CustomEvent).detail === 'quota';
  toast.error(quota ? 'No queda espacio en el dispositivo: lo último no se ha guardado. Libera espacio en Ajustes › Espacio DB.' : 'No se ha podido guardar en el dispositivo. Vuelve a intentarlo.');
});

// La configuración de IA ya no existe: se borran las claves que pudieran quedar de versiones anteriores.
try {
  for (const k of ['gamehome.ai.multi.v2', 'gamehome.ai.v1', 'gamehome.cloud.include_apis.v1']) localStorage.removeItem(k);
} catch {
  /* almacenamiento no disponible */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <ConfirmProvider>
          <App />
          <PwaUpdateBanner />
          <Toaster
            theme="dark"
            position="bottom-right"
            richColors
            offset={{ bottom: 160 }}
            mobileOffset={{ bottom: 160 }}
          />
        </ConfirmProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
