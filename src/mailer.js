const nodemailer = require('nodemailer');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_TO } = process.env;
const port = Number(SMTP_PORT || 465);
const transport = SMTP_HOST && SMTP_USER
  ? nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } })
  : null;
const oneLine = (s) => s.replace(/[\r\n]+/g, ' ');

// Everything is already stored in the database, so a mail failure is only logged.
function send(message) {
  if (!transport || !message.to) return;
  transport.sendMail({ from: SMTP_USER, ...message, subject: oneLine(message.subject) }).catch((e) => console.error('Mail not sent:', e.message));
}

function notify({ kind, name, email, phone, subject, message }) {
  send({ to: MAIL_TO, replyTo: email, subject: `Website ${kind}: ${subject || name}`, text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\n\n${message}` });
}

function sendThanks(d) {
  const amount = `${d.currency} ${(Number(d.amount) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
  send({ to: d.email, replyTo: MAIL_TO || undefined, subject: 'Thank you for your donation to SAB Foundation', text: `Dear ${d.name},\n\nWe have received your donation of ${amount}. Your reference is ${d.reference}.\n\nThank you for touching lives with us.\n\nSAB Foundation` });
  send({ to: MAIL_TO, subject: `Donation received: ${amount}`, text: `${d.name} (${d.email}) gave ${amount}.\nMethod: ${d.method}\nReference: ${d.reference}` });
}

module.exports = { notify, sendThanks };
