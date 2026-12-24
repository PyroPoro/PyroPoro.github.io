# pyroporo.github.io

Ricky Wen's portfolio, built as a magic tome: draw a symbol to turn the page.
Plain HTML, CSS and JavaScript with no build step.

On a computer the tome lies on a table in a 3D library, made with Three.js. Phones, browsers without
WebGL 2 and people who prefer reduced motion get the flat book, which you can also see by adding `?2d`.

| Draw | Page |
| --- | --- |
| Circle | Home |
| Triangle | Projects |
| Chevron pointing up `^` | Experience |
| Zigzag | Toolkit |
| Spiral | Contact |
| Chevron pointing right `>` | Next page |
| Chevron pointing left `<` | Previous page |
| Chevron pointing down `v` | Close the tome and return to the library (3D only) |

The links at the foot of each page and the arrow keys also turn pages, one at a time.

- `index.html`: all the content. Each `<section class="spread">` is a left page (`verso`) and a right page (`recto`)
- `css/style.css`: colours are the variables at the top
- `js/gesture.js`: recognises the drawn symbols
- `js/magic.js`: the orb cursor and its trail, drawing, sparks and drifting stars
- `js/book.js`: page turning and click-to-play embeds
- `tools/tome-art.py`: draws the book, magic circle and spot illustrations. Run `python tools/tome-art.py .` to regenerate them

The 3D library, in `js/scene/`. Every model and texture is made in code:

- `main.js`: the library view and opening shot, lighting, page turning, and lining the real page up with the paper
- `tome.js`: the book, its bending pages and the bookmark tabs
- `library.js`: the room, shelves, table and everything on it
- `toys.js`: how the things on the table react when the mouse passes over them
- `circle.js`, `sparkles.js`, `lens.js`, `paint.js`: the magic circle, stars, depth of field, and the inked look

**After changing any page's text or styling, reprint the 3D pages** (they are pictures in `assets/pages/`):

    npm install --no-save puppeteer-core
    node tools/render-pages.mjs

Preview locally with `python -m http.server` and open http://localhost:8000.
Opening the file directly shows the flat book, and YouTube refuses to play embeds that way.

Fonts (Grenze Gotisch and Alegreya Sans) are self-hosted under the SIL Open Font License.
