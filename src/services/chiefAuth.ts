import { APPS_SCRIPT_UPLOAD_URL, isDriveUploadConfigured } from './googleDrive';

export const CHIEF_NAME = 'Suzemires Márcia Lopes Sobral Barbosa da Silva';
export const CHIEF_ROLE = 'Coordenadora do Controle e Avaliação';
export const CHIEF_SHORT_NAME = 'Suzemires Márcia';
export const CHIEF_EMAIL = 'suzemires.marcia@upe.br';
export const SENDER_EMAIL = 'controleavaliacao.cisam@upe.br';
export const FORM_ACCESS_URL = 'https://cisam.vercel.app/';
export const MIN_CHIEF_PASSWORD_LENGTH = 6;

export interface ChiefSession {
  token: string;
  expiresAt: number;
  chiefName: string;
}

export interface ChiefAuthStatusResponse {
  ok: boolean;
  chiefAuthSupported: boolean;
  passwordConfigured: boolean;
  passwordSetAt?: string | null;
  setupEmailSentAt?: string | null;
  setupTokenPending?: boolean;
  confirmEmailSentAt?: string | null;
  chiefName?: string;
  chiefRole?: string;
  chiefEmail?: string;
  senderEmail?: string;
  needsScriptUpdate?: boolean;
  error?: string;
}

