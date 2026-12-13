/**
 * ZHENG XIANG — PORTFOLIO
 * 1. Hero scroll scene: two rows of Z-words and X-words drift over the
 *    photo in opposite directions. As you scroll, all but their gradient
 *    Z / X fade, those gather into a centred "ZX" that grows into
 *    "Zheng Xiang", and "I am" fades in above it.
 *    Scrubbed by scroll position, so scrolling back up reverses it.
 *    Mouse: an invisible point trails the cursor (and wanders on its own
 *    when the mouse is still), and the photo, word rows and name shift
 *    with it for depth.
 * 2. Pinned header: fades in during the hero, then stays. Its glass pill
 *    highlights the section in view.
 * 2b. Story sections: the quote (words light up, signature, fade to white),
 *    the pinned journey chapters, and the sideways portfolio.
 * 3. About me stats count up the first time they come into view.
 * 4. Copy-email buttons + toast
 */

document.addEventListener('DOMContentLoaded', () => {
  const EMAIL = 'laizhengxiang5439@gmail.com';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
  const range = (p, [from, to]) => clamp01((p - from) / (to - from));
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // =========================================================================
  // 1. HERO SCROLL SCENE
  // =========================================================================
  const heroScroll = document.getElementById('heroScroll');
  const heroFrame = document.getElementById('heroFrame');
  // the name: an invisible accessible <h1> copy + the visible copy, moved in
  // lockstep
  const heroMark = document.getElementById('heroMark');
  const nameTrack = document.getElementById('nameTrack');
  const nameTracks = Array.from(document.querySelectorAll('.name-track'));
  const nameShown = document.querySelector('.hero-mark--accent');
  const stretchy = Array.from(document.querySelectorAll('.name-track .rest'));
  // the drifting word rows
  const wordRows = document.querySelector('.word-rows');
  const wordTracks = Array.from(document.querySelectorAll('.word-track')).map((el) => ({
    el,
    reverse: Boolean(el.closest('.word-row--reverse')),
    period: 0,
  }));
  const stageBg = document.getElementById('stageBg');
  const stageChrome = document.getElementById('stageChrome');
  const siteHeader = document.getElementById('siteHeader');
  const heroStage = document.querySelector('.hero-stage');
  const pageCover = document.getElementById('pageCover');

  // Timeline, as fractions of the scene's scroll distance
  const FRAME_SHRINK = [0, 0.62];   // frame scales 1 → FRAME_MIN
  const FRAME_BLUR = [0.14, 0.62];  // frame blurs 0 → BLUR_MAX px
  const FRAME_VEIL = [0.28, 0.7];   // aubergine veil over the photo 0 → VEIL_MAX
  const BG_FADE = [0.04, 0.42];     // flowing lines fade in
  const WORDS_THIN = [0.04, 0.24];  // every letter but the Z / X fades from the word rows
  const WORDS_GATHER = [0.3, 0.46];  // the Z / X fade into one "ZX" in the centre, once
                                     // the photo is already small and blurred
  const NAME_OPEN = [0.48, 0.76];   // "ZX" → "Zheng Xiang", staying centred
  const NAME_INTRO = [0.78, 0.96];  // then "I am" fades in above it
  const CHROME_FADE = [0.49, 0.83]; // header + scroll hint fade in
  const STAGE_DARK = [0.21, 0.62];  // backdrop fades white → aubergine with glow
  const FRAME_MIN = 0.55;
  const VEIL_MAX = 0.62;
  const BLUR_MAX = 7;              // px of blur on the photo once the frame has shrunk
  const NAME_FIT = 0.86;           // the finished name fills at most 86% of the width
  const INITIALS_SCALE = 1.4;      // "ZX" arrives this much bigger, as a monogram
  const WORD_SPEED = 38;           // px per second the word rows drift on their own
  const WORD_SCROLL_PUSH = 0.35;   // extra drift per px scrolled, so they speed up as you scroll
  const HOLD_SCREENS = 0.5;        // pause on the finished line before the next section covers (match .hero-scroll height)

  // Measure the name at both ends of the stretch. Every width in it changes
  // linearly with --open, so two measurements describe every state.
  let nameShut = 0; // track width reading "ZX"
  let nameOpen = 0; // track width reading "Zheng Xiang"

  function measureName() {
    stretchy.forEach((piece) => {
      piece.style.width = 'auto';
      piece.style.setProperty('--w', `${piece.scrollWidth}px`);
      piece.style.width = '';
    });
    const current = nameTrack.style.getPropertyValue('--open') || 0;
    nameTrack.style.setProperty('--open', 0);
    nameShut = nameTrack.offsetWidth;
    nameTrack.style.setProperty('--open', 1);
    nameOpen = nameTrack.offsetWidth;
    nameTrack.style.setProperty('--open', current);
    // each word row repeats its run of words twice, so it loops seamlessly
    // every "period": one run plus one gap
    wordTracks.forEach((t) => {
      const gap = parseFloat(getComputedStyle(t.el).columnGap) || 0;
      t.period = (t.el.offsetWidth + gap) / 2;
    });
  }

  // slide the word rows: top row right to left, bottom row left to right
  let wordOffset = 0; // how far the rows have drifted, px
  function driftRows() {
    wordTracks.forEach(({ el, reverse, period }) => {
      if (period <= 0) return;
      const off = ((wordOffset % period) + period) % period;
      el.style.transform = `translate3d(${(reverse ? off - period : -off).toFixed(1)}px, 0, 0)`;
    });
  }

  // A signature's strokes draw one after another, like a pen, so each path
  // owns a slice [start, end] of the total length (used by the quote).
  function makeSignature(paths) {
    let totalLength = 0;
    const segments = paths.map((path) => {
      const length = path.getTotalLength();
      const segment = { path, length, start: totalLength };
      totalLength += length;
      path.style.strokeDasharray = `${length} ${length}`;
      path.style.strokeDashoffset = length;
      return segment;
    });
    return (progress) => {
      const drawn = progress * totalLength;
      segments.forEach(({ path, length, start }) => {
        const visible = Math.min(Math.max(drawn - start, 0), length);
        path.style.strokeDashoffset = length - visible;
        // hide untouched strokes so round caps don't leave a dot
        path.style.opacity = visible > 0 ? 1 : 0;
      });
    };
  }

  // The last screen of .hero-scroll is spent with .page-cover sliding over
  // the pinned hero; its negative margin tells us how long that is.
  function getCoverDistance() {
    return Math.max(0, -parseFloat(getComputedStyle(pageCover).marginTop) || 0);
  }

  // Phases inside .hero-scroll (its CSS height must leave room for all):
  //   scene  0 → 1   shrink + name stretch + slide + signature
  //   hold           nothing moves (HOLD_SCREENS)
  //   cover  0 → 1   the next section slides up over the pinned hero
  function getProgress() {
    const rect = heroScroll.getBoundingClientRect();
    const cover = getCoverDistance();
    const hold = window.innerHeight * HOLD_SCREENS;
    const distance = rect.height - window.innerHeight - hold - cover;
    const scrolled = -rect.top;
    return {
      scene: distance > 0 ? clamp01(scrolled / distance) : 0,
      cover: cover > 0 ? clamp01((scrolled - distance - hold) / cover) : 0,
    };
  }

  function renderScene(p) {
    const frameScale = 1 - (1 - FRAME_MIN) * easeInOut(range(p, FRAME_SHRINK));

    const dark = easeInOut(range(p, STAGE_DARK));
    heroStage.style.setProperty('--dark', dark);
    heroStage.classList.toggle('is-dark', dark > 0.5);

    heroFrame.style.transform = `scale(${frameScale})`;
    heroFrame.style.setProperty('--edge', easeInOut(range(p, FRAME_VEIL)));
    const blur = BLUR_MAX * easeInOut(range(p, FRAME_BLUR));
    heroFrame.style.setProperty('--blur', `${blur}px`);
    heroFrame.classList.toggle('is-blurred', blur > 0.05);
    heroFrame.style.setProperty('--veil', VEIL_MAX * easeInOut(range(p, FRAME_VEIL)));
    stageBg.style.opacity = range(p, BG_FADE);

    // Words: every letter but the Z / X fades, then those gather into the
    // name: a big "ZX" in the centre (the photo is small and blurred by now)
    // that grows into "Zheng Xiang", then "I am" appears.
    const thin = easeInOut(range(p, WORDS_THIN));
    const gather = easeInOut(range(p, WORDS_GATHER));
    if (wordRows) {
      wordRows.style.setProperty('--thin', thin.toFixed(3));
      wordRows.style.opacity = (1 - gather).toFixed(3);
      wordRows.style.visibility = gather >= 1 ? 'hidden' : '';
    }
    const open = easeInOut(range(p, NAME_OPEN));
    const view = heroMark.clientWidth;
    const fit = Math.min(1, (view * NAME_FIT) / nameOpen);
    // arrives a little larger, then settles while it grows
    const scale = (INITIALS_SCALE + (fit - INITIALS_SCALE) * open) * (1 + 0.25 * (1 - gather));
    const width = nameShut + (nameOpen - nameShut) * open; // widths grow linearly with --open
    const x = (view - width * scale) / 2;
    const intro = easeInOut(range(p, NAME_INTRO));
    nameTracks.forEach((track) => {
      track.style.setProperty('--open', open);
      track.style.setProperty('--intro', intro);
      track.style.transform = `translateX(${x}px) scale(${scale})`;
    });
    if (nameShown) nameShown.style.opacity = gather.toFixed(3);

    // hidden (and out of the tab order) until it starts to appear
    const chrome = range(p, CHROME_FADE);
    stageChrome.style.opacity = chrome;
    stageChrome.style.visibility = chrome > 0 ? 'visible' : 'hidden';
    return { chrome, dark };
  }

  // =========================================================================
  // 1b. LIVING HERO: an invisible "light" point trails the cursor and
  //     wanders on its own when the mouse is still; depth parallax follows
  //     it. The same loop drifts the name rows. Each frame only writes a few
  //     transforms (no layout reads), so it stays smooth.
  // =========================================================================
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const FOLLOW = 0.12;     // how quickly the light catches up with the cursor (0–1)
  const WANDER = 0.02;     // how lazily it drifts back onto its own path
  const IDLE_MS = 600;     // a still mouse for this long hands over to wandering
  // light position (x, y), mouse position (mx, my), all in viewport px
  const light = { x: 0, y: 0, mx: 0, my: 0, inside: false, lastMove: -Infinity, started: false };
  let lightFrame = 0;
  let heroCovered = false; // set by the scroll loop once the page has covered the hero

  // what moves for depth, and how far (px at the edge of the screen)
  const depthLayers = [
    ...Array.from(document.querySelectorAll('.hero-photo')).map((el) => ({ el, x: -10, y: -8 })),
    ...Array.from(document.querySelectorAll('.frame-nav, .frame-socials, .frame-role')).map((el) => ({ el, x: 5, y: 4 })),
    ...Array.from(document.querySelectorAll('.hero-mark')).map((el) => ({ el, x: 16, y: 10 })),
    ...(wordRows ? [{ el: wordRows, x: -4, y: -3 }] : []), // behind you: moves least
  ];

  // positions are measured once per scroll / resize, not every frame
  let stage = { left: 0, top: 0, width: 1, height: 1 };
  function measureLight() {
    if (!heroStage) return;
    stage = heroStage.getBoundingClientRect();
  }

  let lastDepth = '';
  let lastTick = 0;
  let lastScrollY = window.scrollY;
  function tickLight(now) {
    lightFrame = requestAnimationFrame(tickLight);
    if (heroCovered) return;
    // drift the word rows: a steady pace, pushed along by scrolling
    const dt = lastTick ? Math.min(64, now - lastTick) : 0;
    lastTick = now;
    wordOffset += (WORD_SPEED * dt) / 1000 + Math.abs(window.scrollY - lastScrollY) * WORD_SCROLL_PUSH;
    lastScrollY = window.scrollY;
    if (!wordRows || wordRows.style.visibility !== 'hidden') driftRows();
    const following = light.inside && now - light.lastMove < IDLE_MS;
    let tx;
    let ty;
    if (following) {
      tx = light.mx;
      ty = light.my;
    } else {
      // a slow, looping path around the middle of the stage
      const t = now / 1000;
      tx = stage.left + stage.width * (0.5 + 0.32 * Math.sin(t * 0.34));
      ty = stage.top + stage.height * (0.48 + 0.24 * Math.sin(t * 0.45 + 1.3));
    }
    if (!light.started) {
      light.x = tx;
      light.y = ty;
      light.started = true;
    }
    const ease = following ? FOLLOW : WANDER;
    light.x += (tx - light.x) * ease;
    light.y += (ty - light.y) * ease;
    const px = ((light.x - stage.left) / stage.width) * 2 - 1;
    const py = ((light.y - stage.top) / stage.height) * 2 - 1;
    const depth = `${px.toFixed(3)},${py.toFixed(3)}`;
    if (depth !== lastDepth) {
      lastDepth = depth;
      depthLayers.forEach(({ el, x, y }) => {
        el.style.translate = `${(px * x).toFixed(2)}px ${(py * y).toFixed(2)}px`;
      });
    }
  }

  function startLight() {
    if (lightFrame || reduceMotion.matches) return;
    measureLight();
    lightFrame = requestAnimationFrame(tickLight);
  }

  function stopLight() {
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
  }

  if (heroStage) {
    heroStage.addEventListener('pointermove', (event) => {
      if (!finePointer.matches) return;
      light.mx = event.clientX;
      light.my = event.clientY;
      light.inside = true;
      light.lastMove = performance.now();
    });

    heroStage.addEventListener('pointerleave', () => {
      light.inside = false;
    });

    // only run while the hero is on screen
    new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) startLight();
      else stopLight();
    }).observe(heroScroll);

    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) {
        stopLight();
        depthLayers.forEach(({ el }) => { el.style.translate = ''; });
      } else {
        startLight();
      }
    });
  }

  // the signature's colours turn slowly (SVG animation); hold them still
  // for people who prefer reduced motion
  const sigAnimated = document.querySelector('.quote-sign svg');
  function syncSigMotion() {
    if (!sigAnimated || !sigAnimated.pauseAnimations) return;
    if (reduceMotion.matches) sigAnimated.pauseAnimations();
    else sigAnimated.unpauseAnimations();
  }
  syncSigMotion();
  reduceMotion.addEventListener('change', syncSigMotion);

  // =========================================================================
  // 2. PINNED HEADER
  // =========================================================================
  const glassNav = document.getElementById('glassNav');
  const navPill = glassNav ? glassNav.querySelector('.glass-nav-pill') : null;
  const navWindow = glassNav ? glassNav.querySelector('.glass-nav-window') : null;
  const navScroller = glassNav ? glassNav.querySelector('.glass-nav-scroller') : null;
  const navTrack = glassNav ? glassNav.querySelector('.glass-nav-track') : null;
  const NAV_FADE = 28; // px of fade on an edge that has more links behind it
  const navLinks = glassNav ? Array.from(glassNav.querySelectorAll('a')) : [];
  const navSections = navLinks.map((link) => document.querySelector(link.getAttribute('href')));
  // dark backgrounds the header can float over (besides the dark hero);
  // the quote and portfolio get .is-light once they have lightened
  const darkBands = Array.from(document.querySelectorAll('.quote, .journey-stage, .section.portfolio, .site-footer'));
  let activeLink = null;

  function overDarkBand() {
    return darkBands.some((band) => {
      if (band.classList.contains('is-light')) return false;
      const r = band.getBoundingClientRect();
      return r.top < 40 && r.bottom > 40; // 40px ≈ the middle of the header
    });
  }

  // the section whose top has passed 40% of the screen is the current one
  function updateNav() {
    if (!glassNav) return;
    const line = window.innerHeight * 0.4;
    let current = null;
    navSections.forEach((section, i) => {
      if (section && section.getBoundingClientRect().top <= line) current = navLinks[i];
    });
    // the last section may never reach the line: count it once at the bottom
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      current = navLinks[navLinks.length - 1];
    }
    if (current === activeLink) return;
    activeLink = current;
    navLinks.forEach((link) => {
      const on = link === current;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    glassNav.classList.toggle('has-active', Boolean(current));
    placePill();
    glideNav();
  }

  function placePill() {
    if (!activeLink || !navPill) return;
    navPill.style.width = `${activeLink.offsetWidth}px`;
    navPill.style.height = `${activeLink.offsetHeight}px`;
    navPill.style.transform = `translate(${activeLink.offsetLeft}px, ${activeLink.offsetTop}px)`;
  }

  // slide the track so the current link sits in the middle of the window,
  // and fade the edges that still have links behind them
  function glideNav() {
    if (!navTrack || glassNav.classList.contains('is-open')) return;
    const view = navScroller.clientWidth;
    const full = navTrack.scrollWidth;
    const link = activeLink || navLinks[0];
    const x = Math.min(Math.max(0, link.offsetLeft + link.offsetWidth / 2 - view / 2), Math.max(0, full - view));
    navTrack.style.transform = `translateX(${-x}px)`;
    const left = x > 1;
    const right = x + view < full - 1;
    navScroller.style.setProperty('--fade-l', `${left ? NAV_FADE : 0}px`);
    navScroller.style.setProperty('--fade-r', `${right ? NAV_FADE : 0}px`);
    glassNav.classList.toggle('more-left', left);
    glassNav.classList.toggle('more-right', right);
  }

  // closed: about five links wide; open: every link (as wide as fits)
  function measureNav() {
    if (!glassNav || !navTrack || getComputedStyle(glassNav).display === 'none') return;
    const wasOpen = glassNav.classList.contains('is-open');
    glassNav.classList.remove('is-open');
    const chrome = navWindow.offsetWidth - navScroller.clientWidth; // padding + border
    const full = navTrack.scrollWidth + chrome;
    const roomy = Math.min(470, Math.max(360, window.innerWidth * 0.36));
    // open, it may use the space between the name and Book a call (it is
    // centred, so the tighter side decides), less a little breathing room
    const centre = siteHeader.clientWidth / 2;
    const name = siteHeader.querySelector('.stage-wordmark').getBoundingClientRect();
    const call = siteHeader.querySelector('.btn-call').getBoundingClientRect();
    const room = 2 * Math.min(centre - name.right, call.left - centre) - 24;
    glassNav.style.setProperty('--nav-collapsed', `${Math.min(full, roomy)}px`);
    glassNav.style.setProperty('--nav-open', `${Math.min(full, room)}px`);
    navNeedsWrap = full > room; // too many links for one row, even fully open
    glassNav.style.setProperty('--nav-height', `${navWindow.offsetHeight}px`);
    glassNav.classList.toggle('is-open', wasOpen);
    placePill();
    glideNav();
  }

  let navNeedsWrap = false;

  function setNavOpen(open) {
    if (glassNav.classList.contains('is-open') === open) return;
    glassNav.classList.toggle('is-open', open);
    if (!open) {
      glassNav.classList.remove('is-wrapped');
      glideNav();
    }
  }

  if (glassNav && navTrack) {
    glassNav.addEventListener('mouseenter', () => setNavOpen(true));
    glassNav.addEventListener('mouseleave', () => {
      if (!glassNav.contains(document.activeElement)) setNavOpen(false);
    });
    glassNav.addEventListener('focusin', () => setNavOpen(true));
    glassNav.addEventListener('focusout', (event) => {
      if (!glassNav.contains(event.relatedTarget) && !glassNav.matches(':hover')) setNavOpen(false);
    });
    // only once it has finished widening may the links wrap to a second row
    navWindow.addEventListener('transitionend', (event) => {
      if (event.propertyName !== 'width') return;
      glassNav.classList.toggle('is-wrapped', navNeedsWrap && glassNav.classList.contains('is-open'));
    });
    // links move while it opens and closes: keep the highlight under its link
    if ('ResizeObserver' in window) new ResizeObserver(placePill).observe(navTrack);
  }

  function renderHeader(visible, darkHero) {
    siteHeader.style.opacity = visible;
    siteHeader.style.visibility = visible > 0 ? 'visible' : 'hidden';
    // white text over the dark hero, the violet band and the footer
    siteHeader.classList.toggle('is-dark', darkHero || overDarkBand());
    updateNav();
  }

  // =========================================================================
  // 2b. STORY SECTIONS
  // =========================================================================
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  const NIGHT = [21, 6, 23];
  const WHITE = [255, 255, 255];
  const PEARL = [241, 236, 248];
  const INK = [26, 26, 28];
  const inView = (r) => r.bottom > 0 && r.top < window.innerHeight;
  // how far through a pinned section we are (0 at its top, 1 when it lets go)
  const pinProgress = (r) => clamp01(-r.top / Math.max(1, r.height - window.innerHeight));

  // ---- Quote: words light up, the signature draws, then dark -> white
  const quote = document.getElementById('quote');
  const quoteLines = quote ? quote.querySelector('.flow-lines') : null;
  const drawQuoteSign = quote ? makeSignature(Array.from(quote.querySelectorAll('.sig-path'))) : null;
  const QUOTE_WORDS = [0.03, 0.26];   // words light up one after another
  const QUOTE_SIGN = [0.24, 0.45];    // then the signature draws
  //                                     (0.45 → 0.78: rest on the signed quote)
  const QUOTE_LIGHTEN = [0.78, 1];    // then the section fades to white
  let quoteWords = [];

  // wrap every word in a span so each can fade in on its own
  function splitQuote() {
    if (!quote || quoteWords.length) return;
    const wrap = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              const span = document.createElement('span');
              span.className = 'quote-word';
              span.textContent = part;
              quoteWords.push(span);
              frag.appendChild(span);
            }
          });
          child.replaceWith(frag);
        } else if (child.nodeName !== 'BR') {
          wrap(child);
        }
      });
    };
    wrap(quote.querySelector('.quote-text p'));
  }

  function renderQuote() {
    const r = quote.getBoundingClientRect();
    if (!inView(r)) return;
    const p = pinProgress(r);
    const lit = range(p, QUOTE_WORDS) * quoteWords.length;
    quoteWords.forEach((word, i) => {
      word.style.opacity = (0.16 + 0.84 * clamp01(lit - i)).toFixed(2);
    });
    drawQuoteSign(range(p, QUOTE_SIGN));
    const t = easeInOut(range(p, QUOTE_LIGHTEN));
    quote.style.backgroundColor = mix(NIGHT, WHITE, t);
    quote.style.color = mix(PEARL, INK, t);
    if (quoteLines) quoteLines.style.opacity = (1 - t).toFixed(2);
    quote.classList.toggle('is-light', t > 0.5);
  }

  // ---- Journey: the pictures travel up with the scroll; each time a new
  // chapter reaches the front its title rises word by word out of a mask
  // and its story fades in word by word (CSS, on .is-current)
  const journey = document.getElementById('journey');
  const chapters = journey
    ? Array.from(journey.querySelectorAll('.chapter')).map((el) => ({
      el,
      title: el.querySelector('.chapter-title'),
      art: el.querySelector('.chapter-art'),
      text: el.querySelector('.chapter-text'),
    }))
    : [];
  const journeyNow = journey ? journey.querySelector('.count-now') : null;
  const CHAPTER_SCREENS = 0.75; // scroll per chapter, in screen heights
  let artStep = 0;              // distance between pictures in the column
  let chapterNow = -1;

  // wrap each word in spans the reveal can move: title words get a mask
  // (.jw) to rise out of, story words (.tw) just fade up. --i staggers them.
  function splitChapters() {
    chapters.forEach((ch) => {
      if (ch.split) return;
      ch.split = true;
      const wrapWords = (el, make) => {
        let i = 0;
        Array.from(el.childNodes).forEach((node) => {
          if (node.nodeType !== Node.TEXT_NODE) return;
          const frag = document.createDocumentFragment();
          node.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else frag.appendChild(make(part, i++));
          });
          node.replaceWith(frag);
        });
      };
      wrapWords(ch.title, (word, i) => {
        const mask = document.createElement('span');
        mask.className = 'jw';
        const inner = document.createElement('span');
        inner.className = 'jw-in';
        inner.style.setProperty('--i', i);
        inner.textContent = word;
        mask.appendChild(inner);
        return mask;
      });
      const story = ch.text.querySelector('p:last-child');
      if (story) {
        wrapWords(story, (word, i) => {
          const span = document.createElement('span');
          span.className = 'tw';
          span.style.setProperty('--i', i);
          span.textContent = word;
          return span;
        });
      }
    });
  }

  function renderJourney() {
    const r = journey.getBoundingClientRect();
    if (!inView(r)) return;
    // linger on each chapter: move only through the middle of each step
    const raw = pinProgress(r) * (chapters.length - 1);
    const step = Math.floor(raw);
    const p = Math.min(chapters.length - 1, step + easeInOut(clamp01((raw - step - 0.2) / 0.6)));
    // on narrow screens the pictures pass behind the story text: fade them more
    const restArt = window.innerWidth < 900 ? 0.1 : 0.35;
    chapters.forEach((ch, i) => {
      const d = i - p;
      const away = clamp01(Math.abs(d));
      ch.art.style.transform = `translate3d(0, ${(d * artStep).toFixed(1)}px, 0)`;
      ch.art.style.opacity = (restArt + (1 - restArt) * (1 - away)).toFixed(3);
      // like old photos: the one in focus is in colour, the rest grey and dim
      const look = `grayscale(${away.toFixed(2)}) brightness(${(1 - 0.35 * away).toFixed(2)})`;
      if (ch.look !== look) {
        ch.look = look;
        ch.art.style.filter = look;
      }
    });
    const now = Math.round(p);
    if (now !== chapterNow) {
      chapterNow = now;
      chapters.forEach((ch, i) => ch.el.classList.toggle('is-current', i === now));
      if (journeyNow) journeyNow.textContent = now + 1;
    }
  }

  // ---- Portfolio: a wheel of works. At rest the covers sit in a ring round
  // the title; the first scroll opens the ring into a drum seen side on, and
  // each scroll after turns the next project to the front. One number, the
  // turn, drives it all: 0 is the ring, 1 the drum with the first project at
  // the front, and each whole number after that one more project turned past.
  const portfolio = document.getElementById('portfolio');
  const works = portfolio
    ? Array.from(portfolio.querySelectorAll('.works-item')).map((el) => ({
      el,
      card: el.querySelector('.works-card'),
      info: el.querySelector('.works-info'),
    }))
    : [];
  const worksList = portfolio ? portfolio.querySelector('.works-list') : null;
  const worksLabel = portfolio ? portfolio.querySelector('.works-label') : null;
  const worksDetail = portfolio ? portfolio.querySelector('.works-detail') : null;
  const worksIndex = portfolio ? Array.from(portfolio.querySelectorAll('.works-index button')) : [];
  // geometry: the card is measured against the screen, the rest against the card
  const WHEEL_CARD_H = 0.38;  // front card height, of the screen
  const WHEEL_CARD_W = 0.34;  // ...but never wider than this much of it
  const WHEEL_RATIO = 1.45;   // card width / height
  const WHEEL_STEP = 40;      // degrees between cards on the drum
  const WHEEL_DRUM = 2.22;    // drum radius, in card heights (and below likewise)
  const WHEEL_LENS = 2.7;     // perspective distance
  const WHEEL_RING = 1.14;    // ring radius
  const WHEEL_BOW = 1.82;     // the strip curves away round an arc to the left
  const WHEEL_CULL = 1.6;     // cards either side of the front still drawn
  const WORK_SCREENS = 0.7;   // scroll per turn, in screen heights
  const WORK_LEAD = 0.05;     // rest on the ring before it opens
  const WORK_TAIL = 0.06;     // rest on the last project before letting go
  let wheel = null;
  let worksTurn = -1;
  let worksFront = -1;

  function setWorksFront(i) {
    worksFront = i;
    works.forEach((w) => { if (w.stopPreview) w.stopPreview(); });
    works.forEach((w, k) => {
      w.el.classList.toggle('is-front', k === i);
      if (w.card.tagName === 'A') w.card.tabIndex = k === i ? 0 : -1;
    });
    worksIndex.forEach((btn, k) => btn.setAttribute('aria-current', k === i ? 'true' : 'false'));
    worksDetail.innerHTML = works[i].info.innerHTML;
    Array.from(worksDetail.children).forEach((child, k) => {
      child.animate(
        [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: k * 50, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' },
      );
    });
  }

  function drawWheel(t) {
    if (Math.abs(t - worksTurn) < 0.0005) return;
    worksTurn = t;
    const { ringR, ringScale, drumR, bow } = wheel;
    const n = works.length;
    const m = clamp01(t);
    const pos = Math.max(0, t - 1);
    // the drum is pulled back so its front face lands on the picture plane
    worksList.style.transform = `translateZ(${(-m * drumR).toFixed(1)}px)`;
    works.forEach((w, i) => {
      const d = i - pos;
      const drumDeg = d * WHEEL_STEP;
      const swing = -bow * (1 - Math.cos((drumDeg * Math.PI) / 180));
      w.el.style.transform =
        `translateX(${(m * swing).toFixed(1)}px)` +
        ` rotateZ(${((1 - m) * d * (360 / n)).toFixed(2)}deg) translateY(${(-(1 - m) * ringR).toFixed(1)}px)` +
        ` rotateX(${(m * drumDeg).toFixed(2)}deg) translateZ(${(m * drumR).toFixed(1)}px)`;
      // past the neighbours a card is edge-on: hide it
      w.el.style.visibility = m > 0.5 && Math.abs(d) > WHEEL_CULL ? 'hidden' : '';
      w.el.style.zIndex = String(Math.round(100 - Math.abs(d) * 2));
      w.card.style.transform = `scale(${(ringScale + (1 - ringScale) * m).toFixed(3)})`;
    });
    worksLabel.style.opacity = (1 - m).toFixed(3);
    worksDetail.style.opacity = m.toFixed(3);
    const front = Math.min(n - 1, Math.round(pos));
    if (front !== worksFront) setWorksFront(front);
  }

  function renderWorks() {
    const r = portfolio.getBoundingClientRect();
    if (!inView(r)) return;
    const n = works.length;
    const raw = clamp01((pinProgress(r) - WORK_LEAD) / (1 - WORK_LEAD - WORK_TAIL)) * n;
    // linger on each project: turn only through the middle of each step
    const step = Math.floor(raw);
    drawWheel(Math.min(n, step + easeInOut(clamp01((raw - step - 0.15) / 0.7))));
  }

  // scroll to where project i is at the front
  function scrollToWork(i) {
    const r = portfolio.getBoundingClientRect();
    const n = works.length;
    const raw = Math.min(n, i + 1.02);
    const p = WORK_LEAD + (raw / n) * (1 - WORK_LEAD - WORK_TAIL);
    const top = window.scrollY + r.top + p * (r.height - window.innerHeight);
    window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  function setupWorks(live) {
    portfolio.classList.toggle('is-live', live);
    if (!live) {
      wheel = null;
      portfolio.removeAttribute('style');
      worksList.style.transform = '';
      [worksLabel, worksDetail].forEach((el) => { el.style.opacity = ''; });
      works.forEach((w) => {
        w.el.removeAttribute('style');
        w.card.style.transform = '';
        w.card.removeAttribute('tabindex');
      });
      return;
    }
    const n = works.length;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const narrow = w < 700;
    const cardW = Math.min(h * WHEEL_CARD_H * WHEEL_RATIO, w * (narrow ? 0.78 : WHEEL_CARD_W));
    const cardH = cardW / WHEEL_RATIO;
    // the ring stays inside the screen however few projects there are
    const ringR = Math.min(cardH * WHEEL_RING, h * 0.3, w * 0.34);
    wheel = {
      ringR,
      // shrink the ring's cards until the circle reads as a closed loop
      ringScale: Math.min(narrow ? 0.36 : 0.48, Math.max(0.16, (((2 * Math.PI * ringR) / n) * 0.82) / cardW)),
      drumR: cardH * WHEEL_DRUM,
      bow: cardH * WHEEL_BOW,
    };
    const s = portfolio.style;
    s.height = `${(n * WORK_SCREENS + 1) * 100}svh`;
    s.setProperty('--card-w', `${cardW.toFixed(1)}px`);
    s.setProperty('--card-h', `${cardH.toFixed(1)}px`);
    s.setProperty('--depth', `${(cardH * WHEEL_LENS).toFixed(1)}px`);
    s.setProperty('--ring-title', `${(ringR * 0.21).toFixed(1)}px`);
    s.setProperty('--detail-title', `${Math.max(34, cardH * 0.17).toFixed(1)}px`);
    s.setProperty('--detail-w', `${Math.max(220, (w - cardW) / 2 - Math.max(w * 0.05, 24) - 32).toFixed(0)}px`);
    worksTurn = -1;
  }

  // hovering the front card plays its demo in place of the cover. The
  // cover only fades out once frames are actually playing, so a slow or
  // refused start just leaves the cover showing.
  const canHoverWorks = window.matchMedia('(hover: hover) and (pointer: fine)');
  works.forEach((w) => {
    const preview = w.el.querySelector('.works-preview');
    if (!preview) return;
    const face = preview.closest('.works-face');
    let wanted = false;
    const stop = () => {
      wanted = false;
      face.classList.remove('is-playing');
      preview.pause();
    };
    w.card.addEventListener('pointerenter', () => {
      if (!canHoverWorks.matches || reduceMotion.matches) return;
      if (!w.el.classList.contains('is-front') || worksTurn < 0.99) return;
      wanted = true;
      if (!preview.src) preview.src = preview.dataset.src; // load it the first time
      preview.play().catch(() => {});
    });
    preview.addEventListener('canplay', () => {
      if (wanted && preview.paused) preview.play().catch(() => {});
    });
    preview.addEventListener('playing', () => {
      if (wanted) face.classList.add('is-playing');
      else preview.pause();
    });
    w.card.addEventListener('pointerleave', stop);
    w.stopPreview = stop;
  });

  if (portfolio && works.length) {
    // a card that is not at the front turns the wheel to it instead
    works.forEach((w, i) => {
      w.card.addEventListener('click', (event) => {
        if (!wheel || (i === worksFront && worksTurn > 0.99)) return;
        event.preventDefault();
        scrollToWork(i);
      });
    });
    worksIndex.forEach((btn, i) => btn.addEventListener('click', () => scrollToWork(i)));
  }

  // ---- About pins at the bottom of the screen while Journey slides up over
  // it, and darkens a little as it goes under
  const about = document.querySelector('.about-journey .section.about');
  const aboutDim = about ? about.querySelector('.about-dim') : null;
  const ABOUT_DIM_MAX = 0.45;
  let aboutDimNow = -1;

  function setupAbout(live) {
    about.classList.toggle('is-pinned', live);
    // stick once its bottom edge reaches the bottom of the screen
    about.style.setProperty('--about-top', live ? `${Math.min(0, window.innerHeight - about.offsetHeight)}px` : '');
    if (!live) aboutDim.style.opacity = '';
    aboutDimNow = -1;
  }

  function renderAbout() {
    const top = journey.getBoundingClientRect().top;
    const dim = (clamp01(1 - top / window.innerHeight) * ABOUT_DIM_MAX).toFixed(3);
    if (dim === aboutDimNow) return;
    aboutDimNow = dim;
    aboutDim.style.opacity = dim;
  }

  // ---- Certifications: the scattered gallery slides right to left, one
  // pixel per pixel scrolled; far items move slower and meet their spot
  // halfway through, and the big outlined word drifts slowest of all
  const gallery = document.getElementById('certifications');
  const galItems = gallery
    ? Array.from(gallery.querySelectorAll('.gal-intro, .gal-item')).map((el) => ({
      el,
      speed: el.classList.contains('gal-item--far') ? 0.75 : 1,
    }))
    : [];
  const galWord = gallery ? gallery.querySelector('.gal-word') : null;
  const GAL_WORD = 0.3;  // speed of the big word
  const GAL_HOLD = 0.2;  // screens to rest on the last item
  let galTravel = 0;
  let galNow = -1;

  function setupGallery(live) {
    gallery.classList.toggle('is-live', live);
    galNow = -1;
    if (!live) {
      galTravel = 0;
      gallery.style.height = '';
      galItems.forEach(({ el }) => { el.style.transform = ''; });
      if (galWord) galWord.style.transform = '';
      return;
    }
    // slide until the last near item is in, with a margin on the right
    let right = 0;
    galItems.forEach(({ el, speed }) => {
      if (speed === 1) right = Math.max(right, el.offsetLeft + el.offsetWidth);
    });
    galTravel = Math.max(0, right + window.innerWidth * 0.06 - window.innerWidth);
    gallery.style.height = `calc(${(1 + GAL_HOLD) * 100}svh + ${Math.round(galTravel)}px)`;
  }

  function renderGallery() {
    const r = gallery.getBoundingClientRect();
    if (!inView(r)) return;
    const scrolled = pinProgress(r) * (r.height - window.innerHeight);
    const t = clamp01(scrolled / galTravel);
    if (Math.abs(t - galNow) < 0.0005) return;
    galNow = t;
    galItems.forEach(({ el, speed }) => {
      const x = -t * galTravel * speed - 0.5 * galTravel * (1 - speed);
      el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    });
    if (galWord) galWord.style.transform = `translate3d(${(-t * galTravel * GAL_WORD).toFixed(1)}px, 0, 0)`;
  }

  // switch the pinned modes on (motion allowed) or off, and measure
  let storyLive = false;
  function setupStory() {
    const live = !reduceMotion.matches;
    storyLive = live;
    if (quote) {
      quote.classList.toggle('is-live', live);
      if (live) splitQuote();
      if (!live) {
        quote.removeAttribute('style');
        quote.classList.remove('is-light');
        quoteWords.forEach((w) => { w.style.opacity = ''; });
      }
    }
    if (journey) {
      journey.classList.toggle('is-live', live);
      if (live) splitChapters();
      chapterNow = -1;
      journey.style.height = live ? `${(chapters.length * CHAPTER_SCREENS + 1) * 100}svh` : '';
      chapters.forEach((ch) => {
        if (!live) [ch.title, ch.art, ch.text].forEach((el) => el.removeAttribute('style'));
        if (!live) ch.el.classList.remove('is-current');
      });
      // pictures sit well apart, so the neighbours just peek in above and below
      const gap = window.innerWidth < 900 ? 48 : 120;
      artStep = live && chapters[0] ? chapters[0].art.offsetHeight + gap : 0;
    }
    if (portfolio && works.length) setupWorks(live);
    if (about && aboutDim && journey) setupAbout(live);
    if (gallery && galItems.length) setupGallery(live);
  }

  function renderStory() {
    if (!storyLive) return;
    if (quote) renderQuote();
    if (journey && chapters.length) renderJourney();
    if (about && aboutDim && journey) renderAbout();
    if (wheel) renderWorks();
    if (galTravel) renderGallery();
  }

  // =========================================================================
  // Shared scroll loop
  // =========================================================================
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      if (reduceMotion.matches) {
        // no scene: show the finished line and signature, header always on
        renderScene(1);
        heroStage.style.transform = '';
        renderHeader(1, false);
      } else {
        const { scene, cover } = getProgress();
        const { chrome, dark } = renderScene(scene);
        // the hero sinks back slightly as the next section covers it
        heroStage.style.transform = cover > 0 ? `scale(${1 - 0.06 * cover})` : '';
        renderStory();
        renderHeader(chrome, dark > 0.5 && cover < 1);
        heroCovered = cover >= 1;
        if (lightFrame) measureLight();
      }
      ticking = false;
    });
  }

  function onResize() {
    measureName();
    measureNav();
    setupStory();
    onScroll();
  }

  if (heroScroll) {
    measureName();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    reduceMotion.addEventListener('change', () => {
      setupStory();
      onScroll();
    });
    setupStory();
    measureNav();
    // the name's width changes once the web font loads
    if (document.fonts) document.fonts.ready.then(onResize);
    onScroll();
  }

  // =========================================================================
  // 2c. SKILLS: logos float round the title and slide out of the cursor's
  //     way on a spring (only the transform on each .float-icon is written)
  // =========================================================================
  const skillsHero = document.querySelector('.skills-hero');

  if (skillsHero) {
    const floats = Array.from(skillsHero.querySelectorAll('.float-icon')).map((el) => ({
      el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
    }));
    const REPEL_RADIUS = 150; // px around the cursor that pushes a logo
    const REPEL_FORCE = 50;   // px a logo moves when the cursor is on it
    const STIFFNESS = 300;
    const DAMPING = 20;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    let springing = false;
    let lastTime = 0;

    // pop in one by one the first time the screen is seen
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      skillsHero.classList.add('is-in');
    } else {
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        skillsHero.classList.add('is-in');
        seen.disconnect();
      }, { threshold: 0.25 });
      seen.observe(skillsHero);
    }

    const spring = (now) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000) || 0.016;
      lastTime = now;
      let moving = false;
      floats.forEach((f) => {
        f.vx += (-STIFFNESS * (f.x - f.tx) - DAMPING * f.vx) * dt;
        f.vy += (-STIFFNESS * (f.y - f.ty) - DAMPING * f.vy) * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (Math.abs(f.x - f.tx) < 0.1 && Math.abs(f.y - f.ty) < 0.1
          && Math.abs(f.vx) < 0.5 && Math.abs(f.vy) < 0.5) {
          f.x = f.tx;
          f.y = f.ty;
          f.vx = 0;
          f.vy = 0;
        } else {
          moving = true;
        }
        f.el.style.transform = f.x || f.y ? `translate3d(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px, 0)` : '';
      });
      if (moving) requestAnimationFrame(spring);
      else springing = false;
    };
    const kick = () => {
      if (springing) return;
      springing = true;
      lastTime = performance.now();
      requestAnimationFrame(spring);
    };

    skillsHero.addEventListener('pointermove', (event) => {
      if (reduceMotion.matches || !canHover.matches) return;
      floats.forEach((f) => {
        // where the logo sits at rest (its box minus the push it has now)
        const r = f.el.getBoundingClientRect();
        const dx = event.clientX - (r.left + r.width / 2 - f.x);
        const dy = event.clientY - (r.top + r.height / 2 - f.y);
        const dist = Math.hypot(dx, dy);
        if (dist < REPEL_RADIUS) {
          // the closer the cursor, the harder the push
          const force = (1 - dist / REPEL_RADIUS) * REPEL_FORCE;
          const angle = Math.atan2(dy, dx);
          f.tx = -Math.cos(angle) * force;
          f.ty = -Math.sin(angle) * force;
        } else {
          f.tx = 0;
          f.ty = 0;
        }
      });
      kick();
    });

    skillsHero.addEventListener('pointerleave', () => {
      floats.forEach((f) => {
        f.tx = 0;
        f.ty = 0;
      });
      kick();
    });
  }

  // =========================================================================
  // 2d. RISE-IN: [data-rise] cards float up into place the first time they
  //     come into view (staggered by their --i in CSS)
  // =========================================================================
  const risers = Array.from(document.querySelectorAll('[data-rise]'));

  if (risers.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('can-rise');
    const rise = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-risen');
        rise.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    risers.forEach((el) => rise.observe(el));
  }

  // =========================================================================
  // 2e. SPOTLIGHT CARDS: [data-glow] borders light up near the pointer (or a
  //     finger on touch screens), coloured by where it is across the screen
  // =========================================================================
  const glowCards = Array.from(document.querySelectorAll('[data-glow]'));

  if (glowCards.length) {
    const GLOW_STOPS = [[245, 138, 131], [151, 120, 253], [82, 164, 251]]; // coral, violet, blue
    const glowAt = (t) => {
      const [a, b, local] = t < 0.55 ? [0, 1, t / 0.55] : [1, 2, (t - 0.55) / 0.45];
      return GLOW_STOPS[a].map((v, i) => Math.round(v + (GLOW_STOPS[b][i] - v) * local)).join(' ');
    };
    let pointerX = -9999;
    let pointerY = -9999;
    let glowQueued = false;
    let glowNear = false;

    const paintGlow = () => {
      glowQueued = false;
      const color = glowAt(clamp01(pointerX / window.innerWidth));
      const rects = glowCards.map((card) => card.getBoundingClientRect()); // read all, then write
      glowCards.forEach((card, i) => {
        card.style.setProperty('--mx', `${Math.round(pointerX - rects[i].left)}px`);
        card.style.setProperty('--my', `${Math.round(pointerY - rects[i].top)}px`);
        card.style.setProperty('--glow', color);
      });
    };
    const queueGlow = () => {
      if (!glowNear || glowQueued) return;
      glowQueued = true;
      requestAnimationFrame(paintGlow);
    };
    const followPointer = (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      queueGlow();
    };

    // only do the work while the cards are on screen
    const glowWatch = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { entry.target.glowSeen = entry.isIntersecting; });
      glowNear = glowCards.some((card) => card.glowSeen);
      if (glowNear) queueGlow();
    });
    glowCards.forEach((card) => glowWatch.observe(card));

    document.addEventListener('pointermove', followPointer, { passive: true });
    document.addEventListener('pointerdown', followPointer, { passive: true });
    // the cards move under a still pointer while scrolling
    window.addEventListener('scroll', queueGlow, { passive: true });
  }

  // =========================================================================
  // 3. STATS COUNT UP (once, when they first come into view)
  // =========================================================================
  const statValues = Array.from(document.querySelectorAll('.about-stats dd'));

  if (statValues.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    // "10+" → { target: 10, suffix: "+" }
    const stats = statValues.map((el) => {
      const match = el.textContent.trim().match(/^(\d+)(.*)$/);
      return { el, target: match ? Number(match[1]) : 0, suffix: match ? match[2] : '' };
    });
    stats.forEach(({ el, suffix }) => { el.textContent = `0${suffix}`; });

    const countUp = () => {
      const duration = 1400;
      const start = performance.now();
      const easeOut = (t) => 1 - Math.pow(1 - t, 3);
      const tick = (now) => {
        const t = clamp01((now - start) / duration);
        stats.forEach(({ el, target, suffix }) => {
          el.textContent = `${Math.round(target * easeOut(t))}${suffix}`;
        });
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        countUp();
      }
    }, { threshold: 0.4 });
    observer.observe(document.querySelector('.about-stats'));
  }

  // =========================================================================
  // 4. COPY EMAIL
  // =========================================================================
  const toast = document.getElementById('toast');

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      showToast('Email copied');
    } catch {
      showToast(EMAIL);
    }
  }

  document.querySelectorAll('.js-copy-email').forEach((btn) => {
    btn.addEventListener('click', copyEmail);
  });
});
