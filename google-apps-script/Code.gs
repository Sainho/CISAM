/**
 * CISAM / UPE - Controle e Avaliação
 * Google Apps Script para recebimento de fotos do formulário sem exigir login do usuário.
 *
 * COMO PUBLICAR (1 única vez):
 * 1. Acesse https://script.google.com com a conta Google dona/editora da pasta abaixo.
 * 2. Crie um "Novo projeto", apague o conteúdo padrão e cole este código inteiro.
 * 3. Clique em "Implantar" > "Nova implantação" > engrenagem > "App da Web".
 * 4. Em "Executar como": selecione "Eu (seu e-mail)".
 * 5. Em "Quem pode acessar": selecione "Qualquer pessoa".
 * 6. Clique em "Implantar", autorize o acesso ao Google Drive e copie a URL gerada (termina em /exec).
 * 7. Configure a URL em VITE_DRIVE_UPLOAD_ENDPOINT (ou envie no chat para fixar no app).
 */

var FOLDER_ID = '1LDHL1JPMdMY-5QXLfQbhV68cSfVqT4sHTvyAF0CTKXVEvXmu8p6mH3vr4Vb6fbJ0U8-YoNwr';

function doGet() {
  return createJsonResponse({
    ok: true,
    service: 'CISAM Drive Photo Uploader',
    folderId: FOLDER_ID,
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ ok: false, error: 'Corpo da requisição vazio.' });
    }

    var payload = JSON.parse(e.postData.contents);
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

    // Opcional: permite visualização por quem tiver o link (ignora erro caso a política da organização bloqueie)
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
  } catch (err) {
    return createJsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function sanitizeFileName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_').trim() || ('foto_' + Date.now() + '.jpg');
}

function createJsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
