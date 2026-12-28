# SAB Foundation website

Node.js, Express, EJS and MySQL. Public pages, stored contact, volunteer, donation and newsletter forms, and an admin at `/admin` for editing everything.

## Still needed

The old site is offline, so its own text, logo and photos are not in here yet. The starting content in `db/content.js` comes from published news reports and should be checked by the foundation. Outside production, each gap shows as a yellow "To add" box. In production the boxes are hidden.

- Logo: put it in `public/img/` and set its path in Admin > Site details
- Colours: `public/css/brand.css` (the current ones are provisional)
- Mission statement, photos, contact details, social links and donation account: `/admin`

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
4. Deploy, log in at `/admin`, then remove `ADMIN_PASSWORD` from the variables.

`screenshots/` holds a picture of every page.
