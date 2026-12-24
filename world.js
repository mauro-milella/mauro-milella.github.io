// The places, in the order of the signpost. Boards point left, right, left...
//   title  the page          name  the place it stands for
//   line   what you read when you arrive
//   color  its ink
//   page   file in res/content/   art  its drawing in ink.js
const PLACES = {
  about:        { title: 'About',        name: 'the cottage',  color: '#0a6b47', art: 'cottage', page: 'about',        line: 'Smoke from the chimney. Somebody is home.' },
  publications: { title: 'Publications', name: 'the library',  color: '#1d3fbb', art: 'library', page: 'publications', line: 'A candle is still burning between the books.' },
  teaching:     { title: 'Teaching',     name: 'the campfire', color: '#c92a1c', art: 'campfire', page: 'teaching',    line: 'There is room by the fire. Sit down and listen.' },
  projects:     { title: 'Projects',     name: 'the forge',    color: '#a35c00', art: 'forge',   page: 'projects',     line: 'The blade on the anvil is still hot.' },
  archive:      { title: 'Archive',      name: 'the dragon’s den', color: '#6d2a96', art: 'dragon',  page: 'archive',      line: 'A friendly dragon keeps everything it finds.' },
  contact:      { title: 'Contact',      name: 'the caravan',  color: '#b3134f', art: 'caravan', page: 'contact',      line: 'The caravan leaves at dawn, with your letter.' },
};

// Single pages (#/projects/some-slug) belong to a place
const SHELVES = { projects: 'projects', posts: 'archive' };
