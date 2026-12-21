import { logger } from "./logger";

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  ok: boolean;
  reason?: "email_not_configured" | "provider_error" | "network_error";
  id?: string;
}

const RTL_LANGS = new Set(["ar"]);

export function getEmailDir(locale?: string | null): "rtl" | "ltr" {
  return locale && RTL_LANGS.has(locale.toLowerCase()) ? "rtl" : "ltr";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Real Resend email sender. Never logs fake "sent" success when unconfigured.
 */
export async function sendEmail(opts: SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    logger.warn({ to: opts.to, subject: opts.subject }, "Email skipped: RESEND_API_KEY or EMAIL_FROM not configured");
    return { ok: false, reason: "email_not_configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
        reply_to: opts.replyTo,
        headers: opts.headers,
      }),
    });

    if (!res.ok) {
      logger.error({ status: res.status, to: opts.to }, "Resend API error");
      return { ok: false, reason: "provider_error" };
    }

    const data = (await res.json()) as { id?: string };
    return { ok: true, id: data.id };
  } catch (err) {
    logger.error({ err, to: opts.to }, "Failed to send email via Resend");
    return { ok: false, reason: "network_error" };
  }
}

type Copy = {
  appSubmittedSubject: (job: string) => string;
  appSubmittedHeading: string;
  appSubmittedBody: (name: string, job: string) => string;
  newApplicantSubject: (job: string) => string;
  newApplicantHeading: string;
  newApplicantBody: (candidate: string, job: string) => string;
  statusSubject: (job: string, status: string) => string;
  statusHeading: string;
  statusBody: (job: string, status: string) => string;
  ctaDashboard: string;
  unsubscribeNote: string;
};

const COPY: Record<string, Copy> = {
  en: {
    appSubmittedSubject: (job) => `Application sent: ${job}`,
    appSubmittedHeading: "Your application has been sent",
    appSubmittedBody: (name, job) => `Hi ${name}, your application for "${job}" has been submitted on lavoro8.com.`,
    newApplicantSubject: (job) => `New applicant for ${job}`,
    newApplicantHeading: "New application received",
    newApplicantBody: (candidate, job) => `${candidate} applied to "${job}". Open your employer dashboard to review the application and download the CV securely.`,
    statusSubject: (job, status) => `Application update (${status}): ${job}`,
    statusHeading: "Your application status changed",
    statusBody: (job, status) => `Your application for "${job}" is now marked as "${status}".`,
    ctaDashboard: "Open dashboard",
    unsubscribeNote: "Unsubscribe from job alerts",
  },
  it: {
    appSubmittedSubject: (job) => `Candidatura inviata: ${job}`,
    appSubmittedHeading: "La tua candidatura è stata inviata",
    appSubmittedBody: (name, job) => `Ciao ${name}, la tua candidatura per "${job}" è stata inviata su lavoro8.com.`,
    newApplicantSubject: (job) => `Nuova candidatura per ${job}`,
    newApplicantHeading: "Nuova candidatura ricevuta",
    newApplicantBody: (candidate, job) => `${candidate} si è candidato per "${job}". Accedi alla dashboard aziendale per visualizzare la candidatura e scaricare il CV in sicurezza.`,
    statusSubject: (job, status) => `Aggiornamento candidatura (${status}): ${job}`,
    statusHeading: "Lo stato della tua candidatura è cambiato",
    statusBody: (job, status) => `La tua candidatura per "${job}" è ora in stato "${status}".`,
    ctaDashboard: "Apri dashboard",
    unsubscribeNote: "Disiscriviti dagli avvisi lavoro",
  },
  ka: {
    appSubmittedSubject: (job) => `განაცხადი გაიგზავნა: ${job}`,
    appSubmittedHeading: "თქვენი განაცხადი გაიგზავნა",
    appSubmittedBody: (name, job) => `გამარჯობა ${name}, თქვენი განაცხადი პოზიციაზე "${job}" წარმატებით გაიგზავნა lavoro8.com-ზე.`,
    newApplicantSubject: (job) => `ახალი განაცხადი: ${job}`,
    newApplicantHeading: "მიღებულია ახალი განაცხადი",
    newApplicantBody: (candidate, job) => `${candidate}-მა გამოაგზავნა განაცხადი პოზიციაზე "${job}". გახსენით დამსაქმებლის პანელი CV-ს უსაფრთხოდ სანახავად.`,
    statusSubject: (job, status) => `განაცხადის სტატუსი (${status}): ${job}`,
    statusHeading: "თქვენი განაცხადის სტატუსი განახლდა",
    statusBody: (job, status) => `თქვენი განაცხადი პოზიციაზე "${job}" გადავიდა სტატუსზე "${status}".`,
    ctaDashboard: "პანელის გახსნა",
    unsubscribeNote: "გამოწერის გაუქმება",
  },
  ar: {
    appSubmittedSubject: (job) => `تم إرسال الطلب: ${job}`,
    appSubmittedHeading: "تم إرسال طلب التوظيف الخاص بك",
    appSubmittedBody: (name, job) => `مرحباً ${name}، تم إرسال طلبك لوظيفة "${job}" عبر lavoro8.com.`,
    newApplicantSubject: (job) => `متقدم جديد لوظيفة ${job}`,
    newApplicantHeading: "تم استلام طلب توظيف جديد",
    newApplicantBody: (candidate, job) => `تقدم ${candidate} لوظيفة "${job}". افتح لوحة صاحب العمل لمراجعة الطلب وتنزيل السيرة الذاتية بأمان.`,
    statusSubject: (job, status) => `تحديث حالة الطلب (${status}): ${job}`,
    statusHeading: "تم تحديث حالة طلبك",
    statusBody: (job, status) => `أصبحت حالة طلبك لوظيفة "${job}" الآن "${status}".`,
    ctaDashboard: "افتح لوحة التحكم",
    unsubscribeNote: "إلغاء الاشتراك في تنبيهات الوظائف",
  },
};

