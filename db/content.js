// Starting content, loaded once into empty tables by db/setup.js.
// Taken from published reports (Voice of Nigeria, Taraba Truth and Facts, Wikipedia)
// and the foundation's Facebook page (description, phone, email, logo, founder's portrait).
// The foundation should check it before launch. Everything can be edited in /admin.
const VON_GEMBU = 'https://von.gov.ng/foundation-empowers-women-youths-in-taraba-state/';
const VON_STEAM = 'https://von.gov.ng/taraba-governor-approves-statewide-steam-programme-expansion/';

module.exports = {
  settings: {
    org_name: 'SAB Foundation',
    logo: '/img/logo.svg',
    tagline: 'Touching Lives',
    hero: 'Touching lives on the Mambilla Plateau',
    mission: 'To touch lives by empowering women, protecting livelihoods, supporting education, promoting health and fostering peace.',
    email: 'info@sabfoundation.org.ng',
    phone: '+234 808 881 1112',
    facebook: 'https://www.facebook.com/profile.php?id=61552524381549',
    instagram: 'https://www.instagram.com/sabfoundationng',
    intro: 'The SAB Foundation is a non-profit organization dedicated to making a meaningful impact on the lives of individuals and communities.',
    about: `The Sarauniya Aishatu Baju (SAB) Foundation was founded by Dr. Aishatu Abubakar Baju, wife of the Emir of Mambilla, who serves as its president.

Dr. Baju says the foundation has concentrated on five things since it began: empowering women, protecting livelihoods, supporting education, promoting health and fostering peace.

Much of its work happens in and around Gembu, on the Mambilla Plateau in Sardauna Local Government Area.`,
    vision: 'For 2026 to 2030, the foundation aims to expand its empowerment work, improve community health systems, and strengthen livestock and food security across Nigeria and beyond.',
    stats: '5,000+ | women empowered\n5,000+ | children reached\n3,000+ | girls given sanitary kits',
    stats_note: 'Five-year totals given by the foundation’s president in 2026.',
  },
  programs: [
    { title: 'Women’s empowerment', slug: 'womens-empowerment', image: '/img/photos/community.jpg', sort_order: 1, summary: 'Support for vulnerable women, so they can earn and provide for their families.', body: 'The foundation’s president reports that more than 5,000 women have been empowered over five years.\n\nThe programme held in Gembu in January 2026 included support for 300 vulnerable women.' },
    { title: 'Education', slug: 'education', image: '/img/photos/pupil.jpg', sort_order: 2, summary: 'Help for less-privileged children to learn, from school support to hands-on STEAM lessons.', body: 'The foundation’s president reports that more than 5,000 children have been reached over five years.\n\n## School support\n\nThe January 2026 programme in Gembu included educational assistance for 200 less-privileged children.\n\n## STEAM\n\nIn 2026 the foundation was a partner in a four-week STEAM programme on the Mambilla Plateau, attended by more than 1,200 children.' },
    { title: 'Health and hygiene', slug: 'health-and-hygiene', sort_order: 4, summary: 'Sanitary kits for girls, alongside medical programmes.', body: 'The foundation’s president reports that sanitary kits have reached more than 3,000 girls over five years. The foundation has also run medical programmes.\n\nThe January 2026 programme in Gembu included hygiene support for 200 teenage girls.' },
    { title: 'Livestock and livelihoods', slug: 'livestock-and-livelihoods', image: '/img/photos/hills.jpg', sort_order: 3, summary: 'Animal vaccination that protects the herds families depend on.', body: 'The foundation’s January 2026 programme in Gembu included two vaccination campaigns:\n\n- 100,000 cattle against Lumpy Skin Disease\n- 10,000 goats against PPR (peste des petits ruminants)' },
    { title: 'Youth and peace', slug: 'youth-and-peace', image: '/img/photos/visit.jpg', sort_order: 5, summary: 'Bringing young people and communities together.', body: 'Fostering peace is one of the foundation’s five areas of work, and it has run youth empowerment programmes.\n\nThe January 2026 programme in Gembu included a youth football tournament final.' },
  ],
  projects: [
    { title: 'STEAM summer programme', slug: 'steam-summer-programme-2026', image: '/img/photos/schoolyard.jpg', sort_order: 1, location: 'Mambilla Plateau, 2026', summary: 'Four weeks of practical science and arts lessons for more than 1,200 children from Sardauna Local Government Area.', body: 'The programme was a collaboration between the Peace Institute, Wellesley College, Harvard University, the SAB Foundation and the Taraba State Government.\n\nIt set out to give children practical skills for dealing with challenges where they live.\n\n## What the children received\n\n- Daily meals\n- School bags, exercise books and writing materials\n- STEAM learning kits to keep using afterwards\n\n## What happens next\n\nGovernor Agbu Kefas approved full state funding to extend the programme across Taraba, starting with Kashinbila in 2027.' },
    { title: 'Gembu empowerment programme', slug: 'gembu-empowerment-programme-2026', sort_order: 2, location: 'Gembu, January 2026', summary: 'Support for women, children and teenage girls, livestock vaccination, and the launch of the foundation’s 2026 to 2030 vision.', body: '## What the programme covered\n\n- Support for 300 vulnerable women\n- Educational assistance for 200 less-privileged children\n- Hygiene support for 200 teenage girls\n- Vaccination of 100,000 cattle against Lumpy Skin Disease\n- Vaccination of 10,000 goats against PPR\n- A youth football tournament final\n\nTraditional rulers, police, officials of the Veterinary Council of Nigeria and local government chairpersons attended.' },
  ],
  posts: [
    { title: 'Foundation empowers women and youths in Gembu', slug: 'foundation-empowers-women-and-youths-in-gembu', summary: 'Voice of Nigeria reports on the foundation’s January 2026 programme in Gembu and its plans to 2030.', body: 'The programme focused on women’s empowerment, education, health and livestock development. The foundation also presented its vision for 2026 to 2030.', source_url: VON_GEMBU },
    { title: 'Governor approves STEAM programme for all of Taraba', slug: 'governor-approves-steam-programme-for-taraba', summary: 'The approval came at the closing ceremony of the 2026 programme on the Mambilla Plateau.', body: 'Governor Agbu Kefas approved full government funding to extend the STEAM programme across the state, starting with Kashinbila in 2027.', source_url: VON_STEAM },
  ],
  // Photos cropped from the foundation's Instagram grid. Replace with the originals.
  gallery: [
    { image: '/img/photos/schoolyard.jpg', caption: 'Students gathered in a school yard', sort_order: 1 },
    { image: '/img/photos/pupil.jpg', caption: 'A pupil at work outdoors', sort_order: 2 },
    { image: '/img/photos/community.jpg', caption: 'Women in traditional dress at a community gathering', sort_order: 3 },
    { image: '/img/photos/science.jpg', caption: 'A classroom demonstration', sort_order: 4 },
    { image: '/img/photos/visit.jpg', caption: 'A group visit', sort_order: 5 },
    { image: '/img/photos/hills.jpg', caption: 'Green hills', sort_order: 6 },
  ],
  team: [
    { name: 'Dr. Aishatu Abubakar Baju', role: 'Founder and President', image: '/img/photos/founder.jpg', sort_order: 1, bio: 'A veterinary doctor and senior officer of the Nigeria Police Force. She trained at Ahmadu Bello University, Zaria, and holds a PhD from the University of Plymouth. In November 2025 she was elected first president of the African Women in Law Enforcement Association.' },
  ],
};
