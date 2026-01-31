const FOLLOWUP_DAYS = [1, 3, 7, 14];

function getEnv(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing env var: ${name}`);
  }
  return value;
}

function getConfig() {
  return {
    awsRegion: process.env.AWS_REGION || "us-east-1",
    leadsTable: getEnv("LEADS_TABLE"),
    secretsArn: getEnv("SECRETS_ARN"),
    googleSheetId: getEnv("GOOGLE_SHEET_ID"),
    googleSheetName: getEnv("GOOGLE_SHEET_NAME", "Home Insurance – Meta Leads Tracker"),
    googleCalendarId: getEnv("GOOGLE_CALENDAR_ID"),
    calendlyEventType: getEnv("CALENDLY_EVENT_TYPE"),
    followupDays: FOLLOWUP_DAYS,
    baseUrl: getEnv("BASE_URL"),
    timezone: getEnv("TIMEZONE", "America/Edmonton")
  };
}

module.exports = {
  getConfig
};
