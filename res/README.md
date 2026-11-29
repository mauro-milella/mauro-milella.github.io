# res/: posts, articles, projects, teaching and files

Every post, article, project and teaching entry is one markdown file in its folder:

- `res/posts/`: things you write; they appear as cards on the **Archive** page
- `res/articles/`: your papers; they appear on the **Publications** page
- `res/projects/`: your academic projects; they appear on the **Projects** page
- `res/teaching/`: courses and students; they appear on the **Teaching** page
- `res/papers/`: the PDFs of your articles, for the Download buttons
- `res/cv/cv.pdf`: your CV, for the "Download CV" button and the `:cv` command
- `res/images/`: pictures for cards and pages (write `res/images/name.png`)
- `res/content/`: the site's own pages (About, Publications, Teaching, Projects, Archive)
- `res/games/`: browser games, reachable at `res/games/<name>/`

The file name (without `.md`) is the item's short name, e.g.
`res/projects/my-project.md` is `my-project`.

After adding, editing or removing a file, run

    make res

which rebuilds the `index.json` list in each folder. Commit those lists
together with your files.

## The header (the same for every file)

Copy this at the top of the file and fill in what you need; delete the
lines you do not use.

```
---
title: The title on the card and on the page
date: 2026-01-15
subtitle: Authors · Venue · Year
description: One or two sentences shown on the card.
image: res/images/picture.png
tags: [first tag, second tag]
type: journal
status: Under review
pdf: res/papers/file-name.pdf
link: https://example.org
link_label: View online
---

Everything below the header is the item's own page.
```

| Field | Used by | What it does |
|---|---|---|
| `title` | all (required) | Title of the card and of the page |
| `date` | all | Orders the cards, newest first; posts show it under the title when there is no subtitle |
| `subtitle` | all | Grey line under the title (articles: authors, venue, year; teaching: role, place, year) |
| `description` | all | The text on the card |
| `image` | posts, projects | Cover picture at the top of the card (optional) |
| `tags` | all | Small tags at the bottom of the card |
| `type` | articles, teaching | The section it appears in: `journal` or `conference` for articles, `teaching` or `mentoring` for teaching |
| `status` | articles, teaching | Optional small badge next to the title, e.g. `Under review` or `Accepted` |
| `pdf` | articles | Your own PDF, behind a Download button (put PDFs in `res/papers/`) |
| `link` | all | Articles: a web page (publisher, DOI, journal) behind a "View online" button. Posts and projects: where the card goes instead of this file's own page (a web address, or `project:name` / `post:name`) |
| `link_label` | articles | Optional text for that button instead of "View online", e.g. `Journal page` |

For articles and teaching only the card is shown, so their body can stay empty.
An article can have a `pdf`, a `link`, both, or neither (then it has no button).
To link from any page to an item, write `[text](post:name)` or `[text](project:name)`.
