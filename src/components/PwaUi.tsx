import { Download, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { applyPwaUpdate, promptPwaInstall, usePwaStatus } from '../lib/pwa';
import { Button } from './ui/Button';

/** Aviso fijo cuando hay una versión nueva publicada (no recarga en mitad de una partida). */
export function PwaUpdateBanner() {
  const { updateReady, offlineReady } = usePwaStatus();
  const [hidden, setHidden] = useState(false);
  const announced = useRef(false);
  useEffect(() => {
    if (!offlineReady || announced.current) return;
    announced.current = true;
    try {
      if (localStorage.getItem('gamehome.pwa.offline_announced.v1')) return;
      localStorage.setItem('gamehome.pwa.offline_announced.v1', '1');
    } catch {
      return;
    }
    toast.success('Game Home ya funciona sin conexión', { description: 'Se ha guardado en este dispositivo. Puedes instalarla desde Ajustes › Pantalla.' });
  }, [offlineReady]);
  if (!updateReady || hidden) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-violet-400/40 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur md:bottom-6"
    >
      <RefreshCw className="size-5 shrink-0 text-violet-300" />
      <p className="flex-1 text-xs text-zinc-200">
        <b className="text-zinc-50">Hay una versión nueva de Game Home.</b> Tus partidas están guardadas.
      </p>
      <Button size="sm" onClick={applyPwaUpdate}>
        Actualizar
      </Button>
      <button type="button" aria-label="Más tarde" className="rounded-lg p-1 text-zinc-400 hover:text-zinc-100" onClick={() => setHidden(true)}>
        <X className="size-4" />
      </button>
    </div>
  );
}

/** Tarjeta de Ajustes: instalar la app y estado sin conexión. */
export function PwaInstallCard() {
  const { canInstall, installed, offlineReady, ios, updateReady } = usePwaStatus();
  return (
    <section className="card space-y-3 p-4" aria-label="Instalar la app">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
          <Smartphone className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-zinc-50">Instalar Game Home</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-300">
            Como app en tu móvil, tablet u ordenador: con su icono, a pantalla completa y sin conexión. Tus datos siguen solo en este dispositivo.
          </p>
        </div>
      </div>
      <ul className="space-y-1 text-xs text-zinc-300">
        <li className="flex items-center gap-2">
          <WifiOff className="size-3.5 text-emerald-300" />
          {offlineReady ? 'Lista para usar sin conexión (todos los juegos).' : 'Preparando el uso sin conexión… (necesita abrirse una vez con internet)'}
        </li>
        {installed && <li className="text-emerald-300">✓ Ya la estás usando como app instalada.</li>}
      </ul>
      {updateReady && (
        <Button onClick={applyPwaUpdate} className="w-full">
          <RefreshCw className="size-4" /> Actualizar a la versión nueva
        </Button>
      )}
      {!installed &&
        (canInstall ? (
          <Button
            className="w-full"
            onClick={async () => {
              const ok = await promptPwaInstall();
              if (ok) toast.success('Game Home instalada');
            }}
          >
            <Download className="size-4" /> Instalar la app
          </Button>
        ) : ios ? (
          <p className="rounded-xl bg-white/5 p-3 text-xs text-zinc-300">
            En iPhone o iPad: abre Game Home en <b>Safari</b>, pulsa <Share className="inline size-3.5" /> <b>Compartir</b> y elige <b>Añadir a pantalla de inicio</b>.
          </p>
        ) : (
          <p className="rounded-xl bg-white/5 p-3 text-xs text-zinc-300">
            Si no aparece el botón de instalar, usa el menú del navegador: en Chrome o Edge, <b>Instalar Game Home</b> (o <b>Añadir a pantalla de inicio</b> en Android).
            Firefox de ordenador no instala apps web.
          </p>
        ))}
    </section>
  );
}
