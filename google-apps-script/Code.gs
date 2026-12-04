/**
 * CISAM / UPE - Controle e Avaliação
 * Google Apps Script para:
 * 1) Recebimento de fotos do formulário no Google Drive sem exigir login do usuário.
 * 2) Autenticação por senha da chefia do Controle e Avaliação e envio oficial de e-mails
 *    de controleavaliacao.cisam@upe.br para suzemires.marcia@upe.br.
 *
 * COMO PUBLICAR / ATUALIZAR:
 * 1. Acesse https://script.google.com logado na conta controleavaliacao.cisam@upe.br.
 * 2. Abra o projeto existente, substitua todo o código por este arquivo e salve.
 * 3. Clique em "Implantar" > "Gerenciar implantações" > ícone de lápis (Editar).
 * 4. Em "Versão": selecione "Nova versão".
 * 5. Confirme "Executar como": "Eu (controleavaliacao.cisam@upe.br)" e "Quem pode acessar": "Qualquer pessoa".
 * 6. Clique em "Implantar" e autorize as permissões solicitadas (Google Drive e envio de e-mails).
 */

var FOLDER_ID = '1LDHL1JPMdMY-5QXLfQbhV68cSfVqT4sHTvyAF0CTKXVEvXmu8p6mH3vr4Vb6fbJ0U8-YoNwr';
var APP_PUBLIC_URL = 'https://cisam.vercel.app/';

var CHIEF_NAME = 'Suzemires Márcia Lopes Sobral Barbosa da Silva';
var CHIEF_ROLE = 'Coordenadora do Controle e Avaliação';
var CHIEF_EMAIL = 'suzemires.marcia@upe.br';
var SENDER_EMAIL = 'controleavaliacao.cisam@upe.br';
var SENDER_NAME = 'Controle e Avaliação - CISAM/UPE';

var MIN_PASSWORD_LENGTH = 6;
var MAX_PASSWORD_LENGTH = 128;
var HASH_ITERATIONS = 1000;
var SETUP_TOKEN_TTL_MS = 48 * 60 * 60 * 1000; // 48 horas
var SESSION_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 horas
var EMAIL_COOLDOWN_MS = 60 * 1000; // 60 segundos entre envios
var MAX_FAILED_ATTEMPTS = 5;
var LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutos

var PROP_PASSWORD_SALT = 'CHIEF_PASSWORD_SALT';
var PROP_PASSWORD_HASH = 'CHIEF_PASSWORD_HASH';
var PROP_PASSWORD_SET_AT = 'CHIEF_PASSWORD_SET_AT';
var PROP_SETUP_TOKEN_HASH = 'CHIEF_SETUP_TOKEN_HASH';
var PROP_SETUP_TOKEN_EXP = 'CHIEF_SETUP_TOKEN_EXP';
var PROP_SETUP_EMAIL_SENT_AT = 'CHIEF_SETUP_EMAIL_SENT_AT';
var PROP_CONFIRM_EMAIL_SENT_AT = 'CHIEF_CONFIRM_EMAIL_SENT_AT';
var PROP_LAST_EMAIL_AT = 'CHIEF_LAST_EMAIL_AT';
var PROP_SESSION_HASH = 'CHIEF_SESSION_HASH';
var PROP_SESSION_EXP = 'CHIEF_SESSION_EXP';
var PROP_FAILED_ATTEMPTS = 'CHIEF_FAILED_ATTEMPTS';
var PROP_LOCKOUT_UNTIL = 'CHIEF_LOCKOUT_UNTIL';

function doGet() {
  return createJsonResponse(buildAuthStatusPayload(true));
}

/**
 * Execute esta função diretamente no editor do Apps Script (botão "Executar") para:
 * 1) Autorizar as permissões de envio de e-mail na conta controleavaliacao.cisam@upe.br
 * 2) Enviar imediatamente o e-mail com o link de criação de senha para suzemires.marcia@upe.br
 */
