# The adventure

My website as a short walk: a landing page, a path, a signpost, six places.
Plain HTML, CSS and JavaScript, no dependencies and no requests to other sites.

    make run    # then open http://localhost:8000
    make res    # rebuild the lists after adding a .md file in res/

- `world.js`: the places, with their names and colours. Start here.
- `ink.js`: the pen (wobbly lines, hatching) and every drawing.
- `adventure.js`: the path, the signpost and moving between pages.
- `read.js`: a small markdown renderer. No tables, no nested lists.
- `style.css`: layout and animations.
- `res/`: the content, as markdown files (see `res/README.md`), and the games.

Fonts, both under the SIL Open Font License (see `fonts/`): Alegreya, and a
subset of IM Fell Double Pica.