async function postChiefAction<T extends { ok?: boolean; error?: string }>(
  payload: Record<string, unknown>
): Promise<T> {
  if (!isDriveUploadConfigured()) {
    throw new Error(
      'O serviço do Google Apps Script não está configurado. Atualize e publique o arquivo google-apps-script/Code.gs.'
    );
  }

  const response = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Falha ao comunicar com o servidor de autenticação (HTTP ${response.status}).`);
  }

  const data = (await response.json().catch(() => null)) as T | null;
  if (!data) {
    throw new Error('Resposta inválida do servidor de autenticação.');
  }

  return data;
}

function isLegacyScriptError(errorMessage?: string): boolean {
  if (!errorMessage) return false;
  return /nenhum arquivo enviado/i.test(errorMessage);
}

export async function getChiefAuthStatus(): Promise<ChiefAuthStatusResponse> {
  try {
    const data = await postChiefAction<ChiefAuthStatusResponse>({
      action: 'getChiefAuthStatus',
    });

    if (isLegacyScriptError(data.error) || data.chiefAuthSupported === false) {
      return {
        ok: false,
        chiefAuthSupported: false,
        passwordConfigured: false,
        needsScriptUpdate: true,
        error:
          'Atualize e republique o Google Apps Script (google-apps-script/Code.gs) na conta controleavaliacao.cisam@upe.br para ativar a autenticação da chefia e o envio de e-mails.',
      };
    }

    return {
      ok: Boolean(data.ok),
      chiefAuthSupported: Boolean(data.chiefAuthSupported),
      passwordConfigured: Boolean(data.passwordConfigured),
      passwordSetAt: data.passwordSetAt || null,
      setupEmailSentAt: data.setupEmailSentAt || null,
      setupTokenPending: Boolean(data.setupTokenPending),
      confirmEmailSentAt: data.confirmEmailSentAt || null,
      chiefName: data.chiefName || CHIEF_NAME,
      chiefRole: data.chiefRole || CHIEF_ROLE,
      chiefEmail: data.chiefEmail || CHIEF_EMAIL,
      senderEmail: data.senderEmail || SENDER_EMAIL,
      error: data.error,
    };
  } catch (err: any) {
    return {
      ok: false,
      chiefAuthSupported: false,
      passwordConfigured: false,
      error: err?.message || 'Não foi possível verificar o status da senha da coordenação.',
    };
  }
}

export async function sendChiefSetupEmail(): Promise<{
  ok: boolean;
  message?: string;
  sentTo?: string;
  sentFrom?: string;
  sentAt?: string;
  needsScriptUpdate?: boolean;
  error?: string;
}> {
  const data = await postChiefAction<{
    ok?: boolean;
    message?: string;
    sentTo?: string;
    sentFrom?: string;
    sentAt?: string;
    error?: string;
  }>({
    action: 'sendChiefSetupEmail',
  });

  if (isLegacyScriptError(data.error)) {
    return {
      ok: false,
      needsScriptUpdate: true,
      error:
        'O Google Apps Script implantado ainda está na versão anterior. Atualize e publique uma nova versão do google-apps-script/Code.gs na conta controleavaliacao.cisam@upe.br para habilitar o envio do e-mail.',
    };
  }

  if (!data.ok) {
    return {
      ok: false,
      error: data.error || 'Não foi possível enviar o e-mail de criação de senha.',
    };
  }

  return {
    ok: true,
    message: data.message,
    sentTo: data.sentTo || CHIEF_EMAIL,
    sentFrom: data.sentFrom || SENDER_EMAIL,
    sentAt: data.sentAt || new Date().toISOString(),
  };
}

export async function validateChiefSetupToken(token: string): Promise<{
  ok: boolean;
  valid: boolean;
  chiefName?: string;
  chiefEmail?: string;
  needsScriptUpdate?: boolean;
  error?: string;
}> {
  const data = await postChiefAction<{
    ok?: boolean;
    valid?: boolean;
    chiefName?: string;
    chiefEmail?: string;
    error?: string;
  }>({
    action: 'validateChiefToken',
    token,
  });

  if (isLegacyScriptError(data.error)) {
    return {
      ok: false,
      valid: false,
      needsScriptUpdate: true,
      error:
        'O Google Apps Script implantado ainda não foi atualizado para a versão com autenticação da chefia.',
    };
  }

  return {
    ok: Boolean(data.ok),
    valid: Boolean(data.valid),
    chiefName: data.chiefName || CHIEF_NAME,
    chiefEmail: data.chiefEmail || CHIEF_EMAIL,
    error: data.error,
  };
}

export async function setChiefPassword(
  token: string,
  password: string,
  confirmPassword: string
): Promise<{
  ok: boolean;
  appUrl?: string;
  sentTo?: string;
  sentFrom?: string;
  message?: string;
  error?: string;
}> {
  const data = await postChiefAction<{
    ok?: boolean;
    appUrl?: string;
    sentTo?: string;
    sentFrom?: string;
    message?: string;
    error?: string;
  }>({
    action: 'setChiefPassword',
    token,
    password,
    confirmPassword,
  });

  if (!data.ok) {
    return {
      ok: false,
      error: data.error || 'Não foi possível definir a senha.',
    };
  }

  return {
    ok: true,
    appUrl: FORM_ACCESS_URL,
    sentTo: data.sentTo || CHIEF_EMAIL,
    sentFrom: data.sentFrom || SENDER_EMAIL,
    message: data.message,
  };
}

export async function verifyChiefPassword(password: string): Promise<{
  ok: boolean;
  session?: ChiefSession;
  passwordConfigured?: boolean;
  needsScriptUpdate?: boolean;
  error?: string;
}> {
  const data = await postChiefAction<{
    ok?: boolean;
    sessionToken?: string;
    expiresAt?: number;
    chiefName?: string;
    passwordConfigured?: boolean;
    error?: string;
  }>({
    action: 'verifyChiefPassword',
    password,
  });

  if (isLegacyScriptError(data.error)) {
    return {
      ok: false,
      needsScriptUpdate: true,
      error:
        'O Google Apps Script implantado ainda está na versão anterior. Atualize e publique uma nova versão do google-apps-script/Code.gs na conta controleavaliacao.cisam@upe.br.',
    };
  }

  if (!data.ok || !data.sessionToken) {
    return {
      ok: false,
      passwordConfigured: data.passwordConfigured,
      error: data.error || 'Senha incorreta.',
    };
  }

  return {
    ok: true,
    session: {
      token: data.sessionToken,
      expiresAt: data.expiresAt || Date.now() + 2 * 60 * 60 * 1000,
      chiefName: data.chiefName || CHIEF_NAME,
    },
  };
}

export async function validateChiefSession(sessionToken: string): Promise<boolean> {
  try {
    const data = await postChiefAction<{ ok?: boolean; valid?: boolean }>({
      action: 'validateChiefSession',
      sessionToken,
    });
    return Boolean(data.ok && data.valid);
  } catch {
    return false;
  }
}
