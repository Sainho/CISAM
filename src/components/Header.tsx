import React from 'react';
import { PlusCircle, BarChart2, ShieldCheck, ClipboardList, ExternalLink, LogOut, FolderLock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface HeaderProps {
  currentTab: 'form' | 'records' | 'stats';
  onSelectTab: (tab: 'form' | 'records' | 'stats') => void;
  recordCount: number;
}

export const Header: React.FC<HeaderProps> = ({ currentTab, onSelectTab, recordCount }) => {
  const { user, isAuthenticated, signIn, signOut, isLoading } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center font-bold text-sm tracking-wider shadow-xs shrink-0">
            CIS
          </div>
          <div className="flex flex-col">
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 leading-tight">
              CISAM <span className="font-normal text-slate-500 hidden sm:inline">· Controle e Avaliação</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium sm:hidden">
              Controle e Avaliação
            </span>
          </div>
        </div>

        {/* Zone 2: Navigation links */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('form')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              currentTab === 'form'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Formulário</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('records')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              currentTab === 'records'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Registros</span>
            <span
              className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums ${
                currentTab === 'records'
                  ? 'bg-slate-700 text-slate-100'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {recordCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('stats')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              currentTab === 'stats'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Indicadores</span>
            <span className="sm:hidden">Dados</span>
          </button>
        </nav>

        {/* Zone 3: Google Drive Folder Link & Auth Status */}
        <div className="flex items-center gap-2">
          {/* Drive Folder Link */}
          <a
            href={CISAM_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir pasta de fotos oficial do CISAM no Google Drive"
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200/80 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg transition-colors shadow-2xs"
          >
            <FolderLock className="w-3.5 h-3.5 text-sky-600" />
            <span>Pasta no Drive</span>
            <ExternalLink className="w-3 h-3 text-sky-500" />
          </a>

          {/* Google Auth Status / Button */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2 pl-1 border-l border-slate-200">
              <div
                className="w-8 h-8 rounded-full overflow-hidden bg-sky-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-sky-800 shrink-0"
                title={user.email || user.displayName || 'Usuário Google'}
              >
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Foto de perfil" className="w-full h-full object-cover" />
                ) : (
                  (user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase()
                )}
              </div>
              <div className="hidden xl:flex flex-col">
                <span className="text-xs font-medium text-slate-800 truncate max-w-[120px]">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <span className="text-[10px] text-emerald-600 font-semibold">Drive Conectado</span>
              </div>
              <button
                type="button"
                onClick={signOut}
                title="Desconectar conta Google"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={signIn}
              isLoading={isLoading}
              label="Conectar Google"
              className="text-xs py-1.5 px-2.5 hidden sm:inline-flex"
            />
          )}
        </div>
      </div>
    </header>
  );
};
