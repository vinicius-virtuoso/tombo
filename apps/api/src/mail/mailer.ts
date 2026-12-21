import { createTransport } from 'nodemailer';

export type Mail = { to: string; subject: string; text: string };

export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}

export class SmtpMailer extends Mailer {
  private readonly transport;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    super();
    this.transport = createTransport({ url, connectionTimeout: 10_000, socketTimeout: 10_000 });
  }

  async send({ to, subject, text }: Mail) {
    // só texto puro: nome e título vêm de usuários
    await this.transport.sendMail({ from: this.from, to, subject, text });
  }
}

/** Demonstração: nada sai; a mensagem fica só na outbox. */
export class NoopMailer extends Mailer {
  async send() {}
}
