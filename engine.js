// Plain page names for visitors: "Publications", not "publications.md"
const pageName = file => file.charAt(0).toUpperCase() + file.slice(1);

// Pages, posts and the post list change often: always check with the server
// for a newer copy instead of trusting the browser's stored one
const fetchFresh = url => fetch(url, { cache: 'no-cache' });

// The site's pages (About, Publications, ...) are the markdown files here
const CONTENT_DIR = 'res/content';

if (typeof config === 'undefined') throw new Error("config.js missing");
if (typeof customCommands === 'undefined') console.warn("commands.js missing");

const THEMES = config.themes || ['tokyo', 'gruvbox', 'dracula', 'cyberpunk', 'latte'];
const COLORS = ['var(--green)', 'var(--blue)', 'var(--yellow)', 'var(--purple)', 'var(--red)', 'var(--cyan)', 'var(--orange)', 'var(--magenta)'];
const state = { currentFile: null, openBuffers: [], mode: 'NORMAL' };

window.THEMES = THEMES;

let asciiAnimId = null;
const asciiAngles = { A: 0, B: 0 };

let alphaHideTimer = null;
// The dashboard ignores every key and click until its intro has fully played,
// plus a short grace period, so nobody skips it by accident
let alphaReady = false;
let alphaReadyTimer = null;
const ALPHA_INTRO_MS = 2000;  // the staggered fade-ins below the name end around here
const ALPHA_GRACE_MS = 400;   // the little epsilon after everything has settled
let alphaSel = 0;
let telescopeFromAlpha = false;

// Dynamically define your cursor, depending on a color
function getCursorSvg(hexColor) {
    const cleanHex = hexColor.replace('#', '');
    return `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" stroke="%23${cleanHex}" stroke-width="2.5" fill="none"/></svg>') 12 12, crosshair`;
}

const el = {
    output: document.getElementById('markdown-output'),
    scroll: document.getElementById('scroll-container'),
    tabContainer: document.getElementById('tab-container'),
    cmdInput: document.getElementById('cmd-input'),
    cmdDisplay: document.getElementById('cmd-display'),
    modeSeg: document.getElementById('mode-segment'),
    tree: document.getElementById('nvim-tree'),
    statusFile: document.getElementById('status-filename')
};

document.title = config.title;
initLightbox();
renderSidebar();
if (config.alpha?.enabled !== false) showAlpha();
else openFile(config.startPage);

// Uncomment to add a little paddle following your mouse
// initMouseTrackerBar();

// Add "archive" to sidebar only if posts exist
// notice that, in the original project from which this fork has been derived,
// the blog was called archive.
// I did not change the variable names, but only 
// the strings and arguments (from 'blog' to 'archive')
if (config.blog?.enabled !== false) {
    fetchFresh('res/posts/index.json').then(r => r.ok ? r.json() : []).then(posts => {
        if (posts.length > 0 && !config.files.includes('archive')) {
            config.files.push('archive');
            renderSidebar();
        }
    }).catch(() => {});
}

function renderSidebar() {
    const container = document.getElementById('file-list-container');
    const linkContainer = document.getElementById('link-list-container');

    container.innerHTML = config.files.map((file, index) => {
        const color = COLORS[index % COLORS.length];
        return `<div class="file-node" id="node-${file}" onclick="openFile('${file}')"><i class="fas fa-file-lines" style="color: ${color}"></i> ${pageName(file)}</div>`;
    }).join('');

    linkContainer.innerHTML = config.links.map(link => `
        <div class="file-node" onclick="window.open('${link.url}')">
            <i class="${link.icon}" style="width:15px; text-align:center;"></i> ${link.label}
        </div>
    `).join('');
}

function showToast(msg, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'info-circle';
    if (type === 'error') icon = 'exclamation-triangle';
    else if (type === 'success') icon = 'check-circle';

    toast.innerHTML = `<i class="fas fa-${icon}"></i> ${msg}`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'fade-out 0.3s ease forwards';
        setTimeout(() => toast.remove(), 600);
    }, 3000);
}

window.showToast = showToast;

function setTheme(themeName) {
    if (!THEMES.includes(themeName)) themeName = THEMES[0];
    const label = document.getElementById('theme-name');

    localStorage.setItem('theme', themeName);

    if (themeName === THEMES[0]) {
        document.documentElement.removeAttribute('data-theme');
    } else {
        document.documentElement.setAttribute('data-theme', themeName);
    }

    if (label) {
        THEMES.forEach(t => label.classList.remove(`theme-${t}`));
        label.classList.add(`theme-${themeName}`);
    }

    syncAlphaThemeUI(themeName);
    updateCursorColor();
}

function cycleTheme() {
    const current = localStorage.getItem('theme') || THEMES[0];
    const currentIndex = THEMES.indexOf(current);
    setTheme(THEMES[(currentIndex + 1) % THEMES.length]);
}

const savedTheme = localStorage.getItem('theme') || config.defaultTheme || THEMES[0];
setTheme(savedTheme);

const themeSwitch = document.getElementById('theme-switch');
if (themeSwitch) {
    themeSwitch.addEventListener('click', cycleTheme);
}

window.setTheme = setTheme;

