// --------------------------------------------------------------
// JUSTIFY: even, readable justified text for my body text (.t-body: the bio
// and the project descriptions).
//
// Why not just CSS text-align: justify? My text columns are narrow (about 20
// letters), so a line only has 2 or 3 words. The browser fills each line as
// full as it can and then stretches the few gaps between the words, which
// leaves big holes on some lines. This file does what book typesetting does:
//
//   1. It chooses the line breaks for the whole paragraph at once, so the
//      leftover space is spread evenly over all the lines, instead of some lines
//      being full and others very short. (A small version of the "Knuth-Plass"
//      method. My font is monospaced, every letter is exactly as wide as the
//      next, so a line's width is simply its number of letters.)
//   2. It fills every line to both edges, but not only with wider gaps between
//      words: part of the leftover space goes in between the letters (a tiny
//      bit more letter spacing on that line). How much goes to the letters is
//      --body-justify-letters in tokens.css (0.5 = half to the letters, half to
//      the word gaps).
//   3. The last line of a paragraph stays left-aligned, like in a book.
//
// It only works on text that's set to justify (--body-align: justify). With
// left, center or right it puts the plain text back.
// Each line becomes its own <span>, so screen readers and Google still read
// the same text.
// --------------------------------------------------------------

const original = new WeakMap(); // element -> its plain text (a WeakMap forgets elements that are removed)

// Chooses where the lines break in one paragraph. words = list of words,
// max = how many letters fit on a line. Returns a list of lines (lists of words).
// It tries every possible place to end each line and keeps the cheapest total
// ("dynamic programming", the same idea as the shortest path in a graph).
// The cost of a line is how much empty space it has, squared, so one very
// loose line costs more than two slightly loose ones.
function breakLines(words, max) {
  const n = words.length;
  const cost = new Array(n + 1).fill(Infinity);
  const from = new Array(n + 1).fill(0);
  cost[0] = 0;
  for (let end = 1; end <= n; end++) {
    let length = -1; // letters on the line, counting one space between words
    for (let start = end - 1; start >= 0; start--) {
      length += words[start].length + 1;
      if (length > max && start < end - 1) break; // doesn't fit (a single long word is allowed)
      const isLast = end === n;
      const empty = Math.max(0, max - length);
      const gaps = end - start - 1;
      // last line: free. A line with only one word can't spread its space, so it costs more.
      const lineCost = isLast ? 0 : ((empty / max) ** 2) * (gaps ? 100 : 300);
      if (cost[start] + lineCost < cost[end]) {
        cost[end] = cost[start] + lineCost;
        from[end] = start;
      }
    }
  }
  const lines = [];
  for (let end = n; end > 0; end = from[end]) lines.unshift(words.slice(from[end], end));
  return lines;
}

// Turns special characters into safe HTML (so a < in my text can't break the page)
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function justifyElement(el) {
  // The plain text: from the element itself, unless I've already split it into lines.
  if (!el.querySelector(':scope > .jl-wrap')) original.set(el, el.textContent);
  const text = original.get(el) ?? el.textContent;
  const cs = getComputedStyle(el);

  // Not set to justify: put the plain text back and let CSS handle it.
  if (cs.textAlign !== 'justify') {
    if (el.querySelector(':scope > .jl-wrap')) el.textContent = text;
    return;
  }

  const ls = parseFloat(cs.letterSpacing) || 0;
  const share = Math.min(1, Math.max(0, parseFloat(cs.getPropertyValue('--body-justify-letters')) || 0.5));
  // How wide one letter is (including its letter spacing): measure 100 of them
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  probe.textContent = 'x'.repeat(100);
  el.append(probe);
  const charW = probe.getBoundingClientRect().width / 100;
  probe.remove();
  const advance = charW - ls; // the letter itself, without the spacing after it
  const boxW = el.clientWidth;
  if (!boxW || !charW) return;
  const max = Math.max(1, Math.floor((boxW + ls) / charW)); // letters that fit on one line

  let html = '';
  const paragraphs = text.split(/\n\s*\n/);
  paragraphs.forEach((para, p) => {
    const words = para.trim().split(/\s+/).filter(Boolean);
    const lines = breakLines(words, max);
    lines.forEach((line, i) => {
      const lineText = line.join(' ');
      const isLast = i === lines.length - 1;
      let style = '';
      if (!isLast) {
        // How much space is left on this line (px), and how it's shared out
        const letters = lineText.length;
        const gaps = line.length - 1;
        const empty = boxW - (letters * advance + (letters - 1) * ls) - 0.5; // 0.5px so rounding never pushes it over
        const toLetters = gaps ? empty * share : empty;
        const extraLetter = letters > 1 ? toLetters / (letters - 1) : 0;
        const extraWord = gaps ? (empty - toLetters) / gaps : 0;
        style = ` style="letter-spacing:${(ls + extraLetter).toFixed(3)}px;word-spacing:${extraWord.toFixed(3)}px"`;
      }
      html += `<span class="jl"${style}>${escape(lineText)}</span>`;
    });
    if (p < paragraphs.length - 1) html += '<span class="jl">&nbsp;</span>'; // the empty line between paragraphs
  });
  el.innerHTML = `<span class="jl-wrap">${html}</span>`;
}

// Justifies all body text inside root (the whole page by default).
export function justifyAll(root = document) {
  root.querySelectorAll('.t-body').forEach(justifyElement);
}

// Called once from main.js. Runs again when the fonts have loaded (the
// letter width changes), and when I change the text settings in the B panel
// (they're CSS variables on <html>, so a change to its style attribute).
export function initJustify() {
  justifyAll();
  document.fonts?.ready.then(() => justifyAll());
  new MutationObserver(() => justifyAll())
    .observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
}
