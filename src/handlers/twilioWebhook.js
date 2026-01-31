const { getConfig } = require("../lib/config");
const { validateTwilioSignature } = require("../lib/twilio");
const { updateLead } = require("../lib/dynamo");
const { findRowByEmailOrPhone, updateSheetRow } = require("../lib/google");
const { jsonResponse, getRawBody, nowIso } = require("../lib/utils");

function parseForm(body) {
  const params = new URLSearchParams(body);
  const result = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

exports.handler = async (event) => {
  const config = getConfig();
  const rawBody = getRawBody(event);
  const params = parseForm(rawBody);
  const signature = event.headers?.["x-twilio-signature"] || event.headers?.["X-Twilio-Signature"];

  const host = event.headers?.host || event.headers?.Host;
  const proto = event.headers?.["x-forwarded-proto"] || "https";
  const url = `${proto}://${host}${event.rawPath || event.path || "/webhooks/twilio"}`;

  const isValid = await validateTwilioSignature(url, params, signature);
  if (!isValid) {
    return jsonResponse(401, { ok: false, error: "Invalid signature" });
  }

  const bodyText = (params.Body || "").trim().toLowerCase();
  if (bodyText !== "stop") {
    return jsonResponse(200, { ok: true, ignored: true });
  }

  const phone = params.From || "";
  const rowMatch = await findRowByEmailOrPhone(config.googleSheetId, config.googleSheetName, "", phone);
  if (!rowMatch) {
    return jsonResponse(200, { ok: true, notFound: true });
  }

  const row = rowMatch.row;
  const leadId = row[0];
  await updateLead(
    leadId,
    { ":status": "Opted Out", ":updatedAt": nowIso() },
    {
      UpdateExpression: "SET #status = :status, updatedAt = :updatedAt",
      ExpressionAttributeNames: { "#status": "status" }
    }
  );

  const updatedRow = [...row];
  updatedRow[5] = "Opted Out";
  await updateSheetRow(config.googleSheetId, config.googleSheetName, rowMatch.rowIndex, updatedRow);

  return {
    statusCode: 200,
    headers: { "Content-Type": "text/xml" },
    body: "<Response></Response>"
  };
};