function enviarEmailCriacaoSenhaAgora() {
  var result = handleSendChiefSetupEmail();
  Logger.log(result.getContent());
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ ok: false, error: 'Corpo da requisição vazio.' });
    }

    var payload = JSON.parse(e.postData.contents);
    var action = payload && payload.action ? String(payload.action) : 'uploadPhoto';

    switch (action) {
      case 'getChiefAuthStatus':
        return handleGetChiefAuthStatus();
      case 'sendChiefSetupEmail':
        return handleSendChiefSetupEmail();
      case 'validateChiefToken':
        return handleValidateChiefToken(payload);
      case 'setChiefPassword':
        return handleSetChiefPassword(payload);
      case 'verifyChiefPassword':
        return handleVerifyChiefPassword(payload);
      case 'validateChiefSession':
        return handleValidateChiefSession(payload);
      case 'uploadPhoto':
      default:
        return handleUploadPhoto(payload);
    }
  } catch (err) {
    return createJsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* ============================================================================
   1. UPLOAD DE FOTOS PARA O GOOGLE DRIVE
============================================================================ */

function handleUploadPhoto(payload) {
  var base64Data = payload.base64Data;
  var mimeType = payload.mimeType || 'image/jpeg';
  var fileName = sanitizeFileName(payload.fileName || ('cisam_prontuario_' + Date.now() + '.jpg'));

  if (!base64Data) {
    return createJsonResponse({ ok: false, error: 'Nenhum arquivo enviado.' });
  }

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);

  var folder = DriveApp.getFolderById(FOLDER_ID);
  var file = folder.createFile(blob);

  var descriptionParts = [
    'Foto de ocorrência em prontuário - CISAM/UPE',
    payload.patientName ? 'Paciente: ' + payload.patientName : '',
    payload.protocolNumber ? 'Prontuário/Protocolo: ' + payload.protocolNumber : '',
    'Enviado em: ' + new Date().toISOString(),
  ].filter(Boolean);

  file.setDescription(descriptionParts.join(' | '));

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Mantém a permissão herdada da pasta
  }

  var fileId = file.getId();
  return createJsonResponse({
    ok: true,
    id: fileId,
    name: file.getName(),
    webViewLink: 'https://drive.google.com/file/d/' + fileId + '/view',
  });
}

/* ============================================================================
   2. AUTENTICAÇÃO DA COORDENADORA DO CONTROLE E AVALIAÇÃO & ENVIO DE E-MAILS
============================================================================ */

function buildAuthStatusPayload(includeServiceMeta) {
  var props = PropertiesService.getScriptProperties();
  var hasPassword = Boolean(props.getProperty(PROP_PASSWORD_HASH));
  var setupHash = props.getProperty(PROP_SETUP_TOKEN_HASH);
  var setupExp = Number(props.getProperty(PROP_SETUP_TOKEN_EXP) || '0');
  var setupTokenPending = Boolean(setupHash && setupExp && Date.now() <= setupExp);

  var base = {
    ok: true,
    chiefAuthSupported: true,
    passwordConfigured: hasPassword,
    passwordSetAt: props.getProperty(PROP_PASSWORD_SET_AT) || null,
    setupEmailSentAt: props.getProperty(PROP_SETUP_EMAIL_SENT_AT) || null,
    setupTokenPending: setupTokenPending,
    confirmEmailSentAt: props.getProperty(PROP_CONFIRM_EMAIL_SENT_AT) || null,
    chiefName: CHIEF_NAME,
    chiefRole: CHIEF_ROLE,
    chiefEmail: CHIEF_EMAIL,
    senderEmail: SENDER_EMAIL,
  };

  if (includeServiceMeta) {
    base.service = 'CISAM Drive Photo Uploader & Chief Auth';
    base.version = '2.1';
    base.folderId = FOLDER_ID;
  }

  return base;
}

function handleGetChiefAuthStatus() {
  return createJsonResponse(buildAuthStatusPayload(false));
}

