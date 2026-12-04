import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface EmailSendResult {
  provider: 'mock' | 'smtp';
  status: 'MOCKED' | 'SENT' | 'FAILED';
  errorMessage?: string;
}

export class EmailDispatcher {
  async send(to: string, subject: string, body: string): Promise<EmailSendResult> {
    if (env.EMAIL_PROVIDER !== 'smtp' || !env.SMTP_HOST) {
      return { provider: 'mock', status: 'MOCKED' };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      });

      await transporter.sendMail({
        from: env.SMTP_FROM,
        to,
        subject,
        text: body,
      });
      return { provider: 'smtp', status: 'SENT' };
    } catch (err) {
      return {
        provider: 'smtp',
        status: 'FAILED',
        errorMessage: err instanceof Error ? err.message : 'SMTP delivery error',
      };
    }
  }
}
