const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.resolve(process.env.UPLOAD_DIR || path.join(root, 'public', 'uploads'));
// Payment receipts are private: this folder is never served to the public.
const privateDir = process.env.UPLOAD_DIR ? `${dir}-private` : path.join(root, 'private-uploads');
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(privateDir, { recursive: true });

// The type is decided from the file's own bytes, never its name or claimed type.
function fileType(b) {
  if (b.length < 12) return null;
  const text = (from, to) => b.toString('latin1', from, to);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  if (text(4, 8) === 'ftyp') return 'mp4';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
  if (text(0, 5) === '%PDF-') return 'pdf';
  return null;
}
async function fileTypeOf(file) {
  const h = await fs.promises.open(file, 'r');
  try {
    const b = Buffer.alloc(16);
    const { bytesRead } = await h.read(b, 0, 16, 0);
    return fileType(b.subarray(0, bytesRead));
  } finally { await h.close(); }
}

module.exports = { dir, privateDir, fileType, fileTypeOf };
