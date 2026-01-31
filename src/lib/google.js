const { google } = require("googleapis");
const { getSecrets } = require("./secrets");

async function getGoogleClient(scopes) {
  const secrets = await getSecrets();
  const serviceAccount = JSON.parse(secrets.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");
  const subject = secrets.GOOGLE_IMPERSONATE_USER;
  const auth = new google.auth.JWT({
    email: serviceAccount.client_email,
    key: serviceAccount.private_key,
    scopes,
    subject
  });
  await auth.authorize();
  return auth;
}

async function appendSheetRow(sheetId, sheetName, rowValues) {
  const auth = await getGoogleClient(["https://www.googleapis.com/auth/spreadsheets"]);
  const sheets = google.sheets({ version: "v4", auth });
  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `${sheetName}!A1`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [rowValues]
    }
  });
}

async function updateSheetRow(sheetId, sheetName, rowIndex, rowValues) {
  const auth = await getGoogleClient(["https://www.googleapis.com/auth/spreadsheets"]);
  const sheets = google.sheets({ version: "v4", auth });
  const range = `${sheetName}!A${rowIndex}:K${rowIndex}`;
  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [rowValues]
    }
  });
}

async function findRowByEmailOrPhone(sheetId, sheetName, email, phone) {
  const auth = await getGoogleClient(["https://www.googleapis.com/auth/spreadsheets.readonly"]);
  const sheets = google.sheets({ version: "v4", auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${sheetName}!A:K`
  });
  const rows = response.data.values || [];
  const emailLower = (email || "").toLowerCase();
  const phoneClean = (phone || "").replace(/[^\d+]/g, "");
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowEmail = (row[2] || "").toLowerCase();
    const rowPhone = (row[3] || "").replace(/[^\d+]/g, "");
    if (emailLower && rowEmail === emailLower) return { rowIndex: i + 1, row };
    if (phoneClean && rowPhone === phoneClean) return { rowIndex: i + 1, row };
  }
  return null;
}

async function findRowByLeadId(sheetId, sheetName, leadId) {
  const auth = await getGoogleClient(["https://www.googleapis.com/auth/spreadsheets.readonly"]);
  const sheets = google.sheets({ version: "v4", auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: `${sheetName}!A:K`
  });
  const rows = response.data.values || [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row[0] === leadId) return { rowIndex: i + 1, row };
  }
  return null;
}

async function createCalendarEvent(calendarId, event) {
  const auth = await getGoogleClient(["https://www.googleapis.com/auth/calendar"]);
  const calendar = google.calendar({ version: "v3", auth });
  const response = await calendar.events.insert({
    calendarId,
    requestBody: event
  });
  return response.data;
}

module.exports = {
  appendSheetRow,
  updateSheetRow,
  findRowByEmailOrPhone,
  findRowByLeadId,
  createCalendarEvent
};
