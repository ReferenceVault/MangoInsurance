const { google } = require("googleapis");
const { getSecrets } = require("./secrets");

async function getGmailClient() {
  const secrets = await getSecrets();
  const serviceAccount = JSON.parse(secrets.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");
  const subject = secrets.GOOGLE_IMPERSONATE_USER;
  const auth = new google.auth.JWT({
    email: serviceAccount.client_email,
    key: serviceAccount.private_key,
    scopes: ["https://www.googleapis.com/auth/gmail.send"],
    subject
  });
  await auth.authorize();
  return google.gmail({ version: "v1", auth });
}

function buildRawEmail({ to, from, subject, htmlBody, textBody }) {
  const boundary = `boundary_${Date.now()}`;
  const lines = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "",
    textBody,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "",
    htmlBody,
    "",
    `--${boundary}--`
  ];
  const raw = lines.join("\r\n");
  return Buffer.from(raw).toString("base64url");
}

async function sendEmail(message) {
  const gmail = await getGmailClient();
  await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: buildRawEmail(message)
    }
  });
}

module.exports = {
  sendEmail
};
