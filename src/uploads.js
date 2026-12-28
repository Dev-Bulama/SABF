const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'public', 'uploads'));
fs.mkdirSync(dir, { recursive: true });
module.exports = dir;
