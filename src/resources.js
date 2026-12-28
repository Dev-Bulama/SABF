// Everything the admin can edit. Column names used in SQL come only from here.
const title = { name: 'title', label: 'Title', required: true, max: 190 };
const summary = { name: 'summary', label: 'Short summary', type: 'textarea', max: 500 };
const body = { name: 'body', label: 'Full text', type: 'longtext', hint: 'Leave a blank line between paragraphs. Start a line with "## " for a heading or "- " for a bullet.' };
const image = { name: 'image', label: 'Photo', type: 'image' };
const order = { name: 'sort_order', label: 'Position', type: 'number', hint: 'Lower numbers appear first.' };
const published = { name: 'published', label: 'Show on the website', type: 'checkbox' };

module.exports = {
  programs: { label: 'Programmes', one: 'programme', order: 'sort_order, id', slug: true, fields: [title, summary, body, image, order, published] },
  projects: {
    label: 'Projects', one: 'project', order: 'sort_order, project_date DESC, id', slug: true,
    fields: [title, summary, body, { name: 'location', label: 'Location', max: 190 }, { name: 'project_date', label: 'Date', type: 'date' }, image, order, published],
  },
  posts: {
    label: 'News', one: 'news story', order: 'published_on DESC, id DESC', slug: true,
    fields: [title, summary, body, { name: 'published_on', label: 'Date', type: 'date' }, { name: 'source_url', label: 'Link to original story', type: 'url', max: 500 }, image, published],
  },
  team: {
    label: 'Team', one: 'team member', order: 'sort_order, id',
    fields: [{ name: 'name', label: 'Name', required: true, max: 190 }, { name: 'role', label: 'Role', max: 190 }, { name: 'bio', label: 'Bio', type: 'textarea' }, image, order, published],
  },
  gallery: {
    label: 'Gallery', one: 'photo or video', order: 'sort_order, id',
    fields: [
      { name: 'caption', label: 'Caption', max: 255 },
      { name: 'album', label: 'Album', max: 120, hint: 'Items with the same album name are shown together, for example Education.' },
      { ...image, hint: 'For a video, this is the picture shown before it plays.' },
      { name: 'video_url', label: 'Video link', type: 'video-link', max: 500, hint: 'Paste a YouTube, Instagram, Facebook or Vimeo link.' },
      { name: 'video', label: 'Or upload a video', type: 'video', hint: 'MP4 or WebM, up to 60 MB. A link loads faster for visitors.' },
      { name: 'credit', label: 'Photo credit', max: 190 }, { name: 'credit_url', label: 'Credit link', type: 'url', max: 500 }, order, published,
    ],
  },
  slides: {
    label: 'Home slides', one: 'slide', order: 'sort_order, id',
    fields: [
      { ...title, label: 'Headline' }, { name: 'text', label: 'Text', type: 'textarea', max: 400 }, { ...image, hint: 'Use a sharp photo at least 1200 pixels wide.' },
      { name: 'button_label', label: 'Button text', max: 60 }, { name: 'button_link', label: 'Button link', type: 'link', max: 255, hint: 'For example /donate' }, order, published,
    ],
  },
};
