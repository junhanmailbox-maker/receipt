const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const { Readable } = require('stream');

// In-app OAuth (user account) — files land in YOUR own Google Drive, so this
// works with a personal Gmail account. The user connects by clicking the Drive
// button once (a Google login popup); the refresh token is stored server-side.
const CRED_DIR = process.env.CREDENTIALS_DIR
  ? path.resolve(process.env.CREDENTIALS_DIR)
  : path.join(__dirname, '..', '..', 'credentials');
const CLIENT_PATH = path.join(CRED_DIR, 'oauth-client.json');   // downloaded from Google Cloud Console
const TOKEN_PATH = path.join(CRED_DIR, 'drive-token.json');     // written after the user connects
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

function loadClientConfig() {
  if (!fs.existsSync(CLIENT_PATH)) {
    throw new Error(`Google Drive is not set up yet. Add oauth-client.json to ${CRED_DIR} (OAuth client, type "Web application").`);
  }
  const json = JSON.parse(fs.readFileSync(CLIENT_PATH, 'utf8'));
  const c = json.web || json.installed;
  if (!c || !c.client_id || !c.client_secret) {
    throw new Error(`${CLIENT_PATH} is not a valid OAuth client file.`);
  }
  return { clientId: c.client_id, clientSecret: c.client_secret };
}

function createClient(redirectUri) {
  const { clientId, clientSecret } = loadClientConfig();
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function readToken() {
  try {
    if (!fs.existsSync(TOKEN_PATH)) return null;
    return JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function saveToken(tokens) {
  if (!fs.existsSync(CRED_DIR)) fs.mkdirSync(CRED_DIR, { recursive: true });
  // Keep a prior refresh_token if Google omits it on a repeat consent.
  const existing = readToken() || {};
  const merged = { ...existing, ...tokens };
  if (!merged.refresh_token && existing.refresh_token) merged.refresh_token = existing.refresh_token;
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2), { mode: 0o600 });
  try { fs.chmodSync(TOKEN_PATH, 0o600); } catch { /* best effort */ }
}

function isConnected() {
  const token = readToken();
  return !!(token && token.refresh_token);
}

function getAuthUrl(redirectUri) {
  return createClient(redirectUri).generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // force a refresh_token
    scope: SCOPES
  });
}

async function exchangeCode(code, redirectUri) {
  if (!code) throw new Error('Missing authorization code.');
  const client = createClient(redirectUri);
  const { tokens } = await client.getToken(code);
  saveToken(tokens);
  if (!isConnected()) {
    throw new Error('Google did not return a refresh token. Remove the app at myaccount.google.com/permissions and connect again.');
  }
}

function getAuthedClient() {
  const token = readToken();
  if (!token || !token.refresh_token) {
    throw new Error('Google Drive is not connected yet. Click the Google Drive button to connect.');
  }
  const client = createClient(); // no redirect needed for API calls
  client.setCredentials({ refresh_token: token.refresh_token });
  return client;
}

async function uploadBufferToDrive({ buffer, filename, mimeType }) {
  const auth = getAuthedClient();
  const drive = google.drive({ version: 'v3', auth });

  // Optional folder in your own Drive; unset = upload to My Drive root.
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  const requestBody = { name: filename };
  if (folderId) requestBody.parents = [folderId];

  const created = await drive.files.create({
    requestBody,
    media: { mimeType, body: Readable.from(buffer) },
    fields: 'id, webViewLink, webContentLink'
  });

  return created.data;
}

module.exports = { isConnected, getAuthUrl, exchangeCode, uploadBufferToDrive };
