// Shop items, listed oldest to newest. year < 0 means years ago (BC/millions); label is shown to the player.
// cat: scene = tube scenery, cookie = cookie look, rock = obstacle look.
const ITEMS = [
  { id: 'meteor', cat: 'rock', year: -4.5e9, when: 'About 4.5 billion years ago', name: 'Meteorite', icon: '☄️', cost: 40,
    lesson: 'A meteorite is a space rock that lands on Earth. Many are as old as our whole solar system, about 4.5 billion years! Scientists study them to learn how planets formed.' },
  { id: 'amber', cat: 'rock', year: -1e8, when: 'Over 40 million years ago', name: 'Amber', icon: '🟠', cost: 60,
    lesson: 'Amber is tree sap that turned hard over millions of years. Sometimes a tiny insect got trapped inside, like a bug in a jelly. That is called a fossil.' },
  { id: 'flint', cat: 'rock', year: -2.6e6, when: 'More than 2 million years ago', name: 'Flint', icon: '🪨', cost: 80,
    lesson: 'Early humans smacked flint rocks together to make sharp edges. These were some of the first tools ever! They used them to cut food and scrape animal skins.' },
  { id: 'lascaux', cat: 'scene', year: -15000, when: 'About 17,000 years ago', name: 'Cave Paintings', icon: '🦬', cost: 100,
    lesson: 'In a cave in Lascaux, France, people painted horses, bison, and deer on the walls. Four teenagers found the cave in 1940 when their dog fell in a hole!' },
  { id: 'pyramid', cat: 'scene', year: -2560, when: 'About 4,500 years ago', name: 'Egyptian Pyramids', icon: '🔺', cost: 130,
    lesson: 'The Great Pyramid in Egypt was built as a tomb for a king called a pharaoh. It is made of over two million huge stone blocks, and it stood for thousands of years.' },
  { id: 'catapult', cat: 'rock', year: -400, when: 'About 2,400 years ago', name: 'Catapult Stone', icon: '🎯', cost: 150,
    lesson: 'Ancient Greeks built catapults, big machines that fling heavy stones. A catapult works like a spoon: pull the arm back, let go, and the stone flies far away.' },
  { id: 'colosseum', cat: 'scene', year: 80, when: 'Opened in the year 80', name: 'Roman Colosseum', icon: '🏛️', cost: 180,
    lesson: 'The Colosseum in Rome was a giant arena with arches all around it. About 50,000 people could sit inside to watch shows. Part of it is still standing today!' },
  { id: 'persian', cat: 'cookie', year: 650, when: 'About 1,300 years ago', name: 'Persian Sugar Cookie', icon: '⭐', cost: 200,
    lesson: 'Cookies were probably first baked in Persia, which is now Iran. People there started using sugar a lot, and baking little sweet cakes with it was a new treat.' },
  { id: 'castle', cat: 'scene', year: 1100, when: 'About 900 years ago', name: 'Medieval Castle', icon: '🏰', cost: 230,
    lesson: 'Knights and kings lived in castles with thick stone walls, tall towers, and a moat of water around them. The thick walls helped keep everyone safe from attackers.' },
  { id: 'ginger', cat: 'cookie', year: 1400, when: 'The 1400s', name: 'Gingerbread', icon: '🍯', cost: 260,
    lesson: 'Gingerbread comes from Europe hundreds of years ago. Bakers shaped it into hearts, animals, and little people. Ginger is a spicy root that gives it a strong taste.' },
  { id: 'cannon', cat: 'rock', year: 1450, when: 'The 1400s', name: 'Cannonball', icon: '⚫', cost: 290,
    lesson: 'Cannons shot heavy balls of stone or iron. They were so powerful that they helped knock down castle walls. Castle builders had to make their walls even thicker.' },
  { id: 'dutch', cat: 'cookie', year: 1600, when: 'The 1600s', name: 'Dutch Koekje', icon: '🌷', cost: 320,
    lesson: 'The word "cookie" comes from the Dutch word koekje (say: KOO-kyuh), which means "little cake." Dutch settlers brought cookies to America about 400 years ago.' },
  { id: 'oreo', cat: 'cookie', year: 1912, when: 'The year 1912', name: 'Cream Sandwich', icon: '🖤', cost: 350,
    lesson: 'In 1912 a company called Nabisco made a cookie with two dark chocolate wafers and sweet cream in the middle. It became one of the best-selling cookies ever.' },
  { id: 'chip', cat: 'cookie', year: 1938, when: 'The year 1938', name: 'Chocolate Chip', icon: '🍪', cost: 380,
    lesson: 'Ruth Wakefield ran the Toll House Inn in Massachusetts. In 1938 she chopped up chocolate and added it to cookie dough. The chocolate chip cookie was born!' },
  { id: 'moon', cat: 'scene', year: 1969, when: 'The year 1969', name: 'The Moon', icon: '🌙', cost: 420,
    lesson: 'In 1969 the Apollo 11 astronauts Neil Armstrong and Buzz Aldrin walked on the Moon. The Moon has less gravity than Earth, so they bounced when they walked!' },
];
const CAT_LABEL = { scene: 'Scenery', cookie: 'Cookies', rock: 'Rocks' };

// Tube looks. pat = wall pattern ids to cycle, emoji is stamped on the walls.
const SCENES = {
  lascaux: { hue: 28, drift: 0.15, dh: 6, sat: 45, lit: 0.8, bg: '#1b110a', pat: [0, 4, 2], emoji: '🦬🐎🦌' },
  pyramid: { hue: 42, drift: 0.1, dh: 4, sat: 70, lit: 1.05, bg: '#2a1c06', pat: [4, 3, 4, 1], emoji: '🔺🐪☀️' },
  colosseum: { hue: 22, drift: 0.1, dh: 5, sat: 40, lit: 1.0, bg: '#1d1410', pat: [3, 0, 3], emoji: '🏛️🦁🏺' },
  castle: { hue: 215, drift: 0.1, dh: 3, sat: 12, lit: 0.95, bg: '#0d1118', pat: [4, 1, 4], emoji: '🏰🛡️🐉' },
  moon: { hue: 230, drift: 0.05, dh: 2, sat: 6, lit: 0.95, bg: '#02030a', pat: [1, 2, 3], emoji: '🌙🚀🌍⭐' },
};