function updateCursorColor() {
    const computedStyle = getComputedStyle(document.documentElement);
    const fgColor = computedStyle.getPropertyValue('--fg').trim();
    const rgbColor = hexToRgb(fgColor) || { r: 235, g: 221, b: 178 };
    const hexColor = rgbToHex(rgbColor.r, rgbColor.g, rgbColor.b);

    document.body.style.cursor = getCursorSvg(hexColor);
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function rgbToHex(r, g, b) {
    return [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('').toUpperCase();
}

updateCursorColor();

function parseIcons(html) {
    const codeBlocks = [];
    let safe = html.replace(/<(code|pre)[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
        codeBlocks.push(m);
        return `\x00CODE${codeBlocks.length - 1}\x00`;
    });
    safe = safe.replace(/:([a-z0-9- ]+):/g, (match, iconClass) => {
        if (iconClass.includes('fa') || iconClass.includes('brands')) {
            return `<i class="${iconClass}"></i>`;
        }
        return match;
    });
    return safe.replace(/\x00CODE(\d+)\x00/g, (_, i) => codeBlocks[i]);
}

function initLightbox() {
    if (!document.getElementById('lightbox')) {
        const lb = document.createElement('div');
        lb.id = 'lightbox';
        lb.onclick = () => {
            lb.classList.remove('active');
            setTimeout(() => lb.style.display = 'none', 300);
        };
        document.body.appendChild(lb);
    }
}

// Dashboard-only actions: they run on top of the dashboard and keep it open
const alphaBuiltins = {
    '@telescope': () => openTelescope(),
    '@theme': () => cycleTheme(),
    '@cv': () => {
        customCommands.cv?.fn([], {});
        showToast('Downloading CV...', 'success');
    },
};

// ---------- Leaving the dashboard: a little ship jumps to warp ----------
// The ship takes off from the chosen sun or planet and shrinks into the
// vanishing point in the middle of the screen; as it gets there the sky
// behind jumps to warp speed (AlphaFX.warp) and the page appears.
const SHIP_MS = 420;

function launchShip(fromEl) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const W = window.innerWidth, H = window.innerHeight;
    let x0 = W / 2, y0 = H * 0.8;
    if (fromEl) {
        const r = (fromEl.querySelector('.solar-dot') || fromEl).getBoundingClientRect();
        x0 = r.left + r.width / 2;
        // the sun only shows its upper half
        y0 = fromEl.classList.contains('solar-sun') ? r.top + r.height * 0.25 : r.top + r.height / 2;
    }
    const x1 = W / 2, y1 = H / 2;
    const angle = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI + 90;

    const ship = document.createElement('div');
    ship.className = 'warp-ship';
    ship.setAttribute('aria-hidden', 'true');
    ship.innerHTML = `
        <svg viewBox="-12 -18 24 40" width="24" height="40">
            <path class="warp-flame" d="M -4 13 Q 0 24 4 13 Z" />
            <path class="warp-hull" d="M 0 -16 C 5 -9 6 -2 5 8 L 9 14 L 3 12 L 0 14 L -3 12 L -9 14 L -5 8 C -6 -2 -5 -9 0 -16 Z" />
            <circle class="warp-window" cx="0" cy="-5" r="2.4" />
        </svg>`;
    document.body.appendChild(ship);

    const at = (x, y, s) => `translate(${x - 12}px, ${y - 20}px) rotate(${angle}deg) scale(${s})`;
    const anim = ship.animate([
        { transform: at(x0, y0, 1.5), opacity: 1, offset: 0 },
        { transform: at(x0 + (x1 - x0) * 0.12, y0 + (y1 - y0) * 0.12, 1.8), opacity: 1, offset: 0.25 },
        { transform: at(x1, y1, 0.05), opacity: 0, offset: 1 },
    ], { duration: SHIP_MS, easing: 'cubic-bezier(0.55, 0, 0.9, 0.4)', fill: 'forwards' });
    anim.onfinish = () => ship.remove();
    setTimeout(() => AlphaFX.warp(), SHIP_MS * 0.6);
}

function runAlphaAction(cmd) {
    if (alphaBuiltins[cmd]) {
        alphaBuiltins[cmd]();
        return;
    }
    // Let the chosen body flash; entering through the sun also sends a little
    // ship off into warp
    const actions = config.alpha?.actions || [];
    const i = actions.findIndex(a => a.cmd === cmd);
    let from = null;
    document.querySelectorAll('#alpha-dashboard .solar-body').forEach(b => {
        b.classList.toggle('launch', +b.dataset.i === i);
        if (+b.dataset.i === i) from = b;
    });
    if (isAlphaActive() && actions[i]?.primary) launchShip(from);
    hideAlpha();
    if (cmd.startsWith(':')) {
        executeCmd(cmd);
    } else {
        openFile(cmd);
    }
}

const alphaKeyMap = {};
if (config.alpha && config.alpha.actions) {
    config.alpha.actions.forEach(a => {
        alphaKeyMap[a.key] = () => runAlphaAction(a.cmd);
    });
}

function startAsciiDonut(container) {
    let canvas = container.querySelector('.alpha-donut-canvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'alpha-donut-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.insertBefore(canvas, container.firstChild);
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    /* 
    // Keep this is you want a limited canva
    const W = 90, H= 28;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    */

    const W = Math.floor(window.innerWidth / 12), H = Math.floor(window.innerHeight / 18);
    const chars = ' .,-~:;=!*#$@';
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));

    // Keep this is the canvas is full screen in the CSS
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);

    const cellW = canvas.width / W;
    const cellH = canvas.height / H;

    function render() {
        const b = new Array(W * H).fill(' ');
        const z = new Array(W * H).fill(0);
        const { A, B } = asciiAngles;

        for (let j = 0; j < 6.28; j += 0.07) {
            for (let i = 0; i < 6.28; i += 0.02) {
                const sA = Math.sin(A), cA = Math.cos(A);
                const sB = Math.sin(B), cB = Math.cos(B);
                const sj = Math.sin(j), cj = Math.cos(j);
                const si = Math.sin(i), ci = Math.cos(i);

                const h = cj + 2;
                const D = 1 / (si * h * sA + sj * cA + 5);
                const t = si * h * cA - sj * sA;

                const x = Math.floor(W / 2 + 30 * D * (ci * h * cB - t * sB));
                const y = Math.floor(H / 2 + 15 * D * (ci * h * sB + t * cB));
                const o = x + W * y;
                const N = Math.floor(8 * ((sj * sA - si * cj * cA) * cB - si * cj * sA - sj * cA - ci * cj * sB));

                if (y >= 0 && y < H && x >= 0 && x < W && D > z[o]) {
                    z[o] = D;
                    const shade = Math.max(0, Math.min(chars.length - 1, N));
                    b[o] = chars[shade];
                }
            }
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--line-nr').trim() || '#3b4261';
        ctx.textBaseline = 'top';
        ctx.font = `${Math.floor(cellH * 0.95)}px "JetBrains Mono", monospace`;

        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const ch = b[y * W + x];
                if (ch !== ' ') ctx.fillText(ch, x * cellW, y * cellH);
            }
        }

        asciiAngles.A += 0.02;
        asciiAngles.B += 0.01;
        asciiAnimId = requestAnimationFrame(render);
    }

    render();
}

function stopAsciiAnimation() {
    if (asciiAnimId) {
        cancelAnimationFrame(asciiAnimId);
        asciiAnimId = null;
    }
}

function startAsciiStarfield(container) {
    let canvas = container.querySelector('.alpha-donut-canvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'alpha-donut-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.insertBefore(canvas, container.firstChild);
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    
    // const cssW = 900, cssH = 450;
    const cssW = window.innerWidth, cssH = window.innerHeight;

    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);

    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;
    const numStars = 1500;
    const stars = [];
    const starChars = '■□♢♦';

    for (let i = 0; i < numStars; i++) {
        stars.push({
            x: (Math.random() - 0.5) * W * 2,
            y: (Math.random() - 0.5) * H * 2,
            z: Math.random() * 1000
        });
    }

    const fontSize = 14 * dpr;
    ctx.font = `${fontSize}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    function render() {
        ctx.clearRect(0, 0, W, H);
        const color = getComputedStyle(document.documentElement).getPropertyValue('--line-nr').trim() || '#3b4261';

        for (let i = 0; i < numStars; i++) {
            const s = stars[i];
            s.z -= 2;
            if (s.z <= 0) {
                s.x = (Math.random() - 0.5) * W * 2;
                s.y = (Math.random() - 0.5) * H * 2;
                s.z = 1000;
            }

            const sx = cx + (s.x / s.z) * 200;
            const sy = cy + (s.y / s.z) * 200;

            if (sx < 0 || sx >= W || sy < 0 || sy >= H) continue;

            const brightness = 1 - s.z / 1000;
            const charIdx = Math.min(starChars.length - 1, Math.floor(brightness * starChars.length));
            ctx.globalAlpha = brightness * 0.8;
            ctx.fillStyle = color;
            ctx.fillText(starChars[charIdx], sx, sy);
        }

        ctx.globalAlpha = 1;
        asciiAnimId = requestAnimationFrame(render);
    }

    render();
}

function startAsciiCube(container) {
    let canvas = container.querySelector('.alpha-donut-canvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'alpha-donut-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.insertBefore(canvas, container.firstChild);
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));

    // const cssW = 900, cssH = 450;
    const cssW = window.innerWidth, cssH = window.innerHeight;

    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);

    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2;

    // const size = Math.min(W, H) * 0.25;
    const size = Math.min(W, H) * 0.25;

    const vertices = [
        [-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1],
        [-1,-1,1],  [1,-1,1],  [1,1,1],  [-1,1,1]
    ];
    const edges = [
        [0,1],[1,2],[2,3],[3,0],
        [4,5],[5,6],[6,7],[7,4],
        [0,4],[1,5],[2,6],[3,7]
    ];

    const fontSize = 10 * dpr;
    ctx.font = `${fontSize}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    function project(v) {
        const { A, B } = asciiAngles;
        const sA = Math.sin(A), cA = Math.cos(A), sB = Math.sin(B), cB = Math.cos(B);
        let [x, y, z] = v;
        const y1 = y * cA - z * sA;
        const z1 = y * sA + z * cA;
        const x1 = x * cB - z1 * sB;
        const z2 = x * sB + z1 * cB;
        const scale = 3 / (3 + z2);
        return [cx + x1 * size * scale, cy + y1 * size * scale];
    }

    function render() {
        ctx.clearRect(0, 0, W, H);
        const color = getComputedStyle(document.documentElement).getPropertyValue('--line-nr').trim() || '#3b4261';
        ctx.fillStyle = color;

        for (const [a, b] of edges) {
            const [x1, y1] = project(vertices[a]);
            const [x2, y2] = project(vertices[b]);

            const dx = x2 - x1, dy = y2 - y1;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const steps = Math.floor(dist / (fontSize * 0.6));

            for (let i = 0; i <= steps; i++) {
                const t = steps === 0 ? 0 : i / steps;
                const px = x1 + dx * t;
                const py = y1 + dy * t;
                ctx.fillText('.', px, py);
            }
        }

        for (const v of vertices) {
            const [px, py] = project(v);
            ctx.fillText('+', px, py);
        }

        asciiAngles.A += 0.015;
        asciiAngles.B += 0.01;
        asciiAnimId = requestAnimationFrame(render);
    }

    render();
}