function handleSendChiefSetupEmail() {
  var props = PropertiesService.getScriptProperties();
  var now = Date.now();
  var lastSent = Number(props.getProperty(PROP_LAST_EMAIL_AT) || '0');

  if (lastSent && now - lastSent < EMAIL_COOLDOWN_MS) {
    var waitSeconds = Math.ceil((EMAIL_COOLDOWN_MS - (now - lastSent)) / 1000);
    return createJsonResponse({
      ok: false,
      error: 'Um link já foi enviado recentemente. Aguarde ' + waitSeconds + 's para solicitar novamente.',
    });
  }

  var rawToken = generateSecureToken();
  var tokenHash = sha256Hex(rawToken);
  var expiresAt = now + SETUP_TOKEN_TTL_MS;
  var sentAtIso = new Date(now).toISOString();

  props.setProperties({
    CHIEF_SETUP_TOKEN_HASH: tokenHash,
    CHIEF_SETUP_TOKEN_EXP: String(expiresAt),
    CHIEF_SETUP_EMAIL_SENT_AT: sentAtIso,
    CHIEF_LAST_EMAIL_AT: String(now),
  });

  var setupLink = APP_PUBLIC_URL + '?definir-senha=' + encodeURIComponent(rawToken);
  var subject = 'CISAM/UPE - Criação de Senha (' + CHIEF_ROLE + ')';

  var textBody = [
    'Olá, ' + CHIEF_NAME + ',',
    '',
    'Foi solicitada a criação da senha exclusiva da ' + CHIEF_ROLE + ' para autorização de alteração de status nos registros de inconsistências em prontuários do CISAM/UPE.',
    '',
    'Acesse o link abaixo para definir e confirmar sua senha (com pelo menos 6 caracteres quaisquer):',
    setupLink,
    '',
    'Este link é pessoal, de uso único e válido por 48 horas.',
    '',
    'Atenciosamente,',
    SENDER_NAME,
    SENDER_EMAIL,
  ].join('\n');

  var htmlBody =
    '<div style="font-family: Arial, Helvetica, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">' +
    '  <div style="background: #0369a1; color: #ffffff; padding: 20px 24px;">' +
    '    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.9;">Hospital CISAM · Universidade de Pernambuco</div>' +
    '    <h2 style="margin: 6px 0 0 0; font-size: 18px;">Criação de Senha — ' + escapeHtml(CHIEF_ROLE) + '</h2>' +
    '  </div>' +
    '  <div style="padding: 24px; line-height: 1.6; font-size: 14px;">' +
    '    <p style="margin-top: 0;">Prezada <strong>' + escapeHtml(CHIEF_NAME) + '</strong>,</p>' +
    '    <p>Para autorizar a alteração de status na visualização de detalhes e comprovante do sistema de registros de prontuários do CISAM, clique no botão abaixo para criar e confirmar sua senha (mínimo de 6 caracteres quaisquer):</p>' +
    '    <p style="text-align: center; margin: 28px 0;">' +
    '      <a href="' + escapeHtml(setupLink) + '" style="display: inline-block; background: #0369a1; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">Criar Senha da Coordenação</a>' +
    '    </p>' +
    '    <p style="font-size: 12px; color: #475569;">Caso o botão não funcione, copie e cole o endereço abaixo no navegador:<br/>' +
    '      <a href="' + escapeHtml(setupLink) + '" style="color: #0369a1; word-break: break-all;">' + escapeHtml(setupLink) + '</a>' +
    '    </p>' +
    '    <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">Este link é de uso único e expira em 48 horas.</p>' +
    '  </div>' +
    '  <div style="background: #f8fafc; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">' +
    '    ' + escapeHtml(SENDER_NAME) + ' · ' + escapeHtml(SENDER_EMAIL) +
    '  </div>' +
    '</div>';

  var actualSender = sendSectorEmail(CHIEF_EMAIL, subject, textBody, htmlBody);

  return createJsonResponse({
    ok: true,
    sentTo: CHIEF_EMAIL,
    sentFrom: actualSender,
    sentAt: sentAtIso,
    message: 'E-mail com link de criação de senha enviado para ' + CHIEF_EMAIL + '.',
  });
}

