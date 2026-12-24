// Fetches the markdown in res/ and turns it into HTML.

const shelf = new Map();
function read(url) {
  if (!shelf.has(url)) {
    const got = fetch(url).then(r => { if (!r.ok) throw Object.assign(new Error(`${r.status} ${url}`), { missing: r.status === 404 }); return r.text(); });
    got.catch(() => shelf.delete(url));
    shelf.set(url, got);
  }
  return shelf.get(url);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function inline(s) {
  const code = [];
  return s
    .replace(/:fa[a-z]* fa-[\w-]+:\s*/g, '') // the icon font of the old site
    .replace(/`([^`]+)`/g, (_, c) => `\u0001${code.push(esc(c)) - 1}\u0001`)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(\S(?:.*?\S)?)\*/g, '<em>$1</em>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/\u0001(\d+)\u0001/g, (_, i) => `<code>${code[i]}</code>`);
}

// The everyday subset of markdown: headings, lists, quotes, code, images, raw HTML
function markdown(src) {
  const lines = src.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const starts = /^(#{1,6}\s|```|>|\s*[-*]\s|\s*\d+\.\s|---+\s*$|<(div|p|ul|ol|table|figure|section|iframe|video)\b)/;
  let out = '', i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('```')) {
      const body = [];
      while (++i < lines.length && !lines[i].startsWith('```')) body.push(lines[i]);
      i++;
      out += `<pre><code>${esc(body.join('\n'))}</code></pre>`;
    } else if ((m = line.match(/^(#{1,6})\s+(.*)/))) {
      const text = inline(m[2]);
      out += `<h${m[1].length}>${text.charAt(0).toUpperCase() + text.slice(1)}</h${m[1].length}>`;
      i++;
    } else if (/^---+\s*$/.test(line)) {
      out += '<hr>'; i++;
    } else if (line.startsWith('>')) {
      const body = [];
      while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''));
      out += `<blockquote>${markdown(body.join('\n'))}</blockquote>`;
    } else if ((m = line.match(/^\s*([-*]|\d+\.)\s/))) {
      const tag = /\d/.test(m[1]) ? 'ol' : 'ul', items = [];
      while (i < lines.length && lines[i].trim()) {
        const item = lines[i++].match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
        if (item) items.push(item[1]); else items[items.length - 1] += ' ' + lines[i - 1].trim();
      }
      out += `<${tag}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${tag}>`;
    } else if (/^<(div|p|ul|ol|table|figure|section|iframe|video)\b/.test(line)) {
      while (i < lines.length && lines[i].trim()) out += lines[i++] + '\n';
    } else {
      const body = [line]; i++;
      while (i < lines.length && lines[i].trim() && !starts.test(lines[i])) body.push(lines[i++]);
      out += `<p>${inline(body.join('\n'))}</p>`;
    }
  }
  return out;
}

function entry(kind, item) {
  const own = kind === 'posts' || kind === 'projects';
  const year = kind === 'teaching' ? '' : (item.date || '').slice(0, 4);
  const href = item.link || (own ? `#/${kind}/${item.slug}` : '');
  let sub = item.subtitle || '';
  if (year) sub = sub.replace(new RegExp(` · ${year}$`), '');
  const todo = /^todo\b/i.test(item.description || ''); // unfinished notes stay in the file
  // Links stay in sight, below the entry, whether it is folded or not
  const label = url => /\.pdf$/i.test(url) ? 'PDF' : 'Read the paper';
  const link = (url, text) => `<a href="${esc(url)}" aria-label="${esc(`${text}: ${item.title}`)}">${esc(text)}</a>`;
  const links = own ? link(href, kind === 'posts' ? 'Read the post' : 'Open the project')
    : (item.pdf ? link(item.pdf, 'PDF') : '') + (item.link ? link(item.link, item.link_label || label(item.link)) : '');
  const more =
    (item.description && !todo ? `<p>${esc(item.description)}</p>` : '') +
    (item.image && own ? `<img src="${esc(item.image)}" alt="" loading="lazy">` : '');
  const head = `${year ? `<span class="year">${year}</span>` : ''}<div class="head"><h3>${esc(item.title)}</h3>` +
    (sub || item.status ? `<p class="sub">${esc(sub).replace('M. Milella', '<b>M. Milella</b>')}${item.status ? ` <span class="status">${esc(item.status)}</span>` : ''}</p>` : '') + '</div>';
  // Nothing more to say: a plain row, with nothing to unfold
  return `<li class="entry${year ? ' dated' : ''}">` +
    (more ? `<details><summary>${head}</summary><div class="more">${more}</div></details>` : `<div class="plain">${head}</div>`) +
    (links ? `<p class="links">${links}</p>` : '') + '</li>';
}

// One button to unfold or fold every entry of a page
function foldAll(box) {
  const all = [...box.querySelectorAll('.entry details')];
  if (all.length < 2) return;
  const button = document.createElement('button');
  const label = () => { button.textContent = all.every(d => d.open) ? 'Fold all' : 'Unfold all'; };
  button.type = 'button'; button.className = 'fold-all'; label();
  button.addEventListener('click', () => { const to = !all.every(d => d.open); all.forEach(d => { d.open = to; }); });
  all.forEach(d => d.addEventListener('toggle', label));
  box.prepend(button);
}

// Everything a page needs, asked for ahead of time
async function preload(page) {
  const lists = [...(await read(`res/content/${page}.md`)).matchAll(/data-list="(\w+)"/g)];
  await Promise.all(lists.map(([, list]) => read(`res/${list}/index.json`)));
}

async function fillLists(box) {
  await Promise.all([...box.querySelectorAll('[data-list]')].map(async slot => {
    const { list, type, empty } = slot.dataset;
    const items = JSON.parse(await read(`res/${list}/index.json`))
      .filter(i => !type || (i.type || '').toLowerCase() === type);
    slot.innerHTML = items.length ? `<ul class="entries">${items.map(i => entry(list, i)).join('')}</ul>` : `<p>${esc(empty || 'Nothing here yet.')}</p>`;
  }));
}

function mendLinks(box) {
  box.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href').replace(/^post:/, '#/posts/').replace(/^project:/, '#/projects/');
    a.setAttribute('href', href);
    if (/^(https?:|res\/)/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
  });
}