function startAlphaAnimation(container) {
    const animType = config.alpha?.animation;
    // 'field' and 'sky' are drawn by AlphaFX (alpha.js)
    if (animType === false || animType === 'field' || animType === 'sky') return;

    const animations = {
        donut: startAsciiDonut,
        starfield: startAsciiStarfield,
        cube: startAsciiCube
    };

    const fn = animations[animType] || animations.cube;
    fn(container);
}

// The small typed logo, used when the title has letters the ASCII-art font lacks
function buildAlphaLogo(ac) {
    const logo = document.createElement('div');
    logo.className = 'alpha-logo';

    const titleText = ac.title || 'neovim-web';
    const accentText = ac.titleAccent || '';
    const titleColor = ac.titleColor || 'var(--main)';
    const accentColor = ac.titleAccentColor || 'var(--comment)';
    const chars = (titleText + accentText).split('');
    const titleLen = titleText.length;

    const firstchar = document.createElement('span');
    firstchar.className = 'alpha-first-char';
    firstchar.textContent = '~';
    firstchar.style.setProperty('--i', 0);
    logo.appendChild(firstchar);

    chars.forEach((ch, i) => {
        const span = document.createElement('span');
        span.textContent = ch;
        span.className = 'alpha-char';
        span.style.setProperty('--i', i+1);
        span.style.setProperty('--char-color', i >= titleLen ? accentColor : titleColor);
        logo.appendChild(span);
    });

    const cursor = document.createElement('span');
    cursor.className = 'alpha-cursor';
    cursor.textContent = '_';
    cursor.style.setProperty('--i', chars.length+1);
    logo.appendChild(cursor);

    return logo;
}

function alphaWords() {
    const ac = config.alpha || {};
    return [ac.title || 'neovim-web', ac.titleAccent].filter(Boolean);
}

function buildAlphaDashboard() {
    const ac = config.alpha || {};
    const dash = document.createElement('div');
    dash.id = 'alpha-dashboard';
    dash.className = 'alpha-dashboard';

    const content = document.createElement('div');
    content.className = 'alpha-content';

    const words = alphaWords();
    if (AlphaFX.canDraw(words)) {
        const heading = document.createElement('h1');
        heading.className = 'sr-only';
        heading.textContent = words.join(' ');
        const name = document.createElement('div');
        name.className = 'alpha-name';
        name.setAttribute('aria-hidden', 'true');
        content.appendChild(heading);
        content.appendChild(name);
    } else {
        content.appendChild(buildAlphaLogo(ac));
    }

    const prompt = document.createElement('div');
    prompt.className = 'alpha-prompt alpha-intro';
    prompt.style.setProperty('--d', '0.75s');
    prompt.innerHTML = `<span class="alpha-first-char">~</span><span class="alpha-prompt-sym">λ</span><span class="alpha-typed"></span><span class="alpha-caret"></span>`;
    if (ac.subtitleColor) prompt.querySelector('.alpha-typed').style.color = ac.subtitleColor;

    const buttons = buildAlphaSolar(ac.actions || []);

    const hint = document.createElement('div');
    hint.className = 'alpha-hint alpha-intro';
    hint.style.setProperty('--d', '1.25s');
    hint.innerHTML = `<kbd>j</kbd><kbd>k</kbd> move &middot; <kbd>enter</kbd> open &middot; <kbd>:</kbd> command &middot; <kbd>/</kbd> search`;

    // alpha-nvim's "loaded N plugins in X ms", with real numbers
    const commands = Object.values(customCommands || {});
    const secrets = commands.filter(c => c.easterEgg).length;
    const footer = document.createElement('div');
    footer.className = 'alpha-footer alpha-intro';
    footer.style.setProperty('--d', '1.3s');
    footer.innerHTML = `<i class="fas fa-bolt"></i> <span>${words.join('-')}</span> loaded `
        + `<b>${config.files.length}</b> files, <b>${commands.length - secrets}</b> commands `
        + `and <b>${secrets}</b> secrets in <b>${performance.now().toFixed(2)}</b>ms`;

    const fortune = document.createElement('div');
    fortune.className = 'alpha-fortune alpha-intro';
    fortune.style.setProperty('--d', '1.4s');

    const themeSwitcher = document.createElement('div');
    themeSwitcher.className = 'alpha-theme-switcher alpha-intro';
    themeSwitcher.style.setProperty('--d', '1.5s');
    THEMES.forEach(t => {
        const dot = document.createElement('span');
        dot.className = 'alpha-theme-dot';
        dot.setAttribute('role', 'button');
        // The dot carries its own data-theme, so its swatch shows that theme's colours
        dot.dataset.theme = t;
        dot.title = t;
        dot.addEventListener('click', () => setTheme(t));
        themeSwitcher.appendChild(dot);
    });
    const themeName = document.createElement('span');
    themeName.className = 'alpha-theme-name';
    themeSwitcher.appendChild(themeName);

    // The typed prompt under the name is built but left off the page; with no
    // prompt the intro lock simply skips waiting for it
    // content.appendChild(prompt);
    content.appendChild(buttons);
    // The key hint and the alpha-nvim "loaded N files" footer are built but
    // left off the page for now; append them here again to bring them back
    // content.appendChild(hint);
    // content.appendChild(footer);
    // A small thank-you to the template's author, under the theme dots
    let credit = null;
    if (ac.credit) {
        credit = document.createElement('div');
        credit.className = 'alpha-credit alpha-intro';
        credit.style.setProperty('--d', '1.6s');
        credit.innerHTML = ac.credit;
        credit.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    }

    content.appendChild(fortune);
    content.appendChild(themeSwitcher);
    if (credit) content.appendChild(credit);
    dash.appendChild(content);
    document.body.appendChild(dash);

    // Swallow clicks on the controls until the intro is over
    const guard = e => {
        if (!alphaReady && e.target.closest('.solar-body, .alpha-theme-dot')) {
            e.preventDefault();
            e.stopPropagation();
        }
    };
    dash.addEventListener('pointerdown', guard, true);
    dash.addEventListener('click', guard, true);

    return dash;
}

// ---------- The hero menu as a solar system ----------
// The sun (the primary action) rises from the bottom edge; each other action is
// a planet resting on a half orbit above it, from the innermost outwards. The
// planets float a little around their resting angle; hovering or focusing one
// lights its orbit in the planet's colour.
const SOLAR = {
    sun: 0.105,       // sun radius, as a share of the system's width
    inner: 0.2,       // innermost orbit radius
    step: 0.068,      // distance between orbits
    sway: 3.2,        // how far a planet floats along its orbit, in degrees
    bob: 2.5,         // and in and out of it, in pixels
};

