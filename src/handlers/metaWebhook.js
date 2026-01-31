const { v4: uuidv4 } = require("uuid");
const { getConfig } = require("../lib/config");
const { getSecrets } = require("../lib/secrets");
const { verifyMetaSignature, fetchLead } = require("../lib/meta");
const { putLead, getLead } = require("../lib/dynamo");
const { appendSheetRow } = require("../lib/google");
const { sendEmail } = require("../lib/gmail");
const { buildInitialEmail } = require("../lib/templates");
const { jsonResponse, parseJsonBody, toE164, safeString, addDays, nowIso, sha256Hex } = require("../lib/utils");

function extractLeadFields(leadData) {
  const fieldData = leadData.field_data || [];
  const map = {};
  for (const field of fieldData) {
    map[field.name] = field.values ? field.values[0] : "";
  }
  return {
    fullName: map.full_name || `${map.first_name || ""} ${map.last_name || ""}`.trim(),
    email: map.email || "",
    phone: map.phone_number || map.phone || ""
  };
}

function buildUnsubscribeUrl(baseUrl, leadId, secret) {
  const signature = sha256Hex(`${leadId}:${secret}`);
  return `${baseUrl}/unsubscribe?leadId=${encodeURIComponent(leadId)}&sig=${signature}`;
}

exports.handler = async (event) => {
  const config = getConfig();
  const secrets = await getSecrets();
  const rawBody = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body || "";
  const signature = event.headers?.["x-hub-signature-256"] || event.headers?.["X-Hub-Signature-256"];

  const isValid = verifyMetaSignature(rawBody, signature, secrets.META_APP_SECRET);
  if (!isValid) {
    return jsonResponse(401, { ok: false, error: "Invalid signature" });
  }

  const body = parseJsonBody(event);
  const leadgenId = body?.entry?.[0]?.changes?.[0]?.value?.leadgen_id;
  if (!leadgenId) {
    return jsonResponse(400, { ok: false, error: "Missing leadgen_id" });
  }

  const existing = await getLead(leadgenId);
  if (existing) {
    return jsonResponse(200, { ok: true, deduped: true });
  }

  const leadData = await fetchLead(leadgenId);
  const extracted = extractLeadFields(leadData);
  const submissionTs = leadData.created_time || nowIso();
  const leadId = leadgenId || uuidv4();
  const phone = toE164(extracted.phone);
  const firstName = safeString(extracted.fullName).split(" ")[0] || "there";
  const nextFollowupAt = addDays(new Date(submissionTs), config.followupDays[0]).toISOString();
  const unsubscribeUrl = buildUnsubscribeUrl(config.baseUrl, leadId, secrets.UNSUBSCRIBE_SECRET);

  const lead = {
    leadId,
    fullName: extracted.fullName,
    email: extracted.email,
    phone,
    submissionTs,
    status: "Pending",
    followUpCount: 0,
    lastFollowupTs: null,
    nextFollowupAt,
    appointmentTime: null,
    calendlyEventId: null,
    notes: ""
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
