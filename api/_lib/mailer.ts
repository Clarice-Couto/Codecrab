import nodemailer from 'nodemailer';

function buildMessage(firstName: string, code: string) {
  const subject = `Seu código do Crab Quest: ${code} 🦀`;
  const text = [
    `Oi, ${firstName}!`,
    '',
    `Seu código pessoal no Crab Quest (DevFest Recife 2026) é: ${code}`,
    '',
    'Mostre esse código para um founder da CodeCrab em cada ambiente do evento para marcar suas etapas e concorrer ao ingresso do próximo GDG.',
    '',
    'Guarde este e-mail caso precise entrar em outro celular (/entrar).',
  ].join('\n');

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1e1e1e;">
      <h2 style="margin:0 0 12px;">Oi, ${escapeHtml(firstName)}! 🦀</h2>
      <p style="margin:0 0 16px;line-height:1.5;">
        Seu código pessoal no <strong>Crab Quest (DevFest Recife 2026)</strong> já está pronto:
      </p>
      <div style="background:#1e1e1e;color:#f0f0f0;border-radius:999px;padding:18px 28px;text-align:center;font-family:monospace;font-size:36px;font-weight:700;letter-spacing:0.35em;margin:16px 0;">
        ${escapeHtml(code)}
      </div>
      <p style="margin:16px 0 8px;line-height:1.5;">
        Mostre esse código para um founder da <strong>CodeCrab</strong> em cada ambiente do evento para marcar suas etapas.
      </p>
      <p style="margin:0;color:#666;font-size:13px;">
        Se trocar de aparelho, use seu e-mail + este código na opção "Já me cadastrei".
      </p>
    </div>
  `;
  return { subject, text, html };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

async function sendWithTimeout(fn: () => Promise<void>, ms = 3500): Promise<boolean> {
  try {
    await Promise.race([
      fn(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('email timeout')), ms)),
    ]);
    return true;
  } catch (err) {
    console.warn('Falha ao enviar e-mail com código:', (err as Error).message);
    return false;
  }
}

/**
 * Envia o código de 4 caracteres para o e-mail do participante (se houver provedor configurado).
 * Nunca falha o cadastro caso não haja provedor configurado ou o envio dê erro.
 */
export async function sendCodeEmail(to: string, firstName: string, code: string): Promise<boolean> {
  const fromEmail = process.env.MAIL_FROM || process.env.SMTP_USER || 'noreply@codecrab.community';
  const { subject, text, html } = buildMessage(firstName, code);

  if (process.env.BREVO_API_KEY) {
    return sendWithTimeout(async () => {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Crab Quest · CodeCrab', email: fromEmail },
          to: [{ email: to, name: firstName }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
      });
      if (!res.ok) throw new Error(`Brevo HTTP ${res.status}`);
    });
  }

  if (process.env.RESEND_API_KEY) {
    return sendWithTimeout(async () => {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `Crab Quest <${fromEmail}>`,
          to: [to],
          subject,
          text,
          html,
        }),
      });
      if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
    });
  }

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return sendWithTimeout(async () => {
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({
        from: `Crab Quest · CodeCrab <${fromEmail}>`,
        to,
        subject,
        text,
        html,
      });
    });
  }

  return false;
}
