# pyroporo.github.io

Ricky Wen's portfolio, built as a magic tome: draw a symbol to turn the page.
Plain HTML, CSS and JavaScript with no build step.

| Draw | Page |
| --- | --- |
| Circle | Home |
| Triangle | Projects |
| Chevron pointing up `^` | Experience |
| Zigzag | Toolkit |
| Spiral | Contact |
| Chevron pointing right `>` | Next page |
| Chevron pointing left `<` | Previous page |

The links at the foot of each page and the arrow keys also turn pages, one at a time.

- `index.html`: all the content. Each `<section class="spread">` is a left page (`verso`) and a right page (`recto`)
- `css/style.css`: colours are the variables at the top
- `js/gesture.js`: recognises the drawn symbols
- `js/magic.js`: cursor trail, drawing, sparks and drifting stars
- `js/book.js`: page turning and click-to-play embeds
- `tools/tome-art.py`: draws the book, magic circle and spot illustrations. Run `python tools/tome-art.py .` to regenerate them

Preview locally with `python -m http.server` and open http://localhost:8000.
Opening the file directly works too, but YouTube refuses to play embeds that way.

Fonts (Grenze Gotisch and Alegreya Sans) are self-hosted under the SIL Open Font License.
