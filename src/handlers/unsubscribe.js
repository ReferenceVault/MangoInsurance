const { getConfig } = require("../lib/config");
const { getSecrets } = require("../lib/secrets");
const { updateLead } = require("../lib/dynamo");
const { findRowByLeadId, updateSheetRow } = require("../lib/google");
const { sha256Hex, nowIso } = require("../lib/utils");

exports.handler = async (event) => {
  const config = getConfig();
  const secrets = await getSecrets();
  const leadId = event.queryStringParameters?.leadId || "";
  const sig = event.queryStringParameters?.sig || "";

  if (!leadId || !sig) {
    return { statusCode: 400, body: "Missing parameters." };
  }

  const expected = sha256Hex(`${leadId}:${secrets.UNSUBSCRIBE_SECRET}`);
  if (expected !== sig) {
    return { statusCode: 401, body: "Invalid signature." };
  }

  await updateLead(
    leadId,
    { ":status": "Opted Out", ":updatedAt": nowIso() },
    {
      UpdateExpression: "SET #status = :status, updatedAt = :updatedAt",
      ExpressionAttributeNames: { "#status": "status" }
    }
  );

  const rowMatch = await findRowByLeadId(config.googleSheetId, config.googleSheetName, leadId);
  if (rowMatch) {
    const updatedRow = [...rowMatch.row];
    updatedRow[5] = "Opted Out";
    await updateSheetRow(config.googleSheetId, config.googleSheetName, rowMatch.rowIndex, updatedRow);
  }

  return { statusCode: 200, body: "You have been unsubscribed." };
};
