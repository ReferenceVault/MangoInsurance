const { getConfig } = require("../lib/config");
const { getSecrets } = require("../lib/secrets");
const { getPendingDueLeads, updateLead } = require("../lib/dynamo");
const { findRowByLeadId, updateSheetRow } = require("../lib/google");
const { sendEmail } = require("../lib/gmail");
const { buildFollowupEmail } = require("../lib/templates");
const { addDays, nowIso, safeString, sha256Hex } = require("../lib/utils");

exports.handler = async () => {
  const config = getConfig();
  const secrets = await getSecrets();
  const now = nowIso();
  const leads = await getPendingDueLeads(now);

  for (const lead of leads) {
    if (lead.status !== "Pending") continue;

    const followupIndex = lead.followUpCount || 0;
    if (followupIndex >= config.followupDays.length) {
      await updateLead(
        lead.leadId,
        { ":status": "Cold", ":updatedAt": nowIso() },
        {
          UpdateExpression: "SET #status = :status, updatedAt = :updatedAt",
          ExpressionAttributeNames: { "#status": "status" }
        }
      );
      continue;
    }

    const firstName = safeString(lead.fullName).split(" ")[0] || "there";
    const unsubscribeUrl = `${config.baseUrl}/unsubscribe?leadId=${encodeURIComponent(lead.leadId)}&sig=${encodeURIComponent(
      sha256Hex(`${lead.leadId}:${secrets.UNSUBSCRIBE_SECRET}`)
    )}`;

    const emailTemplate = buildFollowupEmail({
      firstName,
      calendlyLink: secrets.CALENDLY_LINK,
      businessName: secrets.BUSINESS_NAME,
      unsubscribeUrl,
      followupIndex
    });

    await sendEmail({
      to: lead.email,
      from: secrets.GMAIL_FROM,
      subject: emailTemplate.subject,
      textBody: emailTemplate.textBody,
      htmlBody: emailTemplate.htmlBody
    });

    const isFinal = followupIndex + 1 >= config.followupDays.length;
    const nextFollowupAt = isFinal
      ? addDays(new Date(lead.submissionTs), 9999).toISOString()
      : addDays(new Date(lead.submissionTs), config.followupDays[followupIndex + 1]).toISOString();
    const updates = {
      ":count": followupIndex + 1,
      ":lastFollowup": nowIso(),
      ":nextFollowupAt": nextFollowupAt,
      ":updatedAt": nowIso()
    };
    if (isFinal) updates[":finalStatus"] = "Cold";

    await updateLead(lead.leadId, updates, {
      UpdateExpression:
        "SET followUpCount = :count, lastFollowupTs = :lastFollowup, nextFollowupAt = :nextFollowupAt, updatedAt = :updatedAt" +
        (isFinal ? ", #status = :finalStatus" : ""),
      ExpressionAttributeNames: isFinal ? { "#status": "status" } : undefined
    });

    const rowMatch = await findRowByLeadId(config.googleSheetId, config.googleSheetName, lead.leadId);
    if (rowMatch) {
      const updatedRow = [...rowMatch.row];
      updatedRow[6] = followupIndex + 1;
      updatedRow[7] = nowIso();
      if (isFinal) updatedRow[5] = "Cold";
      await updateSheetRow(config.googleSheetId, config.googleSheetName, rowMatch.rowIndex, updatedRow);
    }
  }

  return { ok: true, processed: leads.length };
};
