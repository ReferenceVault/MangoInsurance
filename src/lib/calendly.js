const crypto = require("crypto");
const { getSecrets } = require("./secrets");

async function verifyCalendlySignature(rawBody, signatureHeader) {
  const secrets = await getSecrets();
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secrets.CALENDLY_SIGNING_KEY)
    .update(rawBody)
    .digest("base64");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
}

module.exports = {
  verifyCalendlySignature
};
