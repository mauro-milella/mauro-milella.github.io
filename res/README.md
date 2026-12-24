# res/: the content of the site

- `content/`: the six pages, one markdown file each
- `posts/`, `articles/`, `projects/`, `teaching/`: one markdown file per entry, listed on
  Archive, Publications, Projects and Teaching
- `images/`, `cv/`, `games/`: pictures, the CV and the browser games
- `papers/`: PDFs of the articles, if there are any (create the folder when you need it)

After adding, editing or removing an entry, run

    make res

which rebuilds the `index.json` of each folder. Commit it together with your files.

## An entry

The file name, without `.md`, is its address: `projects/my-project.md` opens at
`#/projects/my-project`. The file starts with a header; only `title` is required.

```
---
title: The title
date: 2026-01-15
subtitle: Authors · Venue · Year
description: What you read when you unfold the entry.
image: res/images/picture.webp
type: journal
status: Accepted
pdf: res/papers/file-name.pdf
link: https://example.org
link_label: Read on ScienceDirect
---

The rest is the page of the post or project.
```

| Field | Used by | What it does |
|---|---|---|
| `title` | all | The title |
| `date` | all | Sorts the entries, newest first. The year is shown, except in Teaching |
| `subtitle` | all | The grey line under the title |
| `description` | all | The text inside the fold. Not shown if it starts with "todo" |
| `image` | posts, projects | A picture inside the fold |
| `type` | articles, teaching | The section: `journal` or `conference`, `teaching` or `mentoring` |
| `status` | all | A short note after the subtitle, such as `Accepted` |
| `pdf` | articles, teaching | A "PDF" link |
| `link` | all | A link to another site. For posts and projects it replaces their own page |
| `link_label` | articles, teaching | The words of that link |

`tags` are kept in the lists but not shown.

To link to an entry from any page, write `[text](post:name)` or `[text](project:name)`.
