import nodemailer from 'nodemailer';
import { config } from '../../config';

export const hayCorreo = Boolean(config.SMTP_HOST);
const transporte = hayCorreo
  ? nodemailer.createTransport({
      host: config.SMTP_HOST, port: config.SMTP_PORT, secure: config.SMTP_PORT === 465,
      ...(config.SMTP_USUARIO && { auth: { user: config.SMTP_USUARIO, pass: config.SMTP_CLAVE } }),
    })
  : null;

export async function enviarRecuperacion(correo: string, enlace: string) {
  await transporte?.sendMail({
    from: config.SMTP_REMITENTE ?? config.SMTP_USUARIO, to: correo, subject: 'Restablecer su contraseña',
    text: `Para crear una contraseña nueva abra este enlace (vence en 1 hora):\n\n${enlace}\n\nSi no lo solicitó, ignore este mensaje.`,
  });
}
