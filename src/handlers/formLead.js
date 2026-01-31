const { v4: uuidv4 } = require("uuid");
const { getConfig } = require("../lib/config");
const { getSecrets } = require("../lib/secrets");
const { putLead } = require("../lib/dynamo");
const { appendSheetRow } = require("../lib/google");
const { sendEmail } = require("../lib/gmail");
const { buildInitialEmail } = require("../lib/templates");
const { jsonResponse, safeString, toE164, addDays, nowIso, sha256Hex, getRawBody } = require("../lib/utils");

function parseFormBody(rawBody) {
  const params = new URLSearchParams(rawBody || "");
  return {
    fullName: params.get("fullName") || "",
    email: params.get("email") || "",
    phone: params.get("phone") || ""
  };
}

function buildUnsubscribeUrl(baseUrl, leadId, secret) {
  const signature = sha256Hex(`${leadId}:${secret}`);
  return `${baseUrl}/unsubscribe?leadId=${encodeURIComponent(leadId)}&sig=${signature}`;
}

exports.handler = async (event) => {
  const config = getConfig();
  const secrets = await getSecrets();
  const rawBody = getRawBody(event);
  const contentType = event.headers?.["content-type"] || event.headers?.["Content-Type"] || "";

  let payload = {};
  if (contentType.includes("application/json")) {
    try {
      payload = JSON.parse(rawBody || "{}");
    } catch (error) {
      payload = {};
    }
  } else {
    payload = parseFormBody(rawBody);
  }

  const fullName = safeString(payload.fullName);
  const email = safeString(payload.email);
  const phone = toE164(payload.phone || "");

  if (!fullName || !email) {
    return jsonResponse(400, { ok: false, error: "fullName and email are required" });
  }

  const leadId = uuidv4();
  const submissionTs = nowIso();
  const firstName = fullName.split(" ")[0] || "there";
  const nextFollowupAt = addDays(new Date(submissionTs), config.followupDays[0]).toISOString();
  const unsubscribeUrl = buildUnsubscribeUrl(config.baseUrl, leadId, secrets.UNSUBSCRIBE_SECRET);

  const lead = {
    leadId,
    fullName,
    email,
    phone,
    submissionTs,
    status: "Pending",
    followUpCount: 0,
    lastFollowupTs: null,
    nextFollowupAt,
    appointmentTime: null,
    calendlyEventId: null,
    notes: "Form submission"
  };

  await putLead(lead);
  await appendSheetRow(config.googleSheetId, config.googleSheetName, [
    lead.leadId,
    lead.fullName,
    lead.email,
    lead.phone,
    lead.submissionTs,
    lead.status,
    lead.followUpCount,
    lead.lastFollowupTs,
    lead.appointmentTime,
    lead.calendlyEventId,
    lead.notes
  ]);

  const emailTemplate = buildInitialEmail({
    firstName,
    calendlyLink: secrets.CALENDLY_LINK,
    businessName: secrets.BUSINESS_NAME,
    unsubscribeUrl
  });

  await sendEmail({
    to: lead.email,
    from: secrets.GMAIL_FROM,
    subject: emailTemplate.subject,
    textBody: emailTemplate.textBody,
    htmlBody: emailTemplate.htmlBody
  });

  return jsonResponse(200, { ok: true, leadId });
};
