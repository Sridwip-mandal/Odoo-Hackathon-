// src/services/emailService.ts
import nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;

const getTransporter = async (): Promise<nodemailer.Transporter> => {
  if (transporter) return transporter;

  const host = process.env.EMAIL_HOST || 'smtp.ethereal.email';
  const port = parseInt(process.env.EMAIL_PORT || '587');
  let user = process.env.EMAIL_USER;
  let pass = process.env.EMAIL_PASS;

  // If no SMTP credentials are provided, generate a test account with Ethereal Email
  if (!user || !pass) {
    try {
      console.log('[EmailService] SMTP credentials not provided. Generating Ethereal test account...');
      const testAccount = await nodemailer.createTestAccount();
      user = testAccount.user;
      pass = testAccount.pass;
      console.log(`[EmailService] Ethereal test account generated: ${user}`);
    } catch (err) {
      console.error('[EmailService] Failed to generate test SMTP account:', err);
      // Fallback dummy transporter that just logs to console
      transporter = nodemailer.createTransport({
        streamConfig: true
      } as any);
      return transporter;
    }
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });

  return transporter;
};

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export const sendMail = async (options: SendMailOptions): Promise<boolean> => {
  try {
    const smtpTransporter = await getTransporter();
    const info = await smtpTransporter.sendMail({
      from: process.env.EMAIL_FROM || '"HRMS Alert" <noreply@hrms.com>',
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    console.log(`[EmailService] Email sent to ${options.to}. Message ID: ${info.messageId}`);
    
    // If using Ethereal, log a link to view the email in browser
    const testUrl = nodemailer.getTestMessageUrl(info);
    if (testUrl) {
      console.log(`[EmailService] View sent email at: ${testUrl}`);
    }

    return true;
  } catch (error) {
    console.error('[EmailService] Error sending email:', error);
    return false;
  }
};
