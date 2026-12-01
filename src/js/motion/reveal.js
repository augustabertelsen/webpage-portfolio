// --------------------------------------------------------------
// REVEAL: elements appear when scrolled into view.
//
//   <figure data-reveal> ...            fade + slide up (default)
//   data-reveal="fade" | "up" | "scale" pick a style (styles in motion.css)
//   data-reveal="rise"                  starts below the bottom of the window
//                                       and slides up into place
//   data-reveal-delay="0.2"             delay in seconds (for staggering)
//   data-reveal-repeat                  hide again when scrolled out
//   data-reveal-after="10"              don't wait until it's in view: reveal it
//                                       as soon as I've scrolled 10px down the
//                                       page. Good for things that are already
//                                       on screen when the page opens.
//   data-reveal-after="view"            reveal it when its real place comes
//                                       into the window. Needed for "rise":
//                                       while hidden it's moved a whole window
//                                       height down, so the normal "when in
//                                       view" check would wait far too long.
//
// When an element has finished moving into place, it also gets the class
// "is-settled". Effects that should only start once it's in place (like the
// hover zoom, data-hover-zoom in motion.css) wait for that class.
//
// There are two kinds of triggers:
//   - "when in view": an IntersectionObserver, a browser tool that tells me when
//     an element comes into the window (like an event listener for visibility)
//   - "after scrolling X px" (data-reveal-after): a scroll listener that checks
//     how far down the page I am
// Either way, once an element is revealed it stays (unless data-reveal-repeat).
// --------------------------------------------------------------

// Shows one element: adding the class starts the CSS transition in motion.css.
function reveal(el) {
  el.classList.add('is-revealed');
}

// "transitionend" is an event the browser sends when a CSS transition has
// finished. When the element's movement (transform) is done, it's in place.
// The check on e.target makes sure it's this element's own movement and not a
// transition inside it (events "bubble up" from children to their parents).
function markSettledWhenDone(el) {
  el.addEventListener('transitionend', (e) => {
    if (e.target === el && e.propertyName === 'transform' && el.classList.contains('is-revealed')) {
      el.classList.add('is-settled');
    }
  });
}

// Elements still waiting for "after scrolling X px". A Set is like a HashSet in Java.
const waitingForScroll = new Set();
let scrollListening = false;

// Is it time to reveal this element?
function isReady(el) {
  if (el.dataset.revealAfter === 'view') {
    // Where its top is on screen right now, minus the slide offset it has
    // while hidden. m42 is the "move down" part of the CSS transform (a
    // DOMMatrix is the browser's version of a transformation matrix).
    const moved = new DOMMatrix(getComputedStyle(el).transform).m42;
    const realTop = el.getBoundingClientRect().top - moved;
    return realTop < window.innerHeight * 0.9; // its place is in the lower 10% of the window or higher
  }
  return window.scrollY >= Number(el.dataset.revealAfter || 0);
}

// Checks every waiting element: if it's time, reveal it.
function checkScroll() {
  for (const el of waitingForScroll) {
    // isConnected is false when the element has been removed from the page
    // (for example after sliding to another page), so I just forget it.
    if (!el.isConnected) {
      waitingForScroll.delete(el);
      continue;
    }
    if (isReady(el)) {
      reveal(el);
      waitingForScroll.delete(el);
    }
  }
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        reveal(target);
        if (!target.hasAttribute('data-reveal-repeat')) observer.unobserve(target);
      } else if (target.hasAttribute('data-reveal-repeat')) {
        target.classList.remove('is-revealed', 'is-settled');
      }
    }
  },
  { rootMargin: '0px 0px -10% 0px' }, // trigger a bit before fully in view
);

// root = where to look for elements. The whole page at the start, and only the
// new <main> after sliding to another page (page-transitions.js calls this again).
export function initReveal(root = document) {
  const items = root.querySelectorAll('[data-reveal]');

  items.forEach((el) => {
    if (el.dataset.revealDelay) el.style.setProperty('--reveal-delay', `${el.dataset.revealDelay}s`);
    markSettledWhenDone(el);

    if (el.hasAttribute('data-reveal-after')) {
      waitingForScroll.add(el);
    } else {
      observer.observe(el);
    }
  });

  if (waitingForScroll.size && !scrollListening) {
    // passive: true tells the browser this listener never blocks scrolling,
    // so scrolling stays smooth.
    window.addEventListener('scroll', checkScroll, { passive: true });
    scrollListening = true;
  }

  // If the page opens already scrolled down (for example after a refresh in
  // the middle of the page), reveal straight away. requestAnimationFrame waits
  // one frame, so the hidden starting state is drawn first and the slide plays.
  requestAnimationFrame(checkScroll);
}
