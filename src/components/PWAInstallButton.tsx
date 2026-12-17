import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Instalar' : 'Instalar App'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
      >
        <Smartphone className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
        <span>{compact ? 'Instalar' : 'Instalar en móvil'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 text-slate-900">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="pwa-guide-title" className="text-lg font-semibold text-slate-900">
                  Instalar Bóveda en tu dispositivo
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Úsala sin barra de navegador y con acceso offline como una app nativa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5 mb-5">
                <li>Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
                <li>Desliza y selecciona <strong>Añadir a pantalla de inicio</strong>.</li>
                <li>Confirma tocando <strong>Añadir</strong>.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5 mb-5">
                <li>Abre el menú del navegador (tres puntos en Chrome Android o icono en la barra de direcciones).</li>
                <li>Toca <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>
                <li>Se instalará un acceso directo independiente sin APK ni Play Store.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
