const twilio = require("twilio");
const { getSecrets } = require("./secrets");

async function getTwilioClient() {
  const secrets = await getSecrets();
  return twilio(secrets.TWILIO_ACCOUNT_SID, secrets.TWILIO_AUTH_TOKEN);
}

async function sendSms({ to, body }) {
  const secrets = await getSecrets();
  const client = await getTwilioClient();
  await client.messages.create({
    from: secrets.TWILIO_FROM_NUMBER,
    to,
    body
  });
}

async function validateTwilioSignature(url, params, signature) {
  const secrets = await getSecrets();
  return twilio.validateRequest(secrets.TWILIO_AUTH_TOKEN, signature, url, params);
}

module.exports = {
  sendSms,
  validateTwilioSignature
};
