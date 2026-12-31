import { isMailConfigured, mailTransporter } from '../config/mailer.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(opts: SendEmailOptions): Promise<{ sent: boolean; reason?: string }> {
  if (!isMailConfigured || !mailTransporter) {
    logger.info('SMTP not configured — email skipped gracefully', { to: opts.to, subject: opts.subject });
    return { sent: false, reason: 'smtp_not_configured' };
  }

  try {
    await mailTransporter.sendMail({
      from: env.smtp.from,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
    return { sent: true };
  } catch (err) {
    logger.error('Failed to send email', { to: opts.to, error: (err as Error).message });
    return { sent: false, reason: 'send_failed' };
  }
}

export async function notifyEnquiryCreated(payload: {
  referenceNumber: string;
  customerName: string;
  email: string;
  phone: string;
  enquiryType: string;
  productName?: string;
  message: string;
}): Promise<void> {
  const adminTo = env.smtp.adminTo;
  if (adminTo) {
    await sendEmail({
      to: adminTo,
      subject: `[${payload.referenceNumber}] New ${payload.enquiryType} enquiry from ${payload.customerName}`,
      html: `
        <h2>New Enquiry Received</h2>
        <p><strong>Reference:</strong> ${payload.referenceNumber}</p>
        <p><strong>Type:</strong> ${payload.enquiryType}</p>
        <p><strong>Customer:</strong> ${payload.customerName} (${payload.email} / ${payload.phone})</p>
        ${payload.productName ? `<p><strong>Product:</strong> ${payload.productName}</p>` : ''}
        <p><strong>Message:</strong></p>
        <p>${payload.message.replace(/\n/g, '<br/>')}</p>
      `,
    });
  }

  await sendEmail({
    to: payload.email,
    subject: `Enquiry Received — Ref ${payload.referenceNumber}`,
    html: `
      <h2>Thank you for your enquiry, ${payload.customerName}</h2>
      <p>We have received your request under reference <strong>${payload.referenceNumber}</strong>.</p>
      <p>Our team will review your requirement and respond promptly.</p>
    `,
  });
}

export async function notifyOrderOrQuoteCreated(payload: {
  kind: 'Order' | 'Quotation';
  referenceNumber: string;
  customerName: string;
  email: string;
  itemCount: number;
}): Promise<void> {
  if (env.smtp.adminTo) {
    await sendEmail({
      to: env.smtp.adminTo,
      subject: `[${payload.referenceNumber}] New ${payload.kind} Request (${payload.itemCount} items)`,
      html: `
        <h2>New ${payload.kind} Request</h2>
        <p><strong>Reference:</strong> ${payload.referenceNumber}</p>
        <p><strong>Customer:</strong> ${payload.customerName} (${payload.email})</p>
        <p><strong>Items:</strong> ${payload.itemCount}</p>
      `,
    });
  }

  await sendEmail({
    to: payload.email,
    subject: `${payload.kind} Request Confirmed — Ref ${payload.referenceNumber}`,
    html: `
      <h2>Your ${payload.kind.toLowerCase()} request has been recorded</h2>
      <p>Reference number: <strong>${payload.referenceNumber}</strong></p>
      <p>You can track status anytime on our website using this reference number and your email or phone.</p>
    `,
  });
}
