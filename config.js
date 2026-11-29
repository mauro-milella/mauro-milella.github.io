const config = {
    title: 'Mauro Milella',
    startPage: 'about',

    files: [
        // 'home',
        'about',
        'publications',
        'teaching',
        'projects',
        'archive'
    ],

    links: [
        { label: 'GitHub', url: 'https://github.com/mauro-milella', icon: 'fab fa-github' },
        { label: 'LinkedIn', url: 'https://www.linkedin.com/in/mauro-milella/', icon: 'fab fa-linkedin' },
    ],

    alpha: {
        enabled: true,
        // 'field' (ASCII flow field, see alpha.js), 'starfield', 'donut', 'cube' or false
        animation: 'sky', // 'sky' (3D stars and symbols) or 'field' (the ASCII flow field)
        title: 'mauro',
        titleColor: 'var(--main)',
        titleAccent: 'milella',
        titleAccentColor: 'var(--second)',
        // The prompt under the name types the subtitle, then cycles through the taglines
        subtitle: 'welcome to my website!',
        subtitleColor: 'var(--comment)',
        taglines: [
            // 'phd student in mathematics @ unife',
            // 'formal aspects of language modeling',
            // 'currently into formal verification',
            // 'obsessed with color themes (gruvbox)',
            // 'psst: a puzzle hides in about.md',
        ],
        // One is picked at random under the startup stats, like alpha-nvim's fortune
        fortunes: [
            // { quote: 'Beware of bugs in the above code; I have only proved it correct, not tried it.', author: 'Donald Knuth' },
            // { quote: 'Wir müssen wissen. Wir werden wissen.', author: 'David Hilbert' },
            // { quote: 'Mathematics is the art of giving the same name to different things.', author: 'Henri Poincaré' },
            // { quote: 'Program testing can be used to show the presence of bugs, but never to show their absence.', author: 'Edsger W. Dijkstra' },
        ],
        // A line under the theme dots crediting the template this site grew from
        credit: 'built on <a href="https://github.com/vojay-dev/neovim-web">neovim-web</a> by <a href="https://github.com/vojay-dev">Volker Janz</a>',
        // The hero menu is a small solar system: the primary action is the sun,
        // the others are planets, listed from the innermost orbit outwards.
        // cmd: a file name, a ':command', or a dashboard built-in ('@telescope',
        // '@theme', '@cv') that runs on top of the dashboard and keeps it open.
        // color: a theme colour name; angle: where the planet rests on its orbit,
        // in degrees (-180 = far left, -90 = straight up, 0 = far right)
        actions: [
            // The one way into the site: a click on the sun, or the Enter key
            { key: '↵', icon: 'fas fa-arrow-right-to-bracket', label: 'Enter', cmd: 'about', primary: true },
            { key: '?', icon: 'fas fa-terminal',         label: 'Help',          cmd: ':help',        color: 'orange', angle: -158 },
            { key: '/', icon: 'fas fa-magnifying-glass', label: 'Find anything', cmd: '@telescope',   color: 'cyan',   angle: -22 },
            // orbit: share an orbit with another planet (0 = innermost); without it,
            // each planet gets the next orbit out
            { key: 'c', icon: 'fas fa-envelope',         label: 'Contact',       cmd: ':contact',     color: 'red',    angle: -84, orbit: 1 },
            { key: 'j', icon: 'fas fa-diagram-project',  label: 'Projects',      cmd: 'projects',     color: 'purple', angle: -126 },
            { key: 't', icon: 'fas fa-chalkboard-user',  label: 'Teaching',      cmd: 'teaching',     color: 'yellow', angle: -50 },
            { key: 'p', icon: 'fas fa-book-open',        label: 'Publications',  cmd: 'publications', color: 'blue',   angle: -92 },
            // Kept off the hero for now; still reachable as :cv
            // { key: 'd', icon: 'fas fa-file-arrow-down', label: 'Download CV',   cmd: '@cv' },
        ]
    },

    meta: {
        description: 'Mauro\'s website',
        ogImage: 'res/images/og-image.png',
        favicon: 'res/images/favicon.svg',
        favicon32: 'res/images/favicon-32.png',
    },

    analytics: {
        enabled: false,
        googleId: ''
    },

    contact: {
        email: 'mauro.milella@unife.it'
    },

    // Posts, articles and projects live in res/ (see res/README.md)
    archive: {
        enabled: true
    },

    themes: [
        'gruvbox',
        // 'tokyo',     // set aside for now
        // 'dracula',   // set aside for now
        'miasma', 'rose-pine', 'everforest', 'one-dark', 'monokai', 'nord', 'catppuccin',
        'cyberpunk',
        'latte',
    ],
    defaultTheme: 'gruvbox',
};
