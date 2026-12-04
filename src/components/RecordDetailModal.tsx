import React, { useState, useEffect } from 'react';
import { 
  X, 
  Printer, 
  Tag, 
  ExternalLink, 
  FolderLock, 
  CloudUpload, 
  CheckCircle2, 
  Loader2,
  AlertCircle,
  Lock,
  Unlock,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  RefreshCw
} from 'lucide-react';
import { ProntuarioRecord } from '../types/form';
import { uploadPhotoToDrive, buildProntuarioFileName, CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';
import { getRecordPhotos, getRecordOccurrences, getOccurrenceDetail, updateRecordPhotos } from '../utils/storage';
import {
  CHIEF_NAME,
  CHIEF_ROLE,
  CHIEF_SHORT_NAME,
  CHIEF_EMAIL,
  SENDER_EMAIL,
  ChiefSession,
  ChiefAuthStatusResponse,
  getChiefAuthStatus,
  sendChiefSetupEmail,
  verifyChiefPassword,
  validateChiefSession,
} from '../services/chiefAuth';

interface RecordDetailModalProps {
  record: ProntuarioRecord | null;
  chiefSession: ChiefSession | null;
  onChiefAuthenticated: (session: ChiefSession) => void;
  onChiefLock: () => void;
  onClose: () => void;
  onUpdateStatus: (id: string, status: ProntuarioRecord['status']) => void;
  onRecordUpdated?: (updated: ProntuarioRecord) => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  chiefSession,
  onChiefAuthenticated,
  onChiefLock,
  onClose,
  onUpdateStatus,
  onRecordUpdated,
}) => {
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Autenticação da chefia para alteração de status
  const [authStatus, setAuthStatus] = useState<ChiefAuthStatusResponse | null>(null);
  const [loadingAuthStatus, setLoadingAuthStatus] = useState(false);
  const [showAuthPanel, setShowAuthPanel] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ProntuarioRecord['status'] | null>(null);
  const [chiefPassword, setChiefPassword] = useState('');
  const [showChiefPassword, setShowChiefPassword] = useState(false);
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);

  const refreshAuthStatus = () => {
    setLoadingAuthStatus(true);
    setAuthError(null);
    return getChiefAuthStatus()
      .then((res) => {
        setAuthStatus(res);
      })
      .finally(() => {
        setLoadingAuthStatus(false);
      });
  };

  useEffect(() => {
    if (!record) return;
    let active = true;
    setShowAuthPanel(false);
    setPendingStatus(null);
    setChiefPassword('');
    setAuthError(null);
    setEmailFeedback(null);

    setLoadingAuthStatus(true);
    getChiefAuthStatus()
      .then((res) => {
        if (active) setAuthStatus(res);
      })
      .finally(() => {
        if (active) setLoadingAuthStatus(false);
      });

    return () => {
      active = false;
    };
  }, [record?.id]);

  if (!record) return null;

  const isSessionActive = Boolean(chiefSession && Date.now() < chiefSession.expiresAt);

  const handleStatusButtonClick = async (targetStatus: NonNullable<ProntuarioRecord['status']>) => {
    if (record.status === targetStatus) return;
    setAuthError(null);
    setEmailFeedback(null);

    if (isSessionActive && chiefSession) {
      setUpdatingStatus(true);
      const stillValid = await validateChiefSession(chiefSession.token);
      setUpdatingStatus(false);

      if (stillValid) {
        onUpdateStatus(record.id, targetStatus);
        return;
      }

      // Sessão expirada ou revogada no servidor
      onChiefLock();
      setAuthError('Sessão da coordenação expirada. Informe a senha novamente.');
    }

    setPendingStatus(targetStatus);
    setShowAuthPanel(true);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setEmailFeedback(null);

    if (!chiefPassword) {
      setAuthError(`Digite a senha da ${CHIEF_ROLE}.`);
      return;
    }

    setVerifyingPassword(true);
    try {
      const res = await verifyChiefPassword(chiefPassword);
      if (!res.ok || !res.session) {
        if (res.passwordConfigured === false) {
          setAuthStatus((prev) => ({
            ok: true,
            chiefAuthSupported: true,
            passwordConfigured: false,
            setupEmailSentAt: prev?.setupEmailSentAt || null,
            setupTokenPending: prev?.setupTokenPending || false,
            chiefName: prev?.chiefName || CHIEF_NAME,
            chiefRole: prev?.chiefRole || CHIEF_ROLE,
            chiefEmail: prev?.chiefEmail || CHIEF_EMAIL,
            senderEmail: prev?.senderEmail || SENDER_EMAIL,
          }));
        }
        if (res.needsScriptUpdate) {
          setAuthStatus({
            ok: false,
            chiefAuthSupported: false,
            passwordConfigured: false,
            needsScriptUpdate: true,
            error: res.error,
          });
        }
        setAuthError(res.error || 'Senha incorreta.');
        return;
      }

      onChiefAuthenticated(res.session);
      setChiefPassword('');
      setShowAuthPanel(false);
      setAuthError(null);

      if (pendingStatus) {
        onUpdateStatus(record.id, pendingStatus);
        setPendingStatus(null);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Erro ao validar a senha da coordenação.');
    } finally {
      setVerifyingPassword(false);
    }
  };

  const handleSendSetupEmail = async () => {
    setSendingEmail(true);
    setAuthError(null);
    setEmailFeedback(null);
    try {
      const res = await sendChiefSetupEmail();
      if (!res.ok) {
        if (res.needsScriptUpdate) {
          setAuthStatus({
            ok: false,
            chiefAuthSupported: false,
            passwordConfigured: false,
            needsScriptUpdate: true,
            error: res.error,
          });
        }
        setAuthError(res.error || 'Não foi possível enviar o e-mail.');
        return;
      }

      const sentAt = res.sentAt || new Date().toISOString();
      setAuthStatus((prev) => ({
        ok: true,
        chiefAuthSupported: true,
        passwordConfigured: prev?.passwordConfigured || false,
        passwordSetAt: prev?.passwordSetAt || null,
        setupEmailSentAt: sentAt,
        setupTokenPending: true,
        confirmEmailSentAt: prev?.confirmEmailSentAt || null,
        chiefName: prev?.chiefName || CHIEF_NAME,
        chiefRole: prev?.chiefRole || CHIEF_ROLE,
        chiefEmail: prev?.chiefEmail || CHIEF_EMAIL,
        senderEmail: res.sentFrom || prev?.senderEmail || SENDER_EMAIL,
      }));

      const formattedTime = new Date(sentAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      setEmailFeedback(
        `E-mail enviado em ${formattedTime} de ${res.sentFrom || SENDER_EMAIL} para ${res.sentTo || CHIEF_EMAIL} (registrado na pasta Enviados de ${SENDER_EMAIL}).`
      );
    } catch (err: any) {
      setAuthError(err?.message || 'Erro ao enviar o e-mail de criação de senha.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const photos = getRecordPhotos(record);
  const hasUnsyncedPhotos = photos.some((p) => !p.driveFileUrl);

  const handleSyncToDrive = async () => {
    if (photos.length === 0) return;
    setIsSyncingDrive(true);
    setSyncError(null);

    const updatedPhotos = [...photos];
    try {
      for (let i = 0; i < updatedPhotos.length; i++) {
        const photo = updatedPhotos[i];
        const targetFileName = buildProntuarioFileName(
          record.prontuario,
          i,
          updatedPhotos.length,
          photo.name,
          photo.url,
          record.protocolNumber
        );

        if (photo.driveFileUrl) {
          updatedPhotos[i] = { ...photo, name: targetFileName };
          continue;
        }

        const driveResult = await uploadPhotoToDrive({
          dataUrl: photo.url,
          fileName: targetFileName,
          patientName: record.paciente?.trim() || 'Não identificado',
          protocolNumber: record.prontuario?.trim() || record.protocolNumber,
        });

        updatedPhotos[i] = {
          ...photo,
          name: driveResult.name || targetFileName,
          driveFileId: driveResult.id,
          driveFileUrl: driveResult.webViewLink,
        };
      }

      updateRecordPhotos(record.id, updatedPhotos, CISAM_DRIVE_FOLDER_URL);

      if (onRecordUpdated) {
        const first = updatedPhotos[0];
        onRecordUpdated({
          ...record,
          fotos: updatedPhotos,
          fotoUrl: first?.url || record.fotoUrl,
          fotoNome: first?.name || record.fotoNome,
          driveFileId: first?.driveFileId || record.driveFileId,
          driveFileUrl: first?.driveFileUrl || record.driveFileUrl,
          driveFolderUrl: CISAM_DRIVE_FOLDER_URL,
        });
      }
    } catch (err: any) {
      console.error('Erro ao sincronizar com Drive:', err);
      setSyncError(err.message || 'Falha ao sincronizar com o Google Drive');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const formattedCreated = new Date(record.createdAt).toLocaleString('pt-BR');
  const formattedDataIdentificacao = new Date(record.dataIdentificacao + 'T12:00:00').toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 print:bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-700 text-white flex items-center justify-center font-bold text-sm tracking-wide">
              CIS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-sky-800">
                  Ficha Oficial de Notificação
                </span>
                <span className="text-xs font-mono font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded-sm">
                  {record.protocolNumber}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                CISAM · Controle e Avaliação
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Imprimir Ficha"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Printable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 print:p-0 print:overflow-visible">
          
          {/* Status selector (exclusivo da Coordenadora do Controle e Avaliação via senha) */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-xs">
                  <Tag className="w-4 h-4 text-slate-500" />
                  <span className="font-semibold text-slate-800">Status do Registro</span>
                  {isSessionActive ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                      <Unlock className="w-3 h-3" />
                      Coordenadora autenticada ({CHIEF_SHORT_NAME})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                      <Lock className="w-3 h-3" />
                      Restrito à Coordenação
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Alteração permitida apenas pela {CHIEF_ROLE} ({CHIEF_NAME}) mediante senha.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {isSessionActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChiefLock();
                      setShowAuthPanel(false);
                      setPendingStatus(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    title="Bloquear alteração de status"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Bloquear</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthPanel((prev) => !prev);
                      setAuthError(null);
                      setEmailFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{showAuthPanel ? 'Fechar' : 'Desbloquear'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Pendente', 'Em Análise', 'Corrigido', 'Arquivado'] as const).map((st) => {
                const isCurrent = (record.status || 'Pendente') === st;
                const isQueued = pendingStatus === st && showAuthPanel && !isSessionActive;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleStatusButtonClick(st)}
                    className={`text-xs px-2.5 py-1.5 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 ${
                      isCurrent
                        ? 'bg-sky-700 text-white font-medium shadow-xs'
                        : isQueued
                        ? 'bg-amber-100 border border-amber-400 text-amber-900 font-medium'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                    title={
                      isSessionActive
                        ? `Alterar status para ${st}`
                        : `Clique para autenticar com a senha da ${CHIEF_ROLE} e alterar para ${st}`
                    }
                  >
                    {!isSessionActive && !isCurrent && <Lock className="w-3 h-3 text-slate-400" />}
                    <span>{st}</span>
                  </button>
                );
              })}
              {updatingStatus && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 ml-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Validando...
                </span>
              )}
            </div>

            {/* Painel inline de autenticação da Coordenadora */}
            {showAuthPanel && !isSessionActive && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                {pendingStatus && (
                  <p className="text-xs text-slate-700">
                    Informe a senha da {CHIEF_ROLE} para alterar o status para{' '}
                    <strong className="text-sky-800">{pendingStatus}</strong>:
                  </p>
                )}

                {loadingAuthStatus ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-700" />
                    <span>Verificando situação da senha da coordenação...</span>
                  </div>
                ) : authStatus?.needsScriptUpdate ? (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
                    <p className="font-semibold">Atualização pendente no Google Apps Script</p>
                    <p>
                      Publique a nova versão do arquivo <code className="font-mono">google-apps-script/Code.gs</code> na conta{' '}
                      <strong className="font-mono">{SENDER_EMAIL}</strong> para ativar o envio do link de senha para{' '}
                      <strong className="font-mono">{CHIEF_EMAIL}</strong> e a validação de status.
                    </p>
                    <button
                      type="button"
                      onClick={refreshAuthStatus}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Verificar novamente</span>
                    </button>
                  </div>
                ) : authStatus && !authStatus.passwordConfigured ? (
                  <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg space-y-2.5 text-xs text-sky-950">
                    <p>
                      A senha da {CHIEF_ROLE} (<strong>{CHIEF_NAME}</strong>) ainda não foi definida. Envie o link de criação de senha de{' '}
                      <span className="font-mono font-semibold">{SENDER_EMAIL}</span> para{' '}
                      <span className="font-mono font-semibold">{CHIEF_EMAIL}</span>.
                    </p>
                    {authStatus.setupEmailSentAt && (
                      <p className="text-[11px] text-sky-800 bg-white/80 border border-sky-200 rounded-md px-2.5 py-1.5">
                        Último link enviado em{' '}
                        <strong>
                          {new Date(authStatus.setupEmailSentAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>{' '}
                        ({authStatus.setupTokenPending ? 'aguardando definição da senha' : 'link expirado'}).
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleSendSetupEmail}
                      disabled={sendingEmail}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-70 rounded-lg transition-colors cursor-pointer"
                    >
                      {sendingEmail ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Enviando e-mail...</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-3.5 h-3.5" />
                          <span>
                            {authStatus.setupEmailSentAt
                              ? `Reenviar link de criação de senha para ${CHIEF_EMAIL}`
                              : `Enviar link de criação de senha para ${CHIEF_EMAIL}`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleUnlockSubmit} className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showChiefPassword ? 'text' : 'password'}
                          value={chiefPassword}
                          onChange={(e) => {
                            setChiefPassword(e.target.value);
                            if (authError) setAuthError(null);
                          }}
                          placeholder="Digite a senha da Coordenadora"
                          autoComplete="current-password"
                          className="w-full pl-3 pr-9 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowChiefPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label={showChiefPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        >
                          {showChiefPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <button
                        type="submit"
                        disabled={verifyingPassword}
                        className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-70 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        {verifyingPassword ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Verificando...</span>
                          </>
                        ) : (
                          <>
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{pendingStatus ? 'Confirmar e Alterar' : 'Confirmar Senha'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {authStatus?.passwordSetAt && (
                      <p className="text-[11px] text-emerald-700">
                        ✓ Senha definida pela coordenação em{' '}
                        {new Date(authStatus.passwordSetAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {authStatus.confirmEmailSentAt ? ' (e-mail de confirmação enviado).' : '.'}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500">
                        Primeiro acesso ou precisa redefinir a senha?
                      </span>
                      <button
                        type="button"
                        onClick={handleSendSetupEmail}
                        disabled={sendingEmail}
                        className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 hover:underline disabled:opacity-60 cursor-pointer"
                      >
                        {sendingEmail ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Mail className="w-3 h-3" />
                        )}
                        <span>Enviar link por e-mail para {CHIEF_EMAIL}</span>
                      </button>
                    </div>
                  </form>
                )}

                {emailFeedback && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{emailFeedback}</span>
                  </div>
                )}

                {authError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 1: Dados do Prontuário e Local */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500 border-b border-slate-100 pb-1.5">
              1. Identificação do Prontuário & Setor
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Nome do Paciente</span>
                <span className={record.paciente?.trim() ? 'font-semibold text-slate-900' : 'italic text-slate-400'}>
                  {record.paciente?.trim() || 'Não identificado'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Número do Prontuário</span>
                <span
                  className={
                    record.prontuario?.trim()
                      ? 'font-mono font-bold text-sky-800 text-base'
                      : 'italic text-slate-400 text-sm'
                  }
                >
                  {record.prontuario?.trim() || 'Não identificado'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-400 block">Localização / Setor</span>
                <span className="font-medium text-slate-800 block">
                  {record.localizacao}
                  {record.descricaoLocalizacao ? ` (${record.descricaoLocalizacao})` : ''}
                </span>
                {record.localizacao === 'Controle e Avaliação' && (
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    *identificado na organização do prontuário
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Inconsistência e Ocorrência */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500 border-b border-slate-100 pb-1.5">
              2. Detalhes da Inconsistência
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block mb-1">Tipo(s) de Ocorrência</span>
                <ul className="space-y-1.5">
                  {getRecordOccurrences(record).map((occ) => {
                    const detail = getOccurrenceDetail(record, occ);
                    return (
                      <li key={occ} className="leading-snug">
                        <span className="font-bold text-rose-700 block">{occ}</span>
                        {detail && (
                          <span className="text-xs text-slate-600 block mt-0.5">
                            Especificação: <strong className="font-medium text-slate-800">{detail}</strong>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Data da Identificação do Problema</span>
                <span className="font-medium text-slate-800">{formattedDataIdentificacao}</span>
              </div>
            </div>

            {record.descricao && (
              <div className="pt-2">
                <span className="text-xs text-slate-400 block">Descrição Detalhada do Erro</span>
                <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 mt-1 leading-relaxed whitespace-pre-wrap">
                  {record.descricao}
                </p>
              </div>
            )}
          </div>

          {/* Section 3: Registro Fotográfico / Evidência & Google Drive */}
          {photos.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500">
                  3. Registro Fotográfico / Evidência Visual ({photos.length})
                </h4>
                <a
                  href={CISAM_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 print:hidden"
                >
                  <span>Pasta Oficial</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Google Drive Status Bar */}
              <div className="print:hidden">
                {!hasUnsyncedPhotos ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs">
                    <div className="flex items-center gap-2 text-sky-950 font-medium">
                      <FolderLock className="w-4 h-4 text-sky-700 shrink-0" />
                      <span>
                        {photos.length === 1
                          ? 'Foto salva na pasta corporativa do Google Drive (CISAM)'
                          : `Todas as ${photos.length} fotos salvas na pasta corporativa do Google Drive (CISAM)`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
                    <div className="text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Há {photos.filter((p) => !p.driveFileUrl).length} foto(s) armazenada(s) apenas localmente
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Envie os anexos diretamente para a pasta oficial do CISAM no Google Drive.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSyncToDrive}
                      disabled={isSyncingDrive}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-70"
                    >
                      {isSyncingDrive ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Enviando para o Drive...</span>
                        </>
                      ) : (
                        <>
                          <CloudUpload className="w-3.5 h-3.5" />
                          <span>Salvar no Google Drive</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {syncError && (
                  <div className="p-2.5 mt-2 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{syncError}</span>
                  </div>
                )}
              </div>

              {/* Photos Gallery */}
              <div className={`grid gap-3 ${photos.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                {photos.map((photo, index) => (
                  <div
                    key={photo.id || index}
                    className="rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex flex-col"
                  >
                    <div className="px-2.5 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-700 truncate">
                        {photo.name}
                      </span>
                      {photo.driveFileUrl && (
                        <a
                          href={photo.driveFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-sky-700 hover:text-sky-900 shrink-0 print:hidden"
                        >
                          <span>Drive</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                    <div className="max-h-72 bg-slate-100 flex items-center justify-center p-1">
                      <img
                        src={photo.url}
                        alt={photo.name}
                        className="max-h-64 max-w-full object-contain rounded-md"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audit Timestamp & Signatures (for print layout) */}
          <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span>Registrado no sistema em: <strong>{formattedCreated}</strong></span>
              <p className="text-[11px] text-slate-400">Setor de Controle e Avaliação · CISAM / UPE</p>
            </div>
            
            <div className="w-full sm:w-56 pt-6 sm:pt-0 border-t sm:border-t-0 border-slate-200 text-center">
              <div className="border-b border-slate-400 pb-1 mb-1"></div>
              <span className="text-[10px] text-slate-500 block uppercase">
                Assinatura / Carimbo do Auditor
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
