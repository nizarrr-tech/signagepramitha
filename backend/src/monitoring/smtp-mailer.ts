import * as net from 'net';
import * as tls from 'tls';

export interface SmtpConfig {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from: string;
}

/** Minimal zero-dependency SMTP sender (AUTH LOGIN over TLS 465 or plain/STARTTLS). */
export async function sendSmtpEmail(
  cfg: SmtpConfig,
  to: string[],
  subject: string,
  body: string,
): Promise<void> {
  if (!cfg.host || !cfg.from || !to.length) return;

  const useImplicitTls = cfg.port === 465;
  await new Promise<void>((resolve, reject) => {
    const socket: net.Socket | tls.TLSSocket = useImplicitTls
      ? tls.connect({ host: cfg.host, port: cfg.port, timeout: 8000 })
      : net.connect({ host: cfg.host, port: cfg.port, timeout: 8000 });

    const commands: string[] = [
      `EHLO signage-platform.local`,
      ...(cfg.user && cfg.pass
        ? [
            `AUTH LOGIN`,
            Buffer.from(cfg.user).toString('base64'),
            Buffer.from(cfg.pass).toString('base64'),
          ]
        : []),
      `MAIL FROM:<${cfg.from}>`,
      ...to.map(rcpt => `RCPT TO:<${rcpt.trim()}>`),
      `DATA`,
      `From: ${cfg.from}\r\nTo: ${to.join(', ')}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n.`,
      `QUIT`,
    ];

    let step = 0;
    let buffer = '';

    socket.on('error', err => reject(err));
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('SMTP timeout'));
    });

    socket.on('data', chunk => {
      buffer += chunk.toString('utf8');
      if (!buffer.endsWith('\n')) return;
      const lines = buffer.trim().split('\n');
      const last = lines[lines.length - 1];
      buffer = '';

      if (/^[45]\d\d/.test(last)) {
        socket.destroy();
        reject(new Error(`SMTP error: ${last}`));
        return;
      }

      if (step < commands.length) {
        const cmd = commands[step++];
        socket.write(`${cmd}\r\n`);
      } else {
        socket.end();
        resolve();
      }
    });
  });
}
