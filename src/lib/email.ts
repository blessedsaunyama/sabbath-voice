import "server-only";

type EmailPayload = {
  to: { email: string; name?: string } | Array<{ email: string; name?: string }>;
  subject: string;
  html: string;
  text?: string;
};

function env(name: string) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

function senderEmail() {
  return env("BREVO_SENDER_EMAIL") || env("MAIL_FROM_EMAIL");
}
function senderName() {
  return env("BREVO_SENDER_NAME") || env("MAIL_FROM_NAME") || "Sabbath Voice";
}
function replyToEmail() {
  return env("BREVO_REPLY_TO_EMAIL") || env("MAIL_REPLY_TO");
}

export function emailConfigured() {
  return Boolean(env("BREVO_API_KEY") && senderEmail());
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
}

function brandWrap(title: string, preheader: string, body: string) {
  const appUrl = env("BETTER_AUTH_URL") || env("APP_URL") || env("NEXT_PUBLIC_APP_URL") || "http://localhost:3000";
  const safeTitle = escapeHtml(title);
  const safePre = escapeHtml(preheader);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:#f4efe6;color:#1f2a1f;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePre}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;">
          <tr>
            <td style="padding:0 0 14px 4px;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:2.4px;text-transform:uppercase;color:#7a5a1a;font-weight:700;">Sabbath Voice</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6f695d;margin-top:4px;">The Word. The Message. The Voice.</div>
            </td>
          </tr>
          <tr>
            <td style="background:#183b2b;border-radius:20px 20px 0 0;padding:34px 32px 28px 32px;border:1px solid #183b2b;">
              <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(232,210,140,0.16);border:1px solid rgba(232,210,140,0.35);font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#ecd98f;font-weight:700;">Sabbath Voice</div>
              <h1 style="margin:16px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.2;color:#fbf7ef;font-weight:700;">${safeTitle}</h1>
              <p style="margin:12px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#dbe7dc;">A Zimbabwe-rooted Seventh-day Adventist sermon audio platform.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#fffdf9;padding:34px 32px;border-left:1px solid #e7dcc5;border-right:1px solid #e7dcc5;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.8;color:#2a332a;">
                ${body}
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#fbf6ec;padding:22px 32px;border:1px solid #e7dcc5;border-top:1px solid #efe6d2;border-radius:0 0 20px 20px;">
              <p style="margin:0 0 8px 0;font-family:Georgia,'Times New Roman',serif;font-size:15px;color:#5a4a1f;">“Faith comes by hearing, and hearing by the word of God.”</p>
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#6f695d;">
                Sabbath Voice · <a href="${appUrl}" style="color:#1f5a3a;text-decoration:underline;">${escapeHtml(appUrl)}</a><br/>
                Developed by Blessed Saunyama. · saunyamabt.dev
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 8px 0 8px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.7;color:#8a8478;text-align:center;">
                You received this message because of activity on your Sabbath Voice account.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTransactionalEmail(payload: EmailPayload): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const apiKey = env("BREVO_API_KEY");
  const fromEmail = senderEmail();
  const fromName = senderName();
  const replyTo = replyToEmail();
  if (!apiKey || !fromEmail) {
    console.warn("[email] Brevo not configured (missing BREVO_API_KEY or BREVO_SENDER_EMAIL/MAIL_FROM_EMAIL). Skipping:", payload.subject);
    return { ok: false, skipped: true, error: "Email not configured" };
  }
  const to = Array.isArray(payload.to) ? payload.to : [payload.to];
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: fromEmail, name: fromName },
        to,
        ...(replyTo ? { replyTo: { email: replyTo, name: fromName } } : {}),
        subject: payload.subject,
        htmlContent: payload.html,
        textContent: payload.text,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[email] Brevo send failed", res.status, text);
      return { ok: false, error: `Brevo error ${res.status}` };
    }
    return { ok: true };
  } catch (error) {
    console.error("[email] Brevo send error", error);
    return { ok: false, error: "Network error" };
  }
}

function p(text: string) {
  return `<p style="margin:0 0 16px 0;">${text}</p>`;
}
function muted(text: string) {
  return `<p style="margin:0 0 16px 0;color:#5f665d;font-size:14px;line-height:1.7;">${text}</p>`;
}
function btn(label: string, href: string) {
  const safeLabel = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 10px 0;"><tr><td align="center" style="border-radius:12px;background:#1f5a3a;">
    <a href="${href}" style="display:inline-block;padding:14px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#fffdf8;text-decoration:none;border-radius:12px;">${safeLabel}</a>
  </td></tr></table>
  <p style="margin:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#7a756a;line-height:1.6;">If the button does not work, copy this link:<br/><a href="${href}" style="color:#1f5a3a;word-break:break-all;">${escapeHtml(href)}</a></p>`;
}
function noteBox(label: string, value: string) {
  if (!value) return "";
  return `<div style="margin:18px 0;padding:16px 18px;background:#fbf6ea;border:1px solid #ecdcae;border-left:5px solid #c89b2b;border-radius:12px;">
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#7a5a1a;font-weight:700;margin-bottom:8px;">${escapeHtml(label)}</div>
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#3a3425;white-space:pre-wrap;">${escapeHtml(value)}</div>
  </div>`;
}
function detailRow(label: string, value: string) {
  return `<tr>
    <td style="padding:10px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#6f695d;width:140px;vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:10px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f2a1f;font-weight:600;vertical-align:top;">${escapeHtml(value)}</td>
  </tr>`;
}
function detailsCard(rows: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 8px 0;border-top:1px solid #ece3cf;border-bottom:1px solid #ece3cf;">${rows}</table>`;
}

