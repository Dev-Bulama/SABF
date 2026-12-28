# SAB Foundation website

Node.js, Express, EJS and MySQL. Public pages, stored contact, volunteer, donation and newsletter forms, and an admin at `/admin` for editing everything.

## Before launch

The starting content in `db/content.js` comes from published news reports, and the foundation should check it. Outside production, remaining gaps show as yellow "To add" boxes. In production they are hidden.

- Photos in `public/img/photos/` are small crops from Instagram. Replace them with the originals in `/admin`.
- Contact details, donation account, and a photo of the founder: `/admin`
- Colours, sampled from the logo: `public/css/brand.css`

## Chatbot

Admin > Chatbot. Paste the embed code from a provider such as Tawk.to or Crisp. It appears on every public page and never in the admin. Clear the box to remove it. The code runs with full access to the site, so only paste code from a provider you trust.

## Run it locally

Copy `.env.example` to `.env`, set `NODE_ENV=development`, fill in the database details and an admin email and password, then:

    npm install
    npm start

Tables and the first admin are created on start. `npm test` runs the unit tests. `npm run admin:create` resets an admin password from `.env`.

## Deploy on Hostinger hPanel

This needs a plan that supports Node.js web apps.

1. Databases > MySQL Databases: create a database and user.
2. Add a Node.js web app from this GitHub repository. Start file `server.js`, Node 20 or later.
3. Add the variables from `.env.example` as environment variables. Set `UPLOAD_DIR` to a folder outside the app.
4. Deploy, log in at `/admin`, change your password there, then remove `ADMIN_PASSWORD` from the variables.

`screenshots/` holds a picture of every page.
