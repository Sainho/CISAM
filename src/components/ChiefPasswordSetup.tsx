import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import {
  CHIEF_NAME,
  CHIEF_ROLE,
  CHIEF_EMAIL,
  SENDER_EMAIL,
  FORM_ACCESS_URL,
  MIN_CHIEF_PASSWORD_LENGTH,
  validateChiefSetupToken,
  setChiefPassword,
  sendChiefSetupEmail,
} from '../services/chiefAuth';

interface ChiefPasswordSetupProps {
  token: string;
  onBackToApp: () => void;
}

export const ChiefPasswordSetup: React.FC<ChiefPasswordSetupProps> = ({
  token,
  onBackToApp,
}) => {
  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [completedInfo, setCompletedInfo] = useState<{
    appUrl: string;
    sentTo: string;
    sentFrom: string;
  } | null>(null);

  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      setValidating(true);
      setTokenError(null);
      try {
        const result = await validateChiefSetupToken(token);
        if (!active) return;
        if (result.ok && result.valid) {
          setTokenValid(true);
        } else {
          setTokenValid(false);
          setTokenError(result.error || 'Link inválido ou expirado.');
        }
      } catch (err: any) {
        if (!active) return;
        setTokenValid(false);
        setTokenError(err?.message || 'Não foi possível validar o link de criação de senha.');
      } finally {
        if (active) setValidating(false);
      }
    };
    check();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (password.length < MIN_CHIEF_PASSWORD_LENGTH) {
      setFormError(`A senha deve conter pelo menos ${MIN_CHIEF_PASSWORD_LENGTH} caracteres quaisquer.`);
      return;
    }

    if (password !== confirmPassword) {
      setFormError('A confirmação de senha não coincide com a senha informada.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await setChiefPassword(token, password, confirmPassword);
      if (!result.ok) {
        setFormError(result.error || 'Não foi possível salvar a senha.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      setCompletedInfo({
        appUrl: result.appUrl || FORM_ACCESS_URL,
        sentTo: result.sentTo || CHIEF_EMAIL,
        sentFrom: result.sentFrom || SENDER_EMAIL,
      });
    } catch (err: any) {
      setFormError(err?.message || 'Erro ao salvar a senha. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendLink = async () => {
    setResending(true);
    setResendMessage(null);
    setResendError(null);
    try {
      const res = await sendChiefSetupEmail();
      if (res.ok) {
        setResendMessage(
          `Novo link enviado de ${res.sentFrom || SENDER_EMAIL} para ${res.sentTo || CHIEF_EMAIL}.`
        );
      } else {
        setResendError(res.error || 'Não foi possível reenviar o link.');
      }
    } catch (err: any) {
      setResendError(err?.message || 'Erro ao solicitar novo link.');
    } finally {
      setResending(false);
    }
  };

  const hasMinLength = password.length >= MIN_CHIEF_PASSWORD_LENGTH;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        {/* Top institutional header */}
        <div className="bg-gradient-to-r from-sky-700 to-indigo-800 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-sky-100 font-semibold block">
                Hospital CISAM · Universidade de Pernambuco
              </span>
              <h1 className="text-lg font-bold leading-snug mt-0.5">
                Criação de Senha da Coordenação
              </h1>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Authorized Coordinator Card */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 block">
              {CHIEF_ROLE}
            </span>
            <p className="text-sm font-semibold text-slate-900">{CHIEF_NAME}</p>
            <p className="text-slate-500 font-mono text-[11px]">{CHIEF_EMAIL}</p>
          </div>

          {validating ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
              <span>Validando link de criação de senha...</span>
            </div>
          ) : completedInfo ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Senha definida com sucesso!</span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Um e-mail de confirmação foi enviado de{' '}
                  <strong className="font-mono">{completedInfo.sentFrom}</strong> para{' '}
                  <strong className="font-mono">{completedInfo.sentTo}</strong> contendo a senha definida e o link de acesso ao formulário.
                </p>
              </div>

              <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Link de acesso ao formulário:</span>
                  <a
                    href={completedInfo.appUrl}
                    className="font-mono font-semibold text-sky-800 hover:underline break-all"
                  >
                    {completedInfo.appUrl}
                  </a>
                </div>
                <a
                  href={completedInfo.appUrl}
                  className="p-2 text-sky-700 hover:bg-sky-100 rounded-lg shrink-0"
                  title="Abrir endereço oficial"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              <button
                type="button"
                onClick={onBackToApp}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                Acessar o Formulário CISAM
              </button>
            </div>
          ) : !tokenValid ? (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-rose-950">Link indisponível</p>
                  <p>{tokenError}</p>
                </div>
              </div>

              {resendMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{resendMessage}</span>
                </div>
              )}

              {resendError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {resendError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <button
                  type="button"
                  onClick={handleResendLink}
                  disabled={resending}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-70 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {resending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>Enviar novo link para {CHIEF_EMAIL}</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="py-2.5 px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar ao formulário</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Defina abaixo a senha que será exigida para alterar o status dos registros em{' '}
                <strong>Visualizar detalhes e comprovante</strong>. Após salvar, você receberá um e-mail de confirmação com o link de acesso e a senha definida.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="chief-new-password" className="block text-sm font-medium text-slate-900">
                  Nova senha <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="chief-new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Digite pelo menos 6 caracteres quaisquer"
                    autoComplete="new-password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className={`text-[11px] ${hasMinLength ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {hasMinLength
                    ? `✓ Mínimo de ${MIN_CHIEF_PASSWORD_LENGTH} caracteres atendido`
                    : `Mínimo de ${MIN_CHIEF_PASSWORD_LENGTH} caracteres quaisquer (${password.length}/${MIN_CHIEF_PASSWORD_LENGTH})`}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="chief-confirm-password" className="block text-sm font-medium text-slate-900">
                  Confirmar senha <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="chief-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Repita a senha digitada acima"
                    autoComplete="new-password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showConfirm ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p className={`text-[11px] ${passwordsMatch ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {passwordsMatch ? '✓ As senhas conferem' : 'As senhas digitadas não conferem'}
                  </p>
                )}
              </div>

              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-70 rounded-lg shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Salvando e enviando e-mail...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Definir Senha</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onBackToApp}
                  disabled={submitting}
                  className="py-2.5 px-4 text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
