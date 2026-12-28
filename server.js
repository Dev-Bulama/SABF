require('dotenv').config();
const setup = require('./db/setup');

setup()
  .then(() => {
    const port = process.env.PORT || 3000;
    require('./src/payments').startReconciling();
    require('./src/app').listen(port, () => console.log(`SAB Foundation website on port ${port}`));
  })
  .catch((e) => { console.error('Could not start:', e.message); process.exit(1); });