function handleValidateChiefToken(payload) {
  var check = verifySetupToken(payload && payload.token);
  if (!check.valid) {
    return createJsonResponse({
      ok: false,
      valid: false,
      error: check.error,
    });
  }

  return createJsonResponse({
    ok: true,
    valid: true,
    chiefName: CHIEF_NAME,
    chiefEmail: CHIEF_EMAIL,
    senderEmail: SENDER_EMAIL,
  });
}

function handleSetChiefPassword(payload) {
  var check = verifySetupToken(payload && payload.token);
  if (!check.valid) {
    return createJsonResponse({
      ok: false,
      error: check.error,
    });
  }

  var password = typeof payload.password === 'string' ? payload.password : '';
  var confirmPassword = typeof payload.confirmPassword === 'string' ? payload.confirmPassword : '';

  if (password.length < MIN_PASSWORD_LENGTH) {
    return createJsonResponse({
      ok: false,
      error: 'A senha deve ter pelo menos ' + MIN_PASSWORD_LENGTH + ' caracteres.',
    });
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return createJsonResponse({
      ok: false,
      error: 'A senha deve ter no máximo ' + MAX_PASSWORD_LENGTH + ' caracteres.',
    });
  }

  if (password !== confirmPassword) {
    return createJsonResponse({
      ok: false,
      error: 'A confirmação de senha não confere com a senha informada.',
    });
  }

  var salt = generateSecureToken();
  var passwordHash = hashPassword(password, salt);

  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    CHIEF_PASSWORD_SALT: salt,
    CHIEF_PASSWORD_HASH: passwordHash,
    CHIEF_PASSWORD_SET_AT: new Date().toISOString(),
  });

  // Invalida o link de uso único, limpa bloqueios e revoga sessões anteriores
  props.deleteProperty(PROP_SETUP_TOKEN_HASH);
  props.deleteProperty(PROP_SETUP_TOKEN_EXP);
  props.deleteProperty(PROP_FAILED_ATTEMPTS);
  props.deleteProperty(PROP_LOCKOUT_UNTIL);
  props.deleteProperty(PROP_SESSION_HASH);
  props.deleteProperty(PROP_SESSION_EXP);

  // Envia e-mail de confirmação com o link do formulário e a senha definida
  var subject = 'CISAM/UPE - Confirmação de Senha e Acesso ao Formulário';

  var textBody = [
    'Olá, ' + CHIEF_NAME + ',',
    '',
    'Sua senha da ' + CHIEF_ROLE + ' foi definida com sucesso.',
    '',
    'Link de acesso ao formulário:',
    APP_PUBLIC_URL,
    '',
    'Senha definida:',
    password,
    '',
    'Utilize esta senha em "Visualizar detalhes e comprovante" sempre que precisar alterar o status de um registro.',
    '',
    'Atenciosamente,',
    SENDER_NAME,
    SENDER_EMAIL,
  ].join('\n');

  var htmlBody =
    '<div style="font-family: Arial, Helvetica, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">' +
    '  <div style="background: #047857; color: #ffffff; padding: 20px 24px;">' +
    '    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.9;">Hospital CISAM · Universidade de Pernambuco</div>' +
    '    <h2 style="margin: 6px 0 0 0; font-size: 18px;">Senha da Coordenação Definida com Sucesso</h2>' +
    '  </div>' +
    '  <div style="padding: 24px; line-height: 1.6; font-size: 14px;">' +
    '    <p style="margin-top: 0;">Prezada <strong>' + escapeHtml(CHIEF_NAME) + '</strong>,</p>' +
    '    <p>Sua senha exclusiva de <strong>' + escapeHtml(CHIEF_ROLE) + '</strong> foi cadastrada. Abaixo estão seus dados de acesso:</p>' +
    '    <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">' +
    '      <div style="margin-bottom: 12px;">' +
    '        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;">Link de acesso ao formulário</div>' +
    '        <a href="' + escapeHtml(APP_PUBLIC_URL) + '" style="color: #0369a1; font-weight: bold; word-break: break-all;">' + escapeHtml(APP_PUBLIC_URL) + '</a>' +
    '      </div>' +
    '      <div>' +
    '        <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;">Senha definida</div>' +
    '        <div style="font-family: monospace; font-size: 16px; font-weight: bold; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; display: inline-block; margin-top: 4px;">' + escapeHtml(password) + '</div>' +
    '      </div>' +
    '    </div>' +
    '    <p style="text-align: center; margin: 24px 0;">' +
    '      <a href="' + escapeHtml(APP_PUBLIC_URL) + '" style="display: inline-block; background: #0369a1; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">Acessar Formulário CISAM</a>' +
    '    </p>' +
    '    <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">Esta senha será solicitada ao alterar o status dos registros na tela "Visualizar detalhes e comprovante".</p>' +
    '  </div>' +
    '  <div style="background: #f8fafc; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">' +
    '    ' + escapeHtml(SENDER_NAME) + ' · ' + escapeHtml(SENDER_EMAIL) +
    '  </div>' +
    '</div>';

  var actualSender = sendSectorEmail(CHIEF_EMAIL, subject, textBody, htmlBody);
  props.setProperty(PROP_CONFIRM_EMAIL_SENT_AT, new Date().toISOString());

  return createJsonResponse({
    ok: true,
    appUrl: APP_PUBLIC_URL,
    sentTo: CHIEF_EMAIL,
    sentFrom: actualSender,
    message: 'Senha definida com sucesso e e-mail de confirmação enviado para ' + CHIEF_EMAIL + '.',
  });
}

