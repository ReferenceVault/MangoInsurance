const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  PutCommand,
  UpdateCommand,
  QueryCommand,
  GetCommand
} = require("@aws-sdk/lib-dynamodb");
const { getConfig } = require("./config");

const config = getConfig();
const client = new DynamoDBClient({ region: config.awsRegion });
const docClient = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });

async function putLead(lead) {
  const command = new PutCommand({
    TableName: config.leadsTable,
    Item: lead
  });
  await docClient.send(command);
}

async function updateLead(leadId, updates, expressions) {
  const command = new UpdateCommand({
    TableName: config.leadsTable,
    Key: { leadId },
    ...expressions,
    ExpressionAttributeValues: updates
  });
  await docClient.send(command);
}

async function getLead(leadId) {
  const command = new GetCommand({
    TableName: config.leadsTable,
    Key: { leadId }
  });
  const result = await docClient.send(command);
  return result.Item;
}

async function getPendingDueLeads(nowIso) {
  const command = new QueryCommand({
    TableName: config.leadsTable,
    IndexName: "status-nextFollowupAt-index",
    KeyConditionExpression: "#status = :status AND #nextFollowupAt <= :now",
    ExpressionAttributeNames: {
      "#status": "status",
      "#nextFollowupAt": "nextFollowupAt"
    },
    ExpressionAttributeValues: {
      ":status": "Pending",
      ":now": nowIso
    }
  });
  const result = await docClient.send(command);
  return result.Items || [];
}

module.exports = {
  putLead,
  updateLead,
  getLead,
  getPendingDueLeads
};
