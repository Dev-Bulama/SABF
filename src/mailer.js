const nodemailer = require('nodemailer');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_TO } = process.env;
const port = Number(SMTP_PORT || 465);
const transport = SMTP_HOST && MAIL_TO
  ? nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } })
  : null;

// The submission is already stored, so a mail failure is logged and not shown to the visitor.
module.exports = function notify({ kind, name, email, phone, subject, message }) {
  if (!transport) return;
  transport.sendMail({
    from: SMTP_USER, to: MAIL_TO, replyTo: email,
    subject: `Website ${kind}: ${subject || name}`.replace(/[\r\n]+/g, ' '),
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\n\n${message}`,
  }).catch((e) => console.error('Mail not sent:', e.message));
};
