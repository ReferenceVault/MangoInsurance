function buildInitialEmail({ firstName, calendlyLink, businessName, unsubscribeUrl }) {
  const subject = "Schedule Your Home Insurance Quote Call Today";
  const textBody = [
    `Hi ${firstName},`,
    "",
    "Thank you for requesting a home insurance quote! Our team is ready to review your needs and provide a personalized quotation.",
    `Choose a time that works for you: ${calendlyLink}`,
    "",
    "The call usually takes 15-30 minutes.",
    "",
    `Best regards,`,
    `${businessName}`,
    `Unsubscribe: ${unsubscribeUrl}`
  ].join("\n");
  const htmlBody = textBody.replace(/\n/g, "<br/>");
  return { subject, textBody, htmlBody };
}

function buildInitialSms({ firstName, calendlyLink }) {
  return `Hi ${firstName}, thanks for your home insurance quote request! Book a quick call here: ${calendlyLink} Txt STOP to opt out.`;
}

const followupSubjects = [
  "Quick Reminder - Lets Get Your Home Insurance Quote Sorted",
  "Still Interested in a Home Insurance Quote?",
  "We Can Still Help With Your Home Insurance Quote",
  "Final Reminder - Home Insurance Quote Call"
];

function buildFollowupEmail({ firstName, calendlyLink, businessName, unsubscribeUrl, followupIndex }) {
  const subject = followupSubjects[Math.min(followupIndex, followupSubjects.length - 1)];
  const textBody = [
    `Hi ${firstName},`,
    "",
    "Just checking in to see if you'd like to schedule a quick call for your home insurance quote.",
    `Pick a time here: ${calendlyLink}`,
    "",
    `Thanks,`,
    `${businessName}`,
    `Unsubscribe: ${unsubscribeUrl}`
  ].join("\n");
  const htmlBody = textBody.replace(/\n/g, "<br/>");
  return { subject, textBody, htmlBody };
}

function buildFollowupSms({ firstName, calendlyLink }) {
  return `Hi ${firstName}, reminder to book your home insurance quote call: ${calendlyLink} Txt STOP to opt out.`;
}

module.exports = {
  buildInitialEmail,
  buildInitialSms,
  buildFollowupEmail,
  buildFollowupSms
};
