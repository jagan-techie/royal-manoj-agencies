import nodemailer from 'nodemailer';
import { env } from './env.js';

export const isMailConfigured = Boolean(
  env.smtp.host && env.smtp.user && env.smtp.pass && env.smtp.from
);

export const mailTransporter = isMailConfigured
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    })
  : null;
