// Turns a link pasted by the admin into a player address, for known sites only.
module.exports = function embedUrl(link) {
  let u;
  try { u = new URL(link); } catch { return ''; }
  const host = u.hostname.replace(/^(www|m|web)\./, '');
  const id = (s) => (/^[\w-]{6,40}$/.test(s || '') ? s : '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' && id(parts[0])) return `https://www.youtube-nocookie.com/embed/${parts[0]}`;
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = id(u.searchParams.get('v')) || (['shorts', 'embed', 'live'].includes(parts[0]) && id(parts[1]));
    return v ? `https://www.youtube-nocookie.com/embed/${v}` : '';
  }
  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] || '')) return `https://player.vimeo.com/video/${parts[0]}`;
  if (host === 'instagram.com') {
    const i = parts.findIndex((p) => ['p', 'reel', 'reels', 'tv'].includes(p));
    return i >= 0 && id(parts[i + 1]) ? `https://www.instagram.com/${parts[i] === 'p' ? 'p' : 'reel'}/${parts[i + 1]}/embed` : '';
  }
  if (host === 'facebook.com' || host === 'fb.watch') return `https://www.facebook.com/plugins/video.php?show_text=false&href=${encodeURIComponent(u.href)}`;
  return '';
};