function buildAlphaSolar(actions) {
    const box = document.createElement('div');
    box.className = 'alpha-solar alpha-intro';
    box.style.setProperty('--d', '0.85s');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('solar-orbits');
    svg.setAttribute('aria-hidden', 'true');
    box.appendChild(svg);

    const glow = document.createElement('div');
    glow.className = 'solar-glow';
    box.appendChild(glow);

    const planets = [], orbits = [];
    let nextRing = 0;
    actions.forEach((a, i) => {
        const b = document.createElement('div');
        b.dataset.i = i;
        b.setAttribute('role', 'button');
        b.setAttribute('tabindex', '0');
        b.setAttribute('aria-label', a.label);
        b.title = `${a.label} (${a.key})`;
        if (a.primary) {
            b.className = 'solar-body solar-sun';
            b.innerHTML = `<span class="solar-sun-face"><span class="solar-sun-key">↵</span><span class="solar-sun-label">${a.label}</span></span>`;
        } else {
            b.className = 'solar-body solar-planet';
            b.style.setProperty('--c', `var(--${a.color || 'main'})`);
            b.innerHTML = `<span class="solar-label">${a.label}<span class="solar-key">${a.key}</span></span>`
                + `<span class="solar-dot"><i class="${a.icon}"></i></span>`;
            // Planets may share an orbit (a.orbit); otherwise each takes the next one out
            const ring = a.orbit ?? nextRing;
            nextRing = Math.max(nextRing, ring + 1);
            if (!orbits[ring]) {
                orbits[ring] = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                orbits[ring].classList.add('solar-orbit');
                svg.appendChild(orbits[ring]);
            }
            const path = orbits[ring];
            const p = { el: b, path, ring, angle: a.angle ?? -90,
                        period: 9 + (i * 2.7) % 6, phase: i * 1.9 };
            planets.push(p);
            // A shared orbit lights up in the colour of whichever planet is hovered
            const lit = on => {
                if (on) path.style.setProperty('--c', `var(--${a.color || 'main'})`);
                path.classList.toggle('lit', on);
            };
            b.addEventListener('mouseenter', () => lit(true));
            b.addEventListener('mouseleave', () => lit(false));
            b.addEventListener('focus', () => lit(true));
            b.addEventListener('blur', () => lit(false));
        }
        b.addEventListener('click', () => runAlphaAction(a.cmd));
        b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); runAlphaAction(a.cmd); } });
        box.appendChild(b);
    });

    // Geometry follows the box's width; orbits are redrawn on resize only
    let W = 0, H = 0;
    const layout = () => {
        W = box.clientWidth;
        if (!W) return;
        // Tall enough for the outermost orbit plus the label above its planet
        H = Math.round(W * (SOLAR.inner + Math.max(orbits.length - 1, 0) * SOLAR.step) + 58);
        box.style.height = `${H}px`;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        // never so small that ↵ and its label stop fitting in the visible half
        const sunR = Math.max(SOLAR.sun * W, 50);
        box.style.setProperty('--sun', `${sunR * 2}px`);
        planets.forEach(p => { p.R = (SOLAR.inner + p.ring * SOLAR.step) * W; });
        orbits.forEach((path, ring) => {
            const R = (SOLAR.inner + ring * SOLAR.step) * W;
            path.setAttribute('d', `M ${W / 2 - R} ${H} A ${R} ${R} 0 0 1 ${W / 2 + R} ${H}`);
        });
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const place = t => {
        planets.forEach(p => {
            const s = still ? 0 : Math.sin(t / p.period * 2 * Math.PI + p.phase);
            const c = still ? 0 : Math.cos(t / (p.period * 0.77) * 2 * Math.PI + p.phase);
            const a = (p.angle + SOLAR.sway * s) * Math.PI / 180;
            const r = p.R + SOLAR.bob * c;
            const x = W / 2 + r * Math.cos(a), y = H + r * Math.sin(a);
            p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
    };

    const tick = now => {
        if (!box.isConnected) return;
        const dash = box.closest('.alpha-dashboard');
        if (dash?.classList.contains('active') && !document.hidden) {
            if (box.clientWidth !== W) layout();
            place(now / 1000);
        }
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(now => { layout(); place(now / 1000); requestAnimationFrame(tick); });
    return box;
}

function syncAlphaThemeUI(themeName) {
    document.querySelectorAll('.alpha-theme-dot').forEach(d => d.classList.toggle('active', d.dataset.theme === themeName));
    const label = document.querySelector('.alpha-theme-name');
    if (label) label.textContent = themeName;
}

function selectAlphaBtn(i) {
    const btns = document.querySelectorAll('#alpha-dashboard .alpha-btn');
    if (!btns.length) return;
    alphaSel = (i + btns.length) % btns.length;
    btns.forEach((b, j) => b.classList.toggle('selected', j === alphaSel));
}

function activateAlphaBtn() {
    const action = (config.alpha?.actions || [])[alphaSel];
    if (action) runAlphaAction(action.cmd);
}

// Unlock once the name has landed, the first line is typed and the fade-ins are
// done, then wait the grace period
function armAlphaReady(dash) {
    clearTimeout(alphaReadyTimer);
    alphaReady = false;
    dash.classList.remove('ready');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    const check = () => {
        const played = reduced || (performance.now() - t0 >= ALPHA_INTRO_MS && AlphaFX.introDone());
        if (!played) {
            alphaReadyTimer = setTimeout(check, 100);
            return;
        }
        alphaReadyTimer = setTimeout(() => {
            alphaReady = true;
            dash.classList.add('ready');
        }, ALPHA_GRACE_MS);
    };
    check();
}

function isAlphaActive() {
    return !!document.getElementById('alpha-dashboard')?.classList.contains('active');
}

function setAlphaMode() {
    state.mode = 'ALPHA';
    el.modeSeg.innerText = 'ALPHA';
    el.modeSeg.className = 'segment mode-alpha';
}

function showAlpha() {
    const ac = config.alpha || {};
    const dash = document.getElementById('alpha-dashboard') || buildAlphaDashboard();

    clearTimeout(alphaHideTimer);
    dash.classList.remove('leaving');
    dash.querySelectorAll('.solar-body.launch').forEach(b => b.classList.remove('launch'));

    const fortunes = ac.fortunes || [];
    const fortune = dash.querySelector('.alpha-fortune');
    if (fortune && fortunes.length) {
        const f = fortunes[Math.floor(Math.random() * fortunes.length)];
        fortune.innerHTML = `&ldquo;${f.quote}&rdquo; <span>&mdash; ${f.author}</span>`;
    }

    dash.style.display = 'flex';
    document.body.classList.add('alpha-open');
    requestAnimationFrame(() => dash.classList.add('active'));
    if (!asciiAnimId) startAlphaAnimation(dash);
    AlphaFX.start(dash, {
        field: ac.animation === 'field' || ac.animation === 'sky',
        backdrop: ac.animation,
        words: alphaWords(),
        lines: [ac.subtitle, ...(ac.taglines || [])].filter(Boolean),
    });

    selectAlphaBtn(0);
    syncAlphaThemeUI(localStorage.getItem('theme') || THEMES[0]);
    setAlphaMode();
    armAlphaReady(dash);
}

function hideAlpha() {
    const dash = document.getElementById('alpha-dashboard');
    if (!dash) return;
    const wasActive = dash.classList.contains('active');
    clearTimeout(alphaReadyTimer);
    alphaReady = false;
    dash.classList.remove('active', 'ready');
    dash.classList.add('leaving');
    document.body.classList.remove('alpha-open');
    stopAsciiAnimation();
    AlphaFX.leave();
    clearTimeout(alphaHideTimer);
    alphaHideTimer = setTimeout(() => {
        dash.style.display = 'none';
        dash.classList.remove('leaving');
    }, 950);
    if (wasActive) revealEditor();
    setMode('NORMAL');
}

// The editor eases in behind the fading dashboard
function revealEditor() {
    const app = document.querySelector('.app-container');
    app.classList.remove('alpha-reveal');
    void app.offsetWidth;
    app.classList.add('alpha-reveal');
    setTimeout(() => app.classList.remove('alpha-reveal'), 1400);
}

window.showAlpha = showAlpha;

function goHome() {
    state.openBuffers = [];
    state.currentFile = null;
    el.output.innerHTML = '';
    el.statusFile.innerText = '[No Name]';
    updateUI();
    showAlpha();
}

window.goHome = goHome;

function initMouseTrackerBar() {
    if (document.getElementById('mouse-track-bar')) return;

    const statusLine = document.querySelector('.status-line');
    if (!statusLine || !statusLine.parentElement) return;

    const bar = document.createElement('div');
    bar.id = 'mouse-track-bar';
    bar.className = 'mouse-track-bar';
    bar.innerHTML = '<span id="mouse-track-indicator" class="mouse-track-indicator"></span>';
    statusLine.parentElement.insertBefore(bar, statusLine);

    const indicator = document.getElementById('mouse-track-indicator');
    if (!indicator) return;

    let currentX = 0;
    let targetX = 0;
    let velocityX = 0;
    let rafId = null;
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

    function setFromClientX(clientX) {
        const rect = bar.getBoundingClientRect();
        targetX = clamp(clientX - rect.left, 0, rect.width);
        if (!currentX) currentX = targetX;
    }

    function onMouseMove(e) {
        setFromClientX(e.clientX);
    }

    let touchStartX = null;
    let touchStartY = null;
    let touchStartedOnBar = false;
    let lastTouchAt = 0;

    function onTouchStart(e) {
        const touch = e.touches && e.touches[0];
        if (!touch) return;
        const rect = bar.getBoundingClientRect();
        touchStartedOnBar = touch.clientY >= rect.top && touch.clientY <= rect.bottom;
        if (!touchStartedOnBar) return;
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        setFromClientX(touch.clientX);
    }

    function onTouchEnd(e) {
        const touch = e.changedTouches && e.changedTouches[0];
        if (!touch || touchStartY === null || touchStartX === null || !touchStartedOnBar) return;
        const movedY = Math.abs(touch.clientY - touchStartY);
        const movedX = Math.abs(touch.clientX - touchStartX);
        if (movedY < 10 && movedX < 10) {
            setFromClientX(touch.clientX);
            pulseIndicator();
            lastTouchAt = Date.now();
        }
        touchStartX = null;
        touchStartY = null;
        touchStartedOnBar = false;
    }

    function onTouchCancel() {
        touchStartX = null;
        touchStartY = null;
        touchStartedOnBar = false;
    }

    function onPointerDown(e) {
        // Ignore synthetic mouse events emitted right after touch on mobile.
        if (Date.now() - lastTouchAt < 700) return;
        setFromClientX(e.clientX);
        pulseIndicator();
    }

    function pulseIndicator() {
        indicator.classList.remove('pulse');
        // Restart CSS keyframe cleanly for rapid consecutive clicks.
        void indicator.offsetWidth;
        indicator.classList.add('pulse');
    }

    function onResize() {
        const rect = bar.getBoundingClientRect();
        targetX = clamp(targetX, 0, rect.width);
        currentX = clamp(currentX, 0, rect.width);
        velocityX = 0;
    }

    function tick() {
        const delta = targetX - currentX;
        velocityX += delta * 0.045;
        velocityX *= 0.72;
        currentX += velocityX;
        indicator.style.left = `${Math.round(currentX)}px`;
        rafId = requestAnimationFrame(tick);
    }

    const rect = bar.getBoundingClientRect();
    currentX = rect.width * 0.5;
    targetX = currentX;
    indicator.style.left = `${Math.round(currentX)}px`;

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onPointerDown, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    window.addEventListener('resize', onResize);
    rafId = requestAnimationFrame(tick);
}

function attachImageListeners() {
    // Card pictures belong to their card: clicking them follows the card instead
    const images = el.output.querySelectorAll('img:not(.card-image)');
    const lb = document.getElementById('lightbox');

    images.forEach(img => {
        img.onclick = (e) => {
            e.stopPropagation();
            lb.innerHTML = '';
            const clone = document.createElement('img');
            clone.src = img.src;
            lb.appendChild(clone);
            lb.style.display = 'flex';
            setTimeout(() => lb.classList.add('active'), 10);
        };
    });
}

async function openFile(filename, force = false) {
    if (state.currentFile === filename && !force) return;
    try {
        const res = await fetchFresh(`${CONTENT_DIR}/${filename}.md`);
        if (!res.ok) throw new Error("File not found");
        let text = await res.text();

        state.currentFile = filename;
        if (!state.openBuffers.includes(filename)) state.openBuffers.push(filename);

        el.output.innerHTML = parseIcons(marked.parse(text));

        el.output.querySelectorAll('a').forEach(a => {
            if (a.href && a.href.startsWith('http')) {
                a.target = '_blank';
            }
        });

        if (window.Prism) window.Prism.highlightAllUnder(el.output);
        enhancePage(filename);
        attachImageListeners();
        updateUI();
        el.scroll.scrollTop = 0;
        if (window.innerWidth < 768) toggleTree(false);

        // if (filename === 'blog') loadBlogCards();

    } catch (e) {
        console.error(e);
        el.output.innerHTML = `<h1 style="color:var(--red)">Error 404: ${filename}.md not found</h1>`;
    }
}

function closeBuffer(filename) {
    state.openBuffers = state.openBuffers.filter(f => f !== filename);
    if (state.openBuffers.length === 0) {
        state.currentFile = null;
        el.output.innerHTML = "";
    } else if (state.currentFile === filename) {
        const fallback = state.openBuffers[state.openBuffers.length - 1];
        if (fallback.startsWith('blog:')) {
            openBlogPost(fallback.replace('blog:', ''));
        } else {
            openFile(fallback);
        }
    }
    updateUI();
}

function updateUI() {
    el.tabContainer.innerHTML = state.openBuffers.map(file => {
        const active = file === state.currentFile ? 'active' : '';
        const isBlog = file.startsWith('blog:');

        if (isBlog) {
            const meta = blogMeta[file] || {};
            const label = meta.title ? (meta.title.length > 25 ? meta.title.slice(0, 25) + '...' : meta.title) : file;
            const slug = meta.slug || file.replace(/^blog:/, '');
            return `
                <div class="tab ${active}" onclick="openBlogPost('${slug}')">
                    <i class="fas fa-pen-nib" style="color: var(--green)"></i> ${label}
                    <span class="tab-close" onclick="closeBufferEvent(event, '${file}')">&times;</span>
                </div>
            `;
        }

        const fileIndex = config.files.indexOf(file);
        const color = fileIndex > -1 ? COLORS[fileIndex % COLORS.length] : 'var(--main)';
        return `
            <div class="tab ${active}" onclick="openFile('${file}')">
                <i class="fas fa-file-code" style="color: ${color}"></i> ${pageName(file)}
                <span class="tab-close" onclick="closeBufferEvent(event, '${file}')">&times;</span>
            </div>
        `;
    }).join('');

    document.querySelectorAll('.file-node').forEach(elem => elem.classList.remove('active'));

    // Note that, although "blog:" is changed to "archive:" in many places, 
    // we still name each individual file within an archive as "blog post".
    // It's just a nomenclature convention, but posts will potentially vary 
    // very much in their content and in their goal.
    if (state.currentFile && !state.currentFile.startsWith('blog:')) {
        document.getElementById(`node-${state.currentFile}`)?.classList.add('active');
    }
    if (state.currentFile) {
        // if (state.currentFile.startsWith('blog:'))
        if (state.currentFile.startsWith('archive:'))
            el.statusFile.innerText = `[archive] ${blogMeta[state.currentFile]?.slug || ''}`;
        else
            el.statusFile.innerText = `${state.currentFile}.md`;
    } else {
        el.statusFile.innerText = '[No Name]';
    }

    requestAnimationFrame(updateTabOverflow);
}

window.closeBufferEvent = (e, filename) => {
    e.stopPropagation();
    closeBuffer(filename);
};

let overflowBuffers = [];

function updateTabOverflow() {
    const container = el.tabContainer;
    const btn = document.getElementById('tab-overflow-btn');
    if (!container || !btn) return;

    const tabs = Array.from(container.querySelectorAll('.tab'));
    tabs.forEach(t => t.style.display = '');
    btn.classList.remove('visible');

    overflowBuffers = [];

    if (container.scrollWidth <= container.clientWidth) {
        const menu = document.getElementById('tab-overflow-menu');
        if (menu) menu.remove();
        return;
    }

    // Show button first so its width is accounted for when measuring
    btn.classList.add('visible');
    for (let i = tabs.length - 1; i >= 1; i--) {
        tabs[i].style.display = 'none';
        overflowBuffers.unshift(state.openBuffers[i]);
        if (container.scrollWidth <= container.clientWidth) break;
    }

    btn.textContent = `+${overflowBuffers.length}`;
}

function buildOverflowItem(file) {
    const item = document.createElement('div');
    const active = file === state.currentFile ? ' active' : '';
    item.className = 'tab-overflow-item' + active;

    const isBlog = file.startsWith('blog:');
    let icon, color, label;

    if (isBlog) {
        const meta = blogMeta[file] || {};
        icon = 'fas fa-pen-nib';
        color = 'var(--green)';
        label = meta.title ? (meta.title.length > 35 ? meta.title.slice(0, 35) + '...' : meta.title) : file;
    } else {
        const fileIndex = config.files.indexOf(file);
        icon = 'fas fa-file-code';
        color = fileIndex > -1 ? COLORS[fileIndex % COLORS.length] : 'var(--main)';
        label = pageName(file);
    }

    const closeSpan = document.createElement('span');
    closeSpan.className = 'tab-close';
    closeSpan.innerHTML = '&times;';
    closeSpan.addEventListener('click', (e) => {
        e.stopPropagation();
        closeBuffer(file);
    });

    const iconEl = document.createElement('i');
    iconEl.className = icon;
    iconEl.style.color = color;

    const labelSpan = document.createElement('span');
    labelSpan.textContent = label;

    item.appendChild(iconEl);
    item.appendChild(labelSpan);
    item.appendChild(closeSpan);

    item.addEventListener('click', () => {
        const menu = document.getElementById('tab-overflow-menu');
        if (menu) menu.remove();
        if (isBlog) openBlogPost(file.replace('blog:', ''));
        else openFile(file);
    });

    return item;
}

function toggleTabOverflow() {
    let menu = document.getElementById('tab-overflow-menu');
    if (menu) { menu.remove(); return; }

    if (overflowBuffers.length === 0) return;

    const btn = document.getElementById('tab-overflow-btn');
    const rect = btn.getBoundingClientRect();

    menu = document.createElement('div');
    menu.id = 'tab-overflow-menu';
    menu.className = 'tab-overflow-menu';
    menu.style.top = rect.bottom + 'px';
    menu.style.right = (window.innerWidth - rect.right) + 'px';

    overflowBuffers.forEach(file => menu.appendChild(buildOverflowItem(file)));

    document.body.appendChild(menu);

    const closeHandler = (e) => {
        if (!menu.contains(e.target) && e.target !== btn) {
            menu.remove();
            document.removeEventListener('click', closeHandler);
        }
    };
    setTimeout(() => document.addEventListener('click', closeHandler), 0);
}

window.toggleTabOverflow = toggleTabOverflow;
window.addEventListener('resize', () => requestAnimationFrame(updateTabOverflow));

window.duckDB = null;
window.duckConn = null;

window.initDuckDB = async function(sys) {
    if (window.duckConn) return;

    sys.print(`<p style="color:var(--yellow)">> Downloading engine...</p>`);

    try {
        const duckdb = await import('https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.28.0/+esm');
        const cdn_base = "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.28.0/dist/";

        const bundles = {
            mvp: {
                mainModule: `${cdn_base}duckdb-mvp.wasm`,
                mainWorker: `${cdn_base}duckdb-browser-mvp.worker.js`,
            },
            eh: {
                mainModule: `${cdn_base}duckdb-eh.wasm`,
                mainWorker: `${cdn_base}duckdb-browser-eh.worker.js`,
            },
        };

        const bundle = await duckdb.selectBundle(bundles);
        const workerUrl = URL.createObjectURL(
            new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' })
        );

        const worker = new Worker(workerUrl);
        const logger = new duckdb.ConsoleLogger();
        const db = new duckdb.AsyncDuckDB(logger, worker);

        await db.instantiate(bundle.mainModule, bundle.pthreadWorker);

        window.duckDB = db;
        window.duckConn = await db.connect();

        sys.print(`<p style="color:var(--main)">> Ingesting site pages...</p>`);

        await window.duckConn.query(`
            CREATE TABLE pages (
                filename VARCHAR,
                word_count INTEGER,
                content VARCHAR
            );
        `);

        const inserts = config.files.map(async (file) => {
            try {
                const res = await fetchFresh(`${CONTENT_DIR}/${file}.md`);
                if (!res.ok) return;
                const text = await res.text();

                const safeContent = text.replace(/'/g, "''").replace(/\n/g, " ");
                const wordCount = text.split(/\s+/).length;

                await window.duckConn.query(`
                    INSERT INTO pages VALUES ('${file}.md', ${wordCount}, '${safeContent}');
                `);
            } catch (e) {
                console.warn(`Skipped ${file}`, e);
            }
        });

        await Promise.all(inserts);
        window.showToast("DuckDB ready", "success");
    } catch (e) {
        console.error(e);
        sys.print(`<p style="color:var(--red)">Database error: ${e.message}</p>`);
    }
};


let telescopeState = null;

function fuzzyMatch(query, text) {
    let qi = 0;
    for (let ti = 0; ti < text.length && qi < query.length; ti++) {
        if (text[ti] === query[qi]) qi++;
    }
    return qi === query.length;
}

function highlightFuzzy(text, query) {
    if (!query) return text;
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase().trim();
    let result = '';
    let qi = 0;
    for (let i = 0; i < text.length; i++) {
        if (qi < lowerQuery.length && lowerText[i] === lowerQuery[qi]) {
            result += `<span class="telescope-match">${text[i]}</span>`;
            qi++;
        } else {
            result += text[i];
        }
    }
    return result;
}

function buildTelescopeItems() {
    const items = [];

    config.files.forEach((file, index) => {
        const color = COLORS[index % COLORS.length];
        items.push({
            section: 'Files',
            label: `${file}.md`,
            icon: 'fab fa-markdown',
            iconColor: color,
            desc: '',
            searchText: file,
            action: () => openFile(file)
        });
    });

    for (const [key, cmd] of Object.entries(customCommands)) {
        if (cmd.easterEgg) continue;

        items.push({
            section: 'Commands',
            label: `:${key}`,
            icon: 'fas fa-terminal',
            iconColor: 'var(--cyan)',
            desc: cmd.desc,
            searchText: `${key} ${cmd.desc}`,
            action: () => executeCmd(`:${key}`)
        });
    }

    config.links.forEach(link => {
        items.push({
            section: 'Links',
            label: link.label,
            icon: link.icon,
            iconColor: 'var(--purple)',
            desc: link.url,
            searchText: `${link.label} ${link.url}`,
            action: () => window.open(link.url, '_blank')
        });
    });

    return items;
}

function openTelescope() {
    if (state.mode === 'TELESCOPE') return;
    // From the dashboard, telescope opens on top of it; Escape goes back there
    telescopeFromAlpha = state.mode === 'ALPHA';

    state.mode = 'TELESCOPE';
    el.modeSeg.innerText = 'TELESCOPE';
    el.modeSeg.className = 'segment mode-telescope';

    const items = buildTelescopeItems();

    let overlay = document.getElementById('telescope-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'telescope-overlay';
        overlay.className = 'telescope-overlay';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeTelescope();
        });
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = '';

    const panel = document.createElement('div');
    panel.className = 'telescope-panel';

    const header = document.createElement('div');
    header.className = 'telescope-header';

    const icon = document.createElement('span');
    icon.className = 'telescope-icon';
    icon.innerHTML = '<i class="fas fa-search"></i> Telescope';
    header.appendChild(icon);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'telescope-input';
    input.placeholder = 'Search files, commands, links...';
    input.autocomplete = 'off';
    input.spellcheck = false;
    header.appendChild(input);

    const results = document.createElement('div');
    results.className = 'telescope-results';

    panel.appendChild(header);
    panel.appendChild(results);
    overlay.appendChild(panel);

    let selectedIndex = 0;
    let filteredItems = [...items];

    function render() {
        results.innerHTML = '';
        if (filteredItems.length === 0) {
            results.innerHTML = '<div class="telescope-empty">No results found</div>';
            return;
        }

        let currentSection = '';
        filteredItems.forEach((item, i) => {
            if (item.section !== currentSection) {
                currentSection = item.section;
                const sectionEl = document.createElement('div');
                sectionEl.className = 'telescope-section';
                sectionEl.textContent = currentSection;
                results.appendChild(sectionEl);
            }

            const row = document.createElement('div');
            row.className = 'telescope-row' + (i === selectedIndex ? ' selected' : '');

            const highlighted = input.value ? highlightFuzzy(item.label, input.value) : item.label;
            const descHtml = item.desc ? `<span class="telescope-desc">${item.desc}</span>` : '';
            row.innerHTML = `<i class="${item.icon}" style="color: ${item.iconColor}; width: 18px; text-align: center;"></i>
                <span>${highlighted}</span>${descHtml}`;

            row.addEventListener('click', (e) => {
                e.stopPropagation();
                runTelescopeItem(item);
            });
            let rowTouchY;
            row.addEventListener('touchstart', (e) => { rowTouchY = e.touches[0].clientY; }, { passive: true });
            row.addEventListener('touchend', (e) => {
                if (Math.abs(e.changedTouches[0].clientY - rowTouchY) < 10) {
                    e.preventDefault();
                    runTelescopeItem(item);
                }
            });
            results.appendChild(row);
        });

        const selectedRow = results.querySelector('.telescope-row.selected');
        if (selectedRow) selectedRow.scrollIntoView({ block: 'nearest' });
    }

    function search(query) {
        query = query.toLowerCase().trim();
        if (!query) {
            filteredItems = [...items];
        } else {
            filteredItems = items.filter(item => fuzzyMatch(query, item.searchText.toLowerCase()));
        }
        selectedIndex = 0;
        render();
    }

    input.addEventListener('input', () => search(input.value));

    telescopeState = {
        get selectedIndex() { return selectedIndex; },
        set selectedIndex(v) { selectedIndex = v; },
        get filteredItems() { return filteredItems; },
        render
    };

    overlay.style.display = 'flex';
    requestAnimationFrame(() => overlay.classList.add('active'));

    render();
    setTimeout(() => input.focus(), 50);
}

function closeTelescope() {
    const overlay = document.getElementById('telescope-overlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    setTimeout(() => { overlay.style.display = 'none'; }, 200);
    telescopeState = null;
    if (telescopeFromAlpha && isAlphaActive()) {
        document.activeElement?.blur();
        setAlphaMode();
    } else {
        setMode('NORMAL');
    }
    telescopeFromAlpha = false;
}

function runTelescopeItem(item) {
    const fromAlpha = telescopeFromAlpha;
    closeTelescope();
    if (fromAlpha) hideAlpha();
    item.action();
}

function telescopeNav(delta) {
    if (!telescopeState || telescopeState.filteredItems.length === 0) return;
    telescopeState.selectedIndex = Math.max(0,
        Math.min(telescopeState.filteredItems.length - 1,
            telescopeState.selectedIndex + delta));
    telescopeState.render();
}

function telescopeSelect() {
    if (!telescopeState || telescopeState.filteredItems.length === 0) return;
    runTelescopeItem(telescopeState.filteredItems[telescopeState.selectedIndex]);
}

window.openTelescope = openTelescope;

function setMode(mode) {
    state.mode = mode;
    el.modeSeg.innerText = mode;
    el.modeSeg.className = mode === 'COMMAND' ? 'segment mode-command' : 'segment mode-normal';
    if (mode === 'COMMAND') {
        el.cmdDisplay.style.display = 'none';
        el.cmdInput.style.display = 'block';
        el.cmdInput.value = ':';
        el.cmdInput.focus();
    } else {
        el.cmdDisplay.style.display = 'block';
        el.cmdInput.style.display = 'none';
        el.scroll.focus();
    }
}

function executeCmd(val) {
    const raw = val.replace(':', '').trim();
    const parts = raw.split(' ');
    const cmd = parts[0];
    const args = parts.slice(1);

    if (typeof gtag === 'function') {
        gtag('event', 'command_execute', { 'command_name': cmd });
    }

    if (config.files.includes(cmd)) {
        openFile(cmd);
    } else if (customCommands && customCommands[cmd]) {
        const sys = {
            openFile: openFile,
            closeBuffer: () => closeBuffer(state.currentFile),
            print: (html) => {
                state.currentFile = null;
                el.output.innerHTML = html;
                el.statusFile.innerText = '[cmd out]';
                document.querySelectorAll('.file-node').forEach(elem => elem.classList.remove('active'));
            },
            alert: (msg) => showToast(msg, 'info'),
            error: (msg) => showToast(msg, 'error'),
            success: (msg) => showToast(msg, 'success')
        };
        customCommands[cmd].fn(args, sys);
    } else {
        showToast('Not an editor command', 'error');

        if (typeof gtag === 'function') {
            gtag('event', 'command_error', { 'invalid_input': cmd });
        }
    }

    setMode('NORMAL');
}

function toggleTree(force) {
    const isOpen = typeof force === 'boolean' ? force : !el.tree.classList.contains('open');
    el.tree.classList.toggle('open', isOpen);

    let backdrop = document.getElementById('tree-backdrop');
    if (isOpen) {
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'tree-backdrop';
            backdrop.className = 'tree-backdrop';
            backdrop.addEventListener('click', () => toggleTree(false));
            let backdropTouchY;
            backdrop.addEventListener('touchstart', (e) => { backdropTouchY = e.touches[0].clientY; }, { passive: true });
            backdrop.addEventListener('touchend', (e) => {
                if (Math.abs(e.changedTouches[0].clientY - backdropTouchY) < 10) {
                    e.preventDefault();
                    toggleTree(false);
                }
            });
            document.querySelector('.app-container').appendChild(backdrop);
        }
        backdrop.style.display = 'block';
    } else if (backdrop) {
        backdrop.style.display = 'none';
    }
}

const mobileCmdInput = document.getElementById('mobile-cmd-input');
const mobileCmdBtn = document.getElementById('mobile-cmd-btn');

function triggerMobileCmd() {
    const val = mobileCmdInput.value.toLowerCase();
    if (val.trim() !== '') {
        executeCmd(val);
        mobileCmdInput.value = '';
        mobileCmdInput.blur();
        toggleTree(false);
    }
}

if (mobileCmdInput && mobileCmdBtn) {
    mobileCmdInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') triggerMobileCmd();
    });

    mobileCmdBtn.addEventListener('click', (e) => {
        e.preventDefault();
        triggerMobileCmd();
    });

    mobileCmdBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        triggerMobileCmd();
    });
}