function handleVerifyChiefPassword(payload) {
  var props = PropertiesService.getScriptProperties();
  var now = Date.now();
  var lockoutUntil = Number(props.getProperty(PROP_LOCKOUT_UNTIL) || '0');

  if (lockoutUntil && now < lockoutUntil) {
    var minsLeft = Math.ceil((lockoutUntil - now) / 60000);
    return createJsonResponse({
      ok: false,
      error: 'Muitas tentativas incorretas. Tente novamente em ' + minsLeft + ' minuto(s).',
    });
  }

  var storedHash = props.getProperty(PROP_PASSWORD_HASH);
  var storedSalt = props.getProperty(PROP_PASSWORD_SALT);

  if (!storedHash || !storedSalt) {
    return createJsonResponse({
      ok: false,
      passwordConfigured: false,
      error: 'A senha da ' + CHIEF_ROLE + ' ainda não foi criada. Solicite o envio do link de criação para ' + CHIEF_EMAIL + '.',
    });
  }

  var password = typeof payload.password === 'string' ? payload.password : '';
  if (!password) {
    return createJsonResponse({ ok: false, error: 'Informe a senha da ' + CHIEF_ROLE + '.' });
  }

  var candidateHash = hashPassword(password, storedSalt);
  if (!timingSafeEqual(candidateHash, storedHash)) {
    var attempts = Number(props.getProperty(PROP_FAILED_ATTEMPTS) || '0') + 1;
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      props.setProperties({
        CHIEF_FAILED_ATTEMPTS: '0',
        CHIEF_LOCKOUT_UNTIL: String(now + LOCKOUT_DURATION_MS),
      });
      return createJsonResponse({
        ok: false,
        error: 'Senha incorreta. Acesso temporariamente bloqueado por 15 minutos devido a múltiplas tentativas.',
      });
    }
    props.setProperty(PROP_FAILED_ATTEMPTS, String(attempts));
    return createJsonResponse({
      ok: false,
      error: 'Senha incorreta. Alteração permitida apenas para ' + CHIEF_NAME + '.',
    });
  }

  props.deleteProperty(PROP_FAILED_ATTEMPTS);
  props.deleteProperty(PROP_LOCKOUT_UNTIL);

  var sessionToken = generateSecureToken();
  var expiresAt = now + SESSION_TOKEN_TTL_MS;

  props.setProperties({
    CHIEF_SESSION_HASH: sha256Hex(sessionToken),
    CHIEF_SESSION_EXP: String(expiresAt),
  });

  return createJsonResponse({
    ok: true,
    sessionToken: sessionToken,
    expiresAt: expiresAt,
    chiefName: CHIEF_NAME,
  });
}

