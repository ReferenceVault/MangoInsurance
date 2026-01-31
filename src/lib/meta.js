const crypto = require("crypto");
const axios = require("axios");
const { getSecrets } = require("./secrets");

function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const signature = signatureHeader.replace("sha256=", "");
  const hash = crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(hash));
}

async function fetchLead(leadgenId) {
  const secrets = await getSecrets();
  const url = `https://graph.facebook.com/v19.0/${leadgenId}`;
  const response = await axios.get(url, {
    params: { access_token: secrets.META_ACCESS_TOKEN }
  });
  return response.data;
}

module.exports = {
  verifyMetaSignature,
  fetchLead
};