const appUrl = () => env("BETTER_AUTH_URL") || env("APP_URL") || env("NEXT_PUBLIC_APP_URL") || "http://localhost:3000";

export function presenterGrantedEmail(name: string) {
  const url = `${appUrl()}/presenter`;
  return {
    subject: "Presenter access granted — Sabbath Voice",
    html: brandWrap(
      "Presenter access granted",
      "You can now manage and submit sermons on Sabbath Voice.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("You have been granted <strong>Presenter access</strong> on Sabbath Voice. This means you can now use your Presenter Dashboard to upload sermons, manage your series, and track your submissions."),
        detailsCard(detailRow("Access", "Presenter (active)") + detailRow("Publishing", "Admin review required before publication")),
        p("When you submit a sermon, an administrator will review it before it appears publicly. You’ll receive an email when there is an update."),
        btn("Open Presenter Dashboard", url),
        muted("If you did not expect this change, you can contact your ministry administrator."),
      ].join("")
    ),
  };
}

export function presenterRevokedEmail(name: string) {
  return {
    subject: "Presenter access updated — Sabbath Voice",
    html: brandWrap(
      "Presenter access updated",
      "Your presenter access on Sabbath Voice has been changed.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("Your <strong>Presenter access</strong> on Sabbath Voice has been removed by an administrator."),
        p("Your normal account is still active. You can continue listening, saving sermons, and taking part in the community."),
        muted("If you believe this was a mistake, please contact your ministry administrator."),
      ].join("")
    ),
  };
}

export function submissionReceivedEmail(name: string, sermonTitle: string) {
  const url = `${appUrl()}/presenter`;
  return {
    subject: `Sermon submitted for review: ${sermonTitle}`,
    html: brandWrap(
      "Sermon submitted for review",
      "Your sermon was received and is pending admin review.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("Thank you for sharing the Word. Your sermon has been submitted and is now <strong>pending review</strong>."),
        detailsCard(detailRow("Sermon", sermonTitle) + detailRow("Status", "Pending review")),
        p("An administrator will listen and review the details. You’ll be notified when it is published or if changes are requested."),
        btn("View my submissions", url),
      ].join("")
    ),
  };
}

export function sermonPublishedEmail(name: string, sermonTitle: string, sermonUrl: string) {
  return {
    subject: `Your sermon is now published: ${sermonTitle}`,
    html: brandWrap(
      "Your sermon is live",
      "Your sermon has been approved and published on Sabbath Voice.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("Good news — your sermon has been reviewed and <strong>published</strong> on Sabbath Voice. It is now available for listeners to hear and share."),
        detailsCard(detailRow("Sermon", sermonTitle) + detailRow("Status", "Published")),
        btn("Listen to the sermon", sermonUrl),
        muted("Thank you for your ministry and for faithfully sharing the message."),
      ].join("")
    ),
  };
}

export function sermonChangesRequestedEmail(name: string, sermonTitle: string, note: string) {
  const url = `${appUrl()}/presenter`;
  return {
    subject: `Changes requested: ${sermonTitle}`,
    html: brandWrap(
      "Changes requested",
      "An admin requested changes before your sermon can be published.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p(`Your sermon <strong>${escapeHtml(sermonTitle)}</strong> was reviewed, and an administrator has requested a few changes before it can be published.`),
        noteBox("Administrator note", note || "Please review your submission and make the needed updates."),
        p("You can update the sermon in your Presenter Dashboard and submit it again when ready."),
        btn("Review and update sermon", url),
      ].join("")
    ),
  };
}

export function sermonRejectedEmail(name: string, sermonTitle: string, reason: string) {
  const url = `${appUrl()}/presenter`;
  return {
    subject: `Submission update: ${sermonTitle}`,
    html: brandWrap(
      "Sermon submission update",
      "There is an update on your Sabbath Voice sermon submission.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p(`Thank you for your submission. After review, <strong>${escapeHtml(sermonTitle)}</strong> was not approved for publication at this time.`),
        noteBox("Reason", reason || "No reason was provided."),
        p("You are welcome to revise and submit a new sermon when ready."),
        btn("Open Presenter Dashboard", url),
        muted("We appreciate your willingness to share the Word."),
      ].join("")
    ),
  };
}

export function verifyEmailEmail(name: string, verifyUrl: string) {
  return {
    subject: "Verify your email — Sabbath Voice",
    html: brandWrap(
      "Verify your email",
      "Confirm your email address to secure your Sabbath Voice account.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("Welcome to Sabbath Voice. Please confirm your email address to finish setting up your account."),
        btn("Verify email address", verifyUrl),
        muted("If you did not create this account, you can safely ignore this email."),
      ].join("")
    ),
  };
}

export function resetPasswordEmail(name: string, resetUrl: string) {
  return {
    subject: "Reset your password — Sabbath Voice",
    html: brandWrap(
      "Reset your password",
      "Use this secure link to reset your Sabbath Voice password.",
      [
        p(`Dear ${escapeHtml(name || "friend")},`),
        p("We received a request to reset your Sabbath Voice password. Use the button below to choose a new password."),
        btn("Reset password", resetUrl),
        muted("If you did not request a password reset, you can ignore this email. Your password will not change."),
      ].join("")
    ),
  };
}
