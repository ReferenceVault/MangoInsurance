const { getConfig } = require("../lib/config");
const { getSecrets } = require("../lib/secrets");
const { verifyCalendlySignature } = require("../lib/calendly");
const { updateLead } = require("../lib/dynamo");
const { findRowByEmailOrPhone, updateSheetRow, createCalendarEvent } = require("../lib/google");
const { jsonResponse, parseJsonBody, toE164, nowIso, addMinutes } = require("../lib/utils");

exports.handler = async (event) => {
  const config = getConfig();
  const secrets = await getSecrets();
  const rawBody = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body || "";
  const signature = event.headers?.["calendly-webhook-signature"] || event.headers?.["Calendly-Webhook-Signature"];

  const isValid = await verifyCalendlySignature(rawBody, signature);
  if (!isValid) {
    return jsonResponse(401, { ok: false, error: "Invalid signature" });
  }

  const body = parseJsonBody(event);
  const eventType = body?.event;
  if (eventType !== "invitee.created") {
    return jsonResponse(200, { ok: true, ignored: true });
  }

  const payload = body.payload || {};
  const invitee = payload.invitee || {};
  const questions = invitee.questions_and_answers || [];
  const email = invitee.email || "";
  const phoneAnswer = questions.find((item) => item.question?.toLowerCase().includes("phone"));
  const phone = toE164(phoneAnswer?.answer || "");
  const calendlyEventId = payload.event?.uuid || payload.event?.id || "";
  const appointmentTime = payload.event?.start_time || nowIso();

  const rowMatch = await findRowByEmailOrPhone(config.googleSheetId, config.googleSheetName, email, phone);
  if (!rowMatch) {
    return jsonResponse(200, { ok: true, notFound: true });
  }

  const row = rowMatch.row;
  const status = row[5] || "Pending";
  if (status !== "Pending") {
    return jsonResponse(200, { ok: true, ignored: true });
  }

  const leadId = row[0];
  await updateLead(
    leadId,
    {
      ":status": "Booked",
      ":appointmentTime": appointmentTime,
      ":calendlyEventId": calendlyEventId,
      ":updatedAt": nowIso()
    },
    {
      UpdateExpression: "SET #status = :status, appointmentTime = :appointmentTime, calendlyEventId = :calendlyEventId, updatedAt = :updatedAt",
      ExpressionAttributeNames: { "#status": "status" }
    }
  );

  const updatedRow = [...row];
  updatedRow[5] = "Booked";
  updatedRow[8] = appointmentTime;
  updatedRow[9] = calendlyEventId;
  await updateSheetRow(config.googleSheetId, config.googleSheetName, rowMatch.rowIndex, updatedRow);

  if (config.googleCalendarId) {
    await createCalendarEvent(config.googleCalendarId, {
      summary: `Home Insurance Quote - ${row[1]}`,
      description: `Lead email: ${email}`,
      start: { dateTime: appointmentTime },
      end: { dateTime: addMinutes(new Date(appointmentTime), 30).toISOString() }
    });
  }

  return jsonResponse(200, { ok: true });
};