function updateClock() {
    const clock = document.getElementById('clock-widget');
    if (clock) {
        const now = new Date();
        clock.innerText = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
}
setInterval(updateClock, 1000);
updateClock();

const gitBranch = document.getElementById('git-branch');
if (gitBranch) {
    gitBranch.addEventListener('click', () => {
        if (config.repo?.url) window.open(config.repo.url, '_blank');
    });
}

document.addEventListener('keydown', e => {
    if (state.mode === 'ALPHA') {
        const key = e.key.toLowerCase();
        if (e.ctrlKey && key === 'p') { e.preventDefault(); if (alphaReady) openTelescope(); return; }
        // Leave browser shortcuts (reload, zoom, devtools...) alone
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (key === 'shift' || key === 'control' || key === 'alt' || key === 'meta') return;
        // Nothing happens until the intro has played out
        if (!alphaReady) return;
        if (key === ':') { hideAlpha(); setMode('COMMAND'); return; }
        // Enter always means the sun; every planet has its own letter
        if (key === 'enter') { activateAlphaBtn(); return; }
        if (alphaKeyMap[key]) { alphaKeyMap[key](); return; }
        // Any other key does nothing: the way in is the Enter button
        return;
    }

    if (state.mode === 'TELESCOPE') {
        if (e.key === 'Escape') { e.preventDefault(); closeTelescope(); return; }
        if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { e.preventDefault(); telescopeNav(1); return; }
        if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { e.preventDefault(); telescopeNav(-1); return; }
        if (e.key === 'Enter') { e.preventDefault(); telescopeSelect(); return; }
        return;
    }

    if (state.mode === 'COMMAND') {
        if (e.key === 'Enter') executeCmd(el.cmdInput.value);
        if (e.key === 'Escape') setMode('NORMAL');
        return;
    }

    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;

    if (e.key === 'j') el.scroll.scrollBy({ top: 50, behavior: 'smooth' });
    if (e.key === 'k') el.scroll.scrollBy({ top: -50, behavior: 'smooth' });
    if (e.key === ':') { e.preventDefault(); setMode('COMMAND'); }
    if (e.key === '/' || (e.ctrlKey && e.key === 'p')) { e.preventDefault(); openTelescope(); }
});

el.scroll.addEventListener('scroll', () => {
    const pct = Math.round((el.scroll.scrollTop / (el.scroll.scrollHeight - el.scroll.clientHeight)) * 100);
    document.getElementById('status-percent').innerText = isNaN(pct) ? 'TOP' : `${pct}%`;
});

const blogMeta = {};

// ---------- res/: posts, articles and projects ----------
// Every item is one markdown file in res/<kind>/ with the same header (see
// res/README.md); `make res` collects the headers into res/<kind>/index.json.
// A page lists a kind by holding an empty
//   <div data-list="articles" data-type="journal" data-empty="..."></div>
// which renderLists() fills with cards.
const RES_DIR = 'res';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function loadIndex(kind) {
    const res = await fetchFresh(`${RES_DIR}/${kind}/index.json`);
    if (!res.ok) throw new Error(`Could not load ${kind}`);
    return res.json();
}

const tagRow = item => (item.tags || []).length
    ? `<p class="card-tags">${item.tags.map(t => `<code class="card-tag">${esc(t)}</code>`).join(' ')}</p>` : '';

// The buttons under an article: "Download" for a pdf of your own, "View online"
// for a page elsewhere (the publisher, a DOI, the journal); either, both or none
function articleActions(item) {
    const buttons = [];
    if (item.pdf) buttons.push(`<a class="pub-download" href="${esc(item.pdf)}" download><i class="fas fa-file-arrow-down"></i> Download</a>`);
    if (item.link) buttons.push(`<a class="pub-download" href="${esc(item.link)}" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square"></i> ${esc(item.link_label || 'View online')}</a>`);
    return buttons.length ? `<p class="pub-actions">${buttons.join(' ')}</p>` : '';
}

// Articles and teaching: a card with title, an optional status badge (e.g.
// "Under review"), subtitle, description and the buttons above
function articleCard(item) {
    return `
        <div class="pub-card">
            <h3>${esc(item.title)}${item.status ? ` <span class="card-status">${esc(item.status)}</span>` : ''}</h3>
            ${item.subtitle ? `<p class="card-sub"><em>${esc(item.subtitle)}</em></p>` : ''}
            ${item.description ? `<p>${esc(item.description)}</p>` : ''}
            ${tagRow(item)}
            ${articleActions(item)}
        </div>`;
}

// Posts and projects: a clickable card with an optional cover picture
function itemCard(kind, item) {
    const target = item.link || `${kind}/${item.slug}`;
    return `
        <div class="project-card clickable" role="link" tabindex="0" data-target="${esc(target)}">
            ${item.image ? `<img class="card-image" src="${esc(item.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
            <h3>${esc(item.title)}</h3>
            ${(item.subtitle || item.date) ? `<p class="card-sub"><em>${esc(item.subtitle || item.date)}</em></p>` : ''}
            ${item.description ? `<p>${esc(item.description)}</p>` : ''}
            ${tagRow(item)}
        </div>`;
}

async function renderLists() {
    for (const box of el.output.querySelectorAll('[data-list]')) {
        const kind = box.dataset.list;
        try {
            let items = await loadIndex(kind);
            if (box.dataset.type) items = items.filter(i => (i.type || '').toLowerCase() === box.dataset.type.toLowerCase());
            if (!items.length) {
                box.innerHTML = `<p class="list-empty">${esc(box.dataset.empty || 'Nothing here yet.')}</p>`;
                continue;
            }
            // Articles and teaching are plain cards; posts and projects open a page
            if (kind === 'articles' || kind === 'teaching') {
                box.className = 'pub-list';
                box.innerHTML = items.map(articleCard).join('');
            } else {
                box.className = 'project-grid';
                box.innerHTML = items.map(i => itemCard(kind, i)).join('');
                box.querySelectorAll('.project-card').forEach(card => {
                    const go = () => followLink(card.dataset.target);
                    card.addEventListener('click', go);
                    card.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
                });
            }
        } catch (err) {
            console.error(err);
            box.innerHTML = `<p class="list-empty">Could not load the list.</p>`;
        }
    }
}

// ---------- Page enhancer ----------
// Pages stay plain markdown; after rendering, a link to post:<slug> or
// project:<slug> opens that page, and the [data-list] boxes are filled.

// Where a card or a link goes: post:<slug>, project:<slug>, posts/<slug>,
// projects/<slug>, a web address, a :command or another page
function followLink(href) {
    if (href.startsWith('post:')) openBlogPost(`posts/${href.slice(5)}`);
    else if (href.startsWith('project:')) openBlogPost(`projects/${href.slice(8)}`);
    else if (/^https?:/.test(href)) window.open(href, '_blank', 'noopener');
    else if (href.startsWith(':')) executeCmd(href);
    else if (/^(posts|projects)\//.test(href)) openBlogPost(href);
    else openFile(href.replace(/\.md$/, ''));
}

// The first real paragraph of each section opens with a large initial. Only
// top-level paragraphs after a heading that run to two lines or more get one,
// so greetings, one-liners and the text inside cards are left alone.
function markDropCaps() {
    const lh = parseFloat(getComputedStyle(el.output).lineHeight) || 30;
    let wantDrop = false;
    [...el.output.children].forEach(node => {
        if (/^H[12]$/.test(node.tagName)) wantDrop = true;
        else if (wantDrop && node.tagName === 'P' && node.offsetHeight >= lh * 1.8
                 && /^\p{L}/u.test(node.textContent.trim())) {
            node.classList.add('drop');
            wantDrop = false;
        }
        // A list, code block or picture opens the section: no initial after it
        else if (node.tagName !== 'P') wantDrop = false;
    });
}

function enhancePage(page) {
    el.output.dataset.page = page;

    el.output.querySelectorAll('a[href^="post:"], a[href^="project:"]').forEach(a => {
        a.addEventListener('click', e => { e.preventDefault(); followLink(a.getAttribute('href')); });
    });

    markDropCaps();
    renderLists();
}

// Opens one item of res/ as its own page: id is "posts/<slug>" or
// "projects/<slug>" (a bare slug means a post)
async function openBlogPost(id) {
    if (!id.includes('/')) id = `posts/${id}`;
    const bufferName = `blog:${id}`;
    if (state.currentFile === bufferName) return;

    try {
        const res = await fetchFresh(`${RES_DIR}/${id}.md`);
        if (!res.ok) throw new Error('Page not found');
        const raw = await res.text();

        const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
        const slug = id.split('/').pop();
        let title = slug, content = raw;
        if (fmMatch) {
            const fmBlock = fmMatch[1];
            content = fmMatch[2];
            const titleMatch = fmBlock.match(/^title:\s*(.+)/m);
            if (titleMatch) title = titleMatch[1].trim().replace(/^['"]|['"]$/g, '');
        }

        blogMeta[bufferName] = { slug: id, title };

        const fullMarkdown = `# ${title}\n\n${content}`;

        state.currentFile = bufferName;
        if (!state.openBuffers.includes(bufferName)) state.openBuffers.push(bufferName);

        el.output.innerHTML = parseIcons(marked.parse(fullMarkdown));
        enhancePage('post');

        el.output.querySelectorAll('a').forEach(a => {
            if (a.href && a.href.startsWith('http')) a.target = '_blank';
        });

        if (window.Prism) window.Prism.highlightAllUnder(el.output);
        attachImageListeners();
        updateUI();
        el.scroll.scrollTop = 0;
        if (window.innerWidth < 768) toggleTree(false);
    } catch (e) {
        console.error(e);
        el.output.innerHTML = `<h1 style="color:var(--red)">Error: Could not load this page</h1>`;
    }
}

window.openBlogPost = openBlogPost;

window.openFile = openFile;
window.toggleTree = toggleTree;
