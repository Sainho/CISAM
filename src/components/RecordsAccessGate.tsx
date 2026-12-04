import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Lock,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import {
  CHIEF_NAME,
  CHIEF_ROLE,
  CHIEF_EMAIL,
  SENDER_EMAIL,
  ChiefSession,
  ChiefAuthStatusResponse,
  getChiefAuthStatus,
  sendChiefSetupEmail,
  verifyChiefPassword,
} from '../services/chiefAuth';

interface RecordsAccessGateProps {
  onAuthenticated: (session: ChiefSession) => void;
  onBackToForm: () => void;
}

export const RecordsAccessGate: React.FC<RecordsAccessGateProps> = ({
  onAuthenticated,
  onBackToForm,
}) => {
  const [authStatus, setAuthStatus] = useState<ChiefAuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);

  const loadStatus = () => {
    setLoadingStatus(true);
    setError(null);
    return getChiefAuthStatus()
      .then((res) => setAuthStatus(res))
      .finally(() => setLoadingStatus(false));
  };

  useEffect(() => {
    let active = true;
    setLoadingStatus(true);
    getChiefAuthStatus()
      .then((res) => {
        if (active) setAuthStatus(res);
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailFeedback(null);

    if (!password) {
      setError(`Digite a senha da ${CHIEF_ROLE}.`);
      return;
    }

    setVerifying(true);
    try {
      const res = await verifyChiefPassword(password);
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
        setError(res.error || 'Senha incorreta.');
        return;
      }

      setPassword('');
      onAuthenticated(res.session);
    } catch (err: any) {
      setError(err?.message || 'Erro ao validar a senha da coordenação.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSendSetupEmail = async () => {
    setSendingEmail(true);
    setError(null);
    setEmailFeedback(null);
    try {
      const res = await sendChiefSetupEmail();
      if (!res.ok) {
        setError(res.error || 'Não foi possível enviar o e-mail de criação de senha.');
        return;
      }
      const sentAt = res.sentAt || new Date().toISOString();
      setAuthStatus((prev) => ({
        ok: true,
        chiefAuthSupported: true,
        passwordConfigured: prev?.passwordConfigured ?? false,
        passwordSetAt: prev?.passwordSetAt ?? null,
        setupEmailSentAt: sentAt,
        setupTokenPending: true,
        confirmEmailSentAt: prev?.confirmEmailSentAt ?? null,
        chiefName: prev?.chiefName || CHIEF_NAME,
        chiefRole: prev?.chiefRole || CHIEF_ROLE,
        chiefEmail: res.sentTo || CHIEF_EMAIL,
        senderEmail: res.sentFrom || SENDER_EMAIL,
      }));
      setEmailFeedback(
        `Link de criação de senha enviado de ${res.sentFrom || SENDER_EMAIL} para ${res.sentTo || CHIEF_EMAIL}.`
      );
    } catch (err: any) {
      setError(err?.message || 'Falha ao enviar o e-mail para a coordenação.');
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Aviso curto LGPD */}
        <div className="bg-amber-50/90 border-b border-amber-200/80 px-6 py-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
              Acesso restrito — Proteção de Dados (LGPD)
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              Esta área exibe dados pessoais de pacientes. Em conformidade com a <strong>LGPD</strong>, o acesso é permitido somente mediante autorização da chefia.
            </p>
          </div>
        </div>

        {/* Autorização da Chefia */}
        <div className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800 block">{CHIEF_ROLE}</span>
                <span>{CHIEF_NAME}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={loadStatus}
              disabled={loadingStatus}
              title="Atualizar status da senha"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loadingStatus ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              <span>Verificando autorização da chefia...</span>
            </div>
          ) : authStatus?.needsScriptUpdate ? (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Atualização pendente no Google Apps Script</p>
              <p>
                Publique a versão atualizada do script na conta <strong>{SENDER_EMAIL}</strong> para habilitar a autenticação da chefia.
              </p>
            </div>
          ) : authStatus && !authStatus.passwordConfigured ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200 text-xs text-slate-700 space-y-2.5">
                <p>
                  A senha da {CHIEF_ROLE} ainda não foi definida. Envie o link de criação de senha de{' '}
                  <strong>{SENDER_EMAIL}</strong> para <strong>{CHIEF_EMAIL}</strong>.
                </p>
                {authStatus.setupEmailSentAt && (
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Último link enviado em{' '}
                    {new Date(authStatus.setupEmailSentAt).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                    .
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleSendSetupEmail}
                  disabled={sendingEmail}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {sendingEmail ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>
                    {sendingEmail
                      ? 'Enviando link...'
                      : `Enviar link de criação de senha para ${CHIEF_EMAIL}`}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="records-chief-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Senha de autorização da chefia
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="records-chief-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Digite a senha da coordenação"
                    autoFocus
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500 focus:bg-white text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {verifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>{verifying ? 'Validando autorização...' : 'Autorizar acesso aos Registros'}</span>
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleSendSetupEmail}
                  disabled={sendingEmail}
                  className="text-[11px] font-medium text-sky-700 hover:text-sky-900 hover:underline cursor-pointer disabled:opacity-50"
                >
                  {sendingEmail
                    ? 'Enviando link...'
                    : `Esqueceu a senha? Enviar link de redefinição para ${CHIEF_EMAIL}`}
                </button>
              </div>
            </form>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {emailFeedback && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{emailFeedback}</span>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={onBackToForm}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao Formulário</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
