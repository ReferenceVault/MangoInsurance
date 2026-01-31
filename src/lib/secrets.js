const { SecretsManagerClient, GetSecretValueCommand } = require("@aws-sdk/client-secrets-manager");
const { getConfig } = require("./config");

let cachedSecrets;

async function getSecrets() {
  if (cachedSecrets) return cachedSecrets;
  const config = getConfig();
  const client = new SecretsManagerClient({ region: config.awsRegion });
  const command = new GetSecretValueCommand({ SecretId: config.secretsArn });
  const result = await client.send(command);
  const secretString = result.SecretString || "{}";
  cachedSecrets = JSON.parse(secretString);
  return cachedSecrets;
}

module.exports = {
  getSecrets
};
