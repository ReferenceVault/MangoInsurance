# Mohit Lead Gen Automation (No Zapier)

This project implements a Zapier-free lead follow-up automation using AWS Lambda, API Gateway, DynamoDB, Google Sheets, Gmail API, and Google Calendar.

## What It Does
- Ingests Meta Lead Ads submissions
- Sends initial email with Calendly link
- Logs to Google Sheets
- Sends scheduled follow-ups until a booking is made
- Stops follow-ups immediately on booking or opt-out (email unsubscribe)
- Writes bookings to a shared Google Calendar

## Architecture
- **API Gateway**: public webhooks for Meta, Calendly
- **Lambda**: handlers in `src/handlers`
- **DynamoDB**: system of record
- **EventBridge**: hourly follow-up scheduler

## AWS Deployment (SAM)
1. Install AWS SAM CLI.
2. Create a Secrets Manager secret with the JSON keys listed in `.env.example`.
3. Deploy:
   - `sam build`
   - `sam deploy --guided`
4. Note the API URL output and set `BASE_URL` to that value.

## Google Setup
1. Create a Google Cloud project.
2. Enable APIs: Gmail, Google Sheets, Google Calendar.
3. Create a service account and enable domain-wide delegation.
4. Set the OAuth scopes:
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/spreadsheets`
   - `https://www.googleapis.com/auth/calendar`
5. Add the service account JSON to Secrets Manager as `GOOGLE_SERVICE_ACCOUNT_JSON`.
6. Set `GOOGLE_IMPERSONATE_USER` to the Workspace user that will send emails.

## Meta Lead Ads Setup
1. Create a Meta app and get `META_APP_SECRET`.
2. Generate a long-lived `META_ACCESS_TOKEN`.
3. Subscribe the app to Lead Ads and configure the webhook URL:
   - `POST https://<api-url>/webhooks/meta`

## Manual Form Submission (Meta Test)
You can submit leads manually to simulate Meta Lead Ads:
- `POST https://<api-url>/webhooks/form`
- Required fields: `fullName`, `email`
- Optional: `phone`

Open `form.html`, replace `YOUR_API_URL`, and submit the form to start the workflow.

## Calendly Setup
1. Create a Calendly webhook.
2. Point it to:
   - `POST https://<api-url>/webhooks/calendly`
3. Add the signing key to Secrets Manager as `CALENDLY_SIGNING_KEY`.

## SMS (Deferred)
SMS delivery is currently disabled. The code supports Twilio if you want to enable it later.

## Google Sheet
Create a spreadsheet named **Home Insurance - Meta Leads Tracker** with columns:
1. Lead ID
2. Full Name
3. Email
4. Phone
5. Submission Timestamp
6. Status
7. Follow-up Count
8. Last Follow-up
9. Appointment Time
10. Calendly Event ID
11. Notes

Apply conditional formatting:
- Pending = yellow
- Booked = green
- Opted Out = red

## Local Testing
You can invoke handlers locally with SAM or by unit tests. Ensure `.env` values and Secrets Manager are configured in AWS.

## Notes
- DynamoDB is the source of truth; Sheets is for visibility.
- Follow-up cadence is day 1, 3, 7, 14.

## Secrets Manager Keys
Store these as JSON keys in your Secrets Manager secret:
- META_ACCESS_TOKEN
- META_APP_SECRET
- CALENDLY_SIGNING_KEY
- CALENDLY_LINK
- GOOGLE_SERVICE_ACCOUNT_JSON
- GOOGLE_IMPERSONATE_USER
- GMAIL_FROM
- BUSINESS_NAME
- UNSUBSCRIBE_SECRET
