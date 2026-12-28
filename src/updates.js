// One-time changes for databases that already exist. Each runs once and never
// overwrites anything edited in the admin.
const { save } = require('./payment-config');

const PHOTO = '/img/photos/';
const steps = {
  '2026-12-gallery-videos': async (db) => {
    const [columns] = await db.query("SELECT column_name AS name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'gallery'");
    for (const [name, size] of [['album', 120], ['video', 255], ['video_url', 500], ['credit', 190], ['credit_url', 500]]) {
      if (!columns.some((c) => c.name === name)) await db.query(`ALTER TABLE gallery ADD COLUMN ${name} VARCHAR(${size}) NOT NULL DEFAULT ''`);
    }
    const albums = { schoolyard: 'Education', pupil: 'Education', science: 'Education', community: 'Community', visit: 'Community', hills: 'Mambilla Plateau' };
    for (const [file, album] of Object.entries(albums)) await db.query("UPDATE gallery SET album = ? WHERE image = ? AND album = ''", [album, `${PHOTO}${file}.jpg`]);
  },
  '2026-12-slides': async (db) => {
    const slides = [
      ['Touching lives on the Mambilla Plateau', 'The SAB Foundation is a non-profit organization dedicated to making a meaningful impact on the lives of individuals and communities.', 'steam-camp', 'Donate', '/donate'],
      ['A fair chance at school', 'We help less-privileged children to learn, with school support and hands-on lessons.', 'steam-learning', 'Our work in education', '/programmes/education'],
      ['More than 1,200 children learned by doing', 'Our 2026 STEAM camp gave children four weeks of practical lessons, daily meals, school bags and learning kits.', 'steam-backpacks', 'See the programme', '/projects/steam-summer-programme-2026'],
      ['Growing across Taraba', 'The state government will fund the STEAM programme in every zone of the state, starting with Kashinbila in 2027.', 'governor-visit', 'Read the news', '/news/governor-approves-steam-programme-for-taraba'],
    ];
    for (const [i, [title, text, image, label, link]] of slides.entries()) {
      await db.query('INSERT INTO slides SET ?', { title, text, image: `${PHOTO}${image}.jpg`, button_label: label, button_link: link, sort_order: i + 1 });
    }
  },
  '2026-12-team-placeholders': async (db) => {
    const roles = ['Programmes Coordinator', 'Education Lead', 'Health and Outreach Lead', 'Finance and Administration', 'Volunteer Coordinator'];
    for (const [i, role] of roles.entries()) await db.query('INSERT INTO team SET ?', { name: 'To be announced', role, bio: '', sort_order: 10 + i });
  },
  '2026-12-more-gallery': async (db) => {
    await db.query('INSERT INTO gallery SET ?', { image: `${PHOTO}visitors.jpg`, caption: 'Visitors in locally made fabrics', album: 'Community', sort_order: 7 });
  },
  '2026-12-steam-photos': async (db) => {
    const credit = 'Voice of Nigeria';
    const link = 'https://von.gov.ng/taraba-moves-to-expand-steam-education-across-state/';
    const photos = [
      ['steam-camp', 'Children, tutors and community leaders at the 2026 STEAM camp'], ['steam-learning', 'Children working together outdoors'],
      ['steam-certificates', 'Children holding up their certificates'], ['steam-backpacks', 'Children with their school bags'],
      ['steam-launch', 'Partners and community leaders at the STEAM summer camp'], ['founder-speaking', 'Dr. Aishatu Abubakar Baju, Founder and President'],
      ['hauwa-ibrahim', 'Professor Hauwa Ibrahim, President of the Peace Institute'], ['steam-award', 'An award presentation at the close of the programme'],
      ['governor-visit', 'The foundation and its partners with the Governor of Taraba State'],
    ];
    for (const [i, [file, caption]] of photos.entries()) {
      await db.query('INSERT INTO gallery SET ?', { image: `${PHOTO}${file}.jpg`, caption, album: 'STEAM camp 2026', credit, credit_url: link, sort_order: i - 20 });
    }
    // Sharper photos, only where the starting photo is still in place.
    for (const [table, slug, from, to] of [['programs', 'education', 'pupil', 'steam-learning'], ['projects', 'steam-summer-programme-2026', 'schoolyard', 'steam-certificates'], ['projects', 'steam-summer-programme-2026', 'science', 'steam-certificates']]) {
      await db.query('UPDATE ?? SET image = ? WHERE slug = ? AND image = ?', [table, `${PHOTO}${to}.jpg`, slug, `${PHOTO}${from}.jpg`]);
    }
    await db.query("UPDATE posts SET image = ? WHERE slug = 'governor-approves-steam-programme-for-taraba' AND image = ''", [`${PHOTO}governor-visit.jpg`]);
  },
  '2026-12-reported-results': async (db) => {
    // Figures from Voice of Nigeria, 16 January, 7 September and 19 September 2026.
    const { programs, projects } = require('../db/content');
    const text = {
      programs: {
        'womens-empowerment': 'More than 5,000 women have been empowered over five years, the foundation’s president reported in 2026.\n\n## What we have done\n\n- Given 10,000 broiler birds to more than 1,000 vulnerable women\n- Trained 120 women in poultry keeping and life skills\n- Provided 15 grinding machines to women entrepreneurs\n\n## What is next\n\nIn January 2026 the foundation announced support for a further 300 vulnerable women.',
        education: 'More than 5,000 children have been reached over five years, the foundation’s president reported in 2026.\n\n## School support\n\nMore than 1,000 school children have received educational support. In January 2026 the foundation announced help for a further 200 less-privileged children.\n\n## STEAM\n\nMore than 1,200 children joined the 2026 STEAM camp on the Mambilla Plateau for four weeks of practical lessons in science, technology, engineering, arts and mathematics.',
        'health-and-hygiene': 'Sanitary kits have reached more than 3,000 girls over five years, the foundation’s president reported in 2026.\n\n## What we have done\n\n- Free medical screening for diabetes, malaria, typhoid and cervical cancer\n- 300 pairs of corrective glasses for people with poor eyesight\n- Reusable sanitary kits for teenage girls\n\n## What is next\n\nIn January 2026 the foundation announced hygiene support for a further 200 teenage girls. The Taraba State Government pledged 5,000 reusable sanitary towels.',
        'livestock-and-livelihoods': 'The foundation has carried out mass livestock vaccinations to protect the herds that families depend on.\n\n## What is next\n\nIn January 2026 it announced two new campaigns:\n\n- 100,000 cattle against Lumpy Skin Disease\n- 10,000 goats against PPR (peste des petits ruminants)',
        'youth-and-peace': 'Fostering peace is one of the foundation’s five areas of work.\n\nFootball competitions bring young people from different communities together. The final of one tournament was part of the January 2026 programme in Gembu.',
      },
      projects: {
        'steam-summer-programme-2026': 'More than 1,200 children from the Gembu, Nguroje and Bamnga constituencies took part, including children living with disabilities.\n\nProfessor Hauwa Ibrahim, President of the Peace Institute, led the programme with eight tutors from three countries. The partners were the Peace Institute, Wellesley College, Harvard University, the SAB Foundation and the Taraba State Government.\n\nLessons used materials and problems from the children’s own communities. “We wanted our children to understand that education extends beyond the classroom,” said Dr. Aishatu Abubakar Baju.\n\n## What the children received\n\n- Daily meals\n- School bags, exercise books and writing materials\n- STEAM learning kits to keep using afterwards\n\n## What happens next\n\nGovernor Agbu Kefas approved full state funding to extend the programme to every zone of Taraba, starting with Kashinbila in 2027.',
        'gembu-empowerment-programme-2026': 'Dr. Aishatu Abubakar Baju called the event “a celebration of impact, a reaffirmation of shared responsibility, and a renewed commitment to uplifting lives and strengthening our communities.”\n\n## What the foundation announced\n\n- Support for 300 vulnerable women\n- Educational assistance for 200 less-privileged children\n- Hygiene support for 200 teenage girls\n- Vaccination of 100,000 cattle against Lumpy Skin Disease\n- Vaccination of 10,000 goats against PPR\n\nThe day also included a youth football tournament final and awards for supporters.\n\n## Who came\n\nThe Emir of Mambilla, traditional and faith leaders, the Nigeria Police Force, the Veterinary Council of Nigeria, local government chairpersons and donors. Former Speaker of the House of Representatives Yakubu Dogara described the work as “true leadership”.',
      },
    };
    // Only replaces the starting text, never text that has been edited.
    for (const [table, start] of [['programs', programs], ['projects', projects]]) {
      for (const [slug, body] of Object.entries(text[table])) {
        await db.query('UPDATE ?? SET body = ? WHERE slug = ? AND body = ?', [table, body, slug, start.find((r) => r.slug === slug).body]);
      }
    }
    await db.query("UPDATE projects SET summary = 'New support announced for women, children, teenage girls and livestock farmers, and the launch of the foundation’s 2026 to 2030 vision.' WHERE slug = 'gembu-empowerment-programme-2026' AND summary = ?", [projects.find((p) => p.slug === 'gembu-empowerment-programme-2026').summary]);
    await db.query("UPDATE posts SET published_on = '2026-01-16' WHERE slug = 'foundation-empowers-women-and-youths-in-gembu' AND published_on IS NULL");
    await db.query("UPDATE posts SET published_on = '2026-09-07' WHERE slug = 'governor-approves-steam-programme-for-taraba' AND published_on IS NULL");
    await db.query('INSERT IGNORE INTO posts SET ?', {
      title: 'STEAM camp leaves a lasting mark on the plateau', slug: 'steam-camp-leaves-a-lasting-mark', published_on: '2026-09-19', image: `${PHOTO}steam-camp.jpg`,
      summary: 'Two weeks after the camp closed, communities were still asking for more learning resources.',
      body: 'Voice of Nigeria spoke to Professor Hauwa Ibrahim, who led the 2026 STEAM camp on the Mambilla Plateau.\n\nShe said the camp set out to help children “believe in themselves and their abilities to be anything and reach their highest potential.”\n\nThe effect reached teachers, families and traditional leaders too, and communities asked for more resources to carry on.',
      source_url: 'https://von.gov.ng/taraba-moves-to-expand-steam-education-across-state/',
    });
  },
  '2026-12-bank-details': async (db) => {
    const [rows] = await db.query("SELECT name, value FROM settings WHERE name LIKE 'bank\\_%'");
    const s = Object.fromEntries(rows.map((r) => [r.name, r.value]));
    if (s.bank_name && s.bank_account_name && s.bank_account_number) {
      await save('transfer', { bank_name: s.bank_name, account_name: s.bank_account_name, account_number: s.bank_account_number, currencies: 'NGN' }, true);
    }
  },
};

module.exports = async function runUpdates(db) {
  const [done] = await db.query('SELECT name FROM updates_done');
  for (const [name, step] of Object.entries(steps)) {
    if (done.some((d) => d.name === name)) continue;
    await step(db);
    await db.query('INSERT INTO updates_done (name) VALUES (?)', [name]);
    console.log(`Update applied: ${name}`);
  }
};