function handleValidateChiefSession(payload) {
  var token = payload && typeof payload.sessionToken === 'string' ? payload.sessionToken.trim() : '';
  if (!token) {
    return createJsonResponse({ ok: false, valid: false, error: 'Sessão não informada.' });
  }

  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty(PROP_SESSION_HASH);
  var exp = Number(props.getProperty(PROP_SESSION_EXP) || '0');

  if (!storedHash || !exp || Date.now() > exp) {
    return createJsonResponse({ ok: false, valid: false, error: 'Sessão expirada. Informe a senha novamente.' });
  }

  if (!timingSafeEqual(sha256Hex(token), storedHash)) {
    return createJsonResponse({ ok: false, valid: false, error: 'Sessão inválida. Informe a senha novamente.' });
  }

  return createJsonResponse({
    ok: true,
    valid: true,
    chiefName: CHIEF_NAME,
    expiresAt: exp,
  });
}

/* ============================================================================
   UTILITÁRIOS DE SEGURANÇA E E-MAIL
============================================================================ */

function verifySetupToken(rawToken) {
  var token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    return { valid: false, error: 'Link de definição de senha inválido.' };
  }

  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty(PROP_SETUP_TOKEN_HASH);
  var exp = Number(props.getProperty(PROP_SETUP_TOKEN_EXP) || '0');

  if (!storedHash || !exp) {
    return { valid: false, error: 'Este link já foi utilizado ou não é mais válido. Solicite um novo link por e-mail.' };
  }

  if (Date.now() > exp) {
    props.deleteProperty(PROP_SETUP_TOKEN_HASH);
    props.deleteProperty(PROP_SETUP_TOKEN_EXP);
    return { valid: false, error: 'Este link expirou. Solicite um novo link de criação de senha.' };
  }

  if (!timingSafeEqual(sha256Hex(token), storedHash)) {
    return { valid: false, error: 'Link de definição de senha inválido ou substituído por uma solicitação mais recente.' };
  }

  return { valid: true };
}

function sendSectorEmail(to, subject, textBody, htmlBody) {
  var activeEmail = '';
  try {
    activeEmail = Session.getEffectiveUser().getEmail() || '';
  } catch (e) {
    activeEmail = '';
  }

  try {
    var options = {
      name: SENDER_NAME,
      replyTo: SENDER_EMAIL,
      htmlBody: htmlBody,
    };

    var aliases = GmailApp.getAliases() || [];
    var canUseFromAlias =
      activeEmail.toLowerCase() === SENDER_EMAIL.toLowerCase() ||
      aliases.some(function (a) {
        return String(a).toLowerCase() === SENDER_EMAIL.toLowerCase();
      });

    if (canUseFromAlias) {
      options.from = SENDER_EMAIL;
    }

    GmailApp.sendEmail(to, subject, textBody, options);
    return options.from || activeEmail || SENDER_EMAIL;
  } catch (gmailErr) {
    MailApp.sendEmail({
      to: to,
      subject: subject,
      body: textBody,
      htmlBody: htmlBody,
      name: SENDER_NAME,
      replyTo: SENDER_EMAIL,
    });
    return activeEmail || SENDER_EMAIL;
  }
}

function generateSecureToken() {
  var raw = Utilities.getUuid() + '-' + Utilities.getUuid() + '-' + Date.now() + '-' + Math.random();
  return sha256Hex(raw);
}

function hashPassword(password, salt) {
  var current = salt + ':' + password;
  for (var i = 0; i < HASH_ITERATIONS; i++) {
    current = sha256Hex(current + ':' + salt);
  }
  return current;
}

function sha256Hex(input) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var b = digest[i];
    if (b < 0) b += 256;
    var h = b.toString(16);
    if (h.length === 1) h = '0' + h;
    hex += h;
  }
  return hex;
}

function timingSafeEqual(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  var maxLen = Math.max(strA.length, strB.length);
  var diff = strA.length ^ strB.length;
  for (var i = 0; i < maxLen; i++) {
    var codeA = i < strA.length ? strA.charCodeAt(i) : 0;
    var codeB = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFileName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_').trim() || ('foto_' + Date.now() + '.jpg');
}

function createJsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