export function getEmailCopy(locale?: string | null): Copy {
  const key = (locale || "en").toLowerCase().slice(0, 2);
  return COPY[key] ?? COPY.en;
}

export function renderEmailLayout(opts: {
  locale?: string | null;
  heading: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl?: string;
}): string {
  const dir = getEmailDir(opts.locale);
  const lang = (opts.locale || "en").toLowerCase().slice(0, 2);
  const copy = getEmailCopy(opts.locale);
  const safeHeading = escapeHtml(opts.heading);
  const safeBody = escapeHtml(opts.bodyText);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${dir}">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#f4f6f9;font-family:Inter,Arial,sans-serif;direction:${dir};">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
    <tr>
      <td style="background:#1d4ed8;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:800;">
        lavoro8<span style="color:#fbbf24;">.com</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;color:#1f2937;">
        <h2 style="margin:0 0 12px;font-size:18px;">${safeHeading}</h2>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4b5563;">${safeBody}</p>
        ${opts.ctaUrl && opts.ctaLabel ? `<a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:8px;font-size:14px;font-weight:600;">${escapeHtml(opts.ctaLabel)}</a>` : ""}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
        lavoro8.com${opts.unsubscribeUrl ? ` · <a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#1d4ed8;">${escapeHtml(copy.unsubscribeNote)}</a>` : ""}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function applicationEmailHtml(opts: {
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  candidateMessage?: string;
  jobTitle: string;
  jobCompany: string;
  jobCity: string;
  applicationId: number;
  locale?: string;
}): string {
  const appUrl = (process.env.APP_URL || "https://lavoro8.com").replace(/\/$/, "");
  const copy = getEmailCopy(opts.locale);
  return renderEmailLayout({
    locale: opts.locale,
    heading: copy.newApplicantHeading,
    bodyText: `${copy.newApplicantBody(opts.candidateName, opts.jobTitle)} (${opts.jobCompany} — ${opts.jobCity})`,
    ctaLabel: copy.ctaDashboard,
    ctaUrl: `${appUrl}/employer`,
  });
}
