import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from './App';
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

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: true, retry: 1 } },
});

// Registro del Service Worker PWA en producción (GitHub Pages / preview)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker
      .register(swUrl, { updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {});
  });
}

// Arranque 100 % local en IndexedDB antes de montar React
const local = await createLocalApi();
setApi(local);
setBackup(local.backup);
await hydrateKits();
initAutomaticCloudSync(async () => {
  window.dispatchEvent(new Event(VOICE_CONFIG_EVENT));
  await hydrateKits();
  await queryClient.resetQueries();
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
