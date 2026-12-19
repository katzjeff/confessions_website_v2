(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const settings = window.BOOK_SETTINGS || {};
  const parts = window.BOOK_PARTS || [];
  const header = $('.masthead');
  const menu = $('.menu-toggle');
  const navLinks = all('#navigation a');
  const sound = $('.sound');
  const music = $('#music');
  const hero = $('#home');
  const reader = $('#reader');
  const privacy = $('#privacy');
  const copyLabel = $('#copy span');
  let current = 0;
  let copyTimer;
  let lastFocus;

  // The navigation works without JavaScript as a row of anchor links as well.
  document.body.classList.add('enhanced');
  $('#year').textContent = new Date().getFullYear();
  menu.hidden = false;
  function toggleMenu(open) {
    header.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) navLinks[0].focus({preventScroll:true});
  }
  menu.addEventListener('click', () => toggleMenu(!header.classList.contains('menu-open')));
  document.addEventListener('click', event => {
    if (event.target.closest('a') || !header.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!header.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  const navSections = navLinks.map(link => $(link.hash));
  function onScroll() {
    const top = window.scrollY;
    header.classList.toggle('scrolled', top > 28);
    const releaseActive = $('#release').getBoundingClientRect().top < innerHeight * .65;
    const active = navSections.filter(section => section.getBoundingClientRect().top < innerHeight * .39).pop();
    for (const [i,link] of navLinks.entries()) {
      if (active === navSections[i] && !releaseActive) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    sound.classList.toggle('floating', !music.paused && hero.getBoundingClientRect().bottom < 180);
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', () => {
    if (innerWidth > 760) toggleMenu(false);
    onScroll();
  });
  onScroll();

  // Only a direct user gesture starts the music.
  if (settings.soundEnabled !== false) {
    sound.hidden = false;
    music.volume = .55;
    function showPlayback() {
      const playing = !music.paused;
      sound.setAttribute('aria-pressed', String(playing));
      $('.sound-label').textContent = playing ? 'Sound on' : 'Sound off';
      onScroll();
    }
    sound.addEventListener('click', async () => {
      if (!music.paused) { music.pause(); return; }
      try { await music.play(); }
      catch { $('.sound-label').textContent = 'Retry sound'; }
    });
    music.addEventListener('play', showPlayback);
    music.addEventListener('pause', showPlayback);
    window.addEventListener('pagehide', () => music.pause());
  }

  function openDialog(modal) {
    lastFocus = document.activeElement;
    modal.showModal();
    document.body.classList.add('locked');
    modal.scrollTop = 0;
  }
  for (const modal of [reader, privacy]) {
    modal.querySelector('.close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const bounds = modal.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) modal.close();
    });
    modal.addEventListener('close', () => {
      document.body.classList.remove('locked');
      lastFocus?.focus({preventScroll:true});
    });
  }

  function displayPart(index) {
    current = (index + parts.length) % parts.length;
    const item = parts[current];
    $('#excerpt-part').textContent = item.part;
    $('#excerpt-title').textContent = item.title;
    $('#excerpt-text').textContent = item.text;
    $('#excerpt-art').src = item.image;
    $('#excerpt-art').alt = item.line;
    $('#counter').textContent = (current+1) + ' / ' + parts.length;
    clearTimeout(copyTimer);
    copyLabel.textContent = 'Copy excerpt';
    reader.scrollTop = 0;
  }
  function read(index) {
    displayPart(index);
    openDialog(reader);
  }
  parts.forEach((item,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'part';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', item.part + ' — Read ' + item.title);
    button.innerHTML = '<span class="window"><img alt="" loading="lazy"><span class="tiny-book"><svg class="icon" aria-hidden="true"><use href="#book-icon"/></svg></span></span><span class="name"></span><span class="line"></span>';
    button.querySelector('img').src = item.image;
    button.querySelector('.name').textContent = item.part;
    button.querySelector('.line').textContent = item.line;
    button.addEventListener('click', () => read(index));
    $('#parts').append(button);
  });
  if (parts.length > 0) {
    $('#start-reading').setAttribute('aria-haspopup', 'dialog');
    $('#start-reading').addEventListener('click', event => {
      event.preventDefault();
      read(0);
    });
  }
  $('#next').addEventListener('click', () => displayPart(current+1));
  $('#previous').addEventListener('click', () => displayPart(current-1));
  reader.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') displayPart(current+1);
    if (event.key === 'ArrowLeft') displayPart(current-1);
  });
  $('#copy').addEventListener('click', async () => {
    const item = parts[current];
    const credit = item.title === 'Confessions of a Pure Heart' ? item.title : item.title + ', Confessions of a Pure Heart';
    const quote = item.text + '\n\n— ' + credit;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Use direct selection');
      await navigator.clipboard.writeText(quote);
      copyLabel.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents($('#excerpt-text'));
      selection.removeAllRanges();
      selection.addRange(range);
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Text stays selected for manual copying. */ }
      copyLabel.textContent = copied ? 'Copied' : 'Text selected';
      if (copied) selection.removeAllRanges();
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyLabel.textContent = 'Copy excerpt'; }, 2200);
  });

  // Release options. No email entry is displayed on an unconfigured static site.
  function publicLink(value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch { /* Empty or invalid setting. */ }
    return '';
  }
  const author = settings.authorName?.trim();
  if (author) {
    $('#byline').textContent = '— ' + author;
    $('#byline').hidden = false;
  }
  const store = publicLink(settings.storeUrl);
  const signup = publicLink(settings.signupUrl);
  const connected = window.BOOK_LIST_AVAILABLE === true;
  const cta = $('#primary-release');
  const heading = $('#release-title');
  const summary = $('#release-copy');
  const details = $('#privacy-details');
  const result = $('#signup-result');
  const form = $('#signup-form');
  const sample = $('#sample');
  const releaseLabel = $('.release-link span');
  const date = settings.releaseDate?.trim();
  if (date) heading.textContent = date;
  if (store || signup || connected) sample.className = 'text-link';
  if (store || signup) {
    cta.hidden = false;
    cta.href = store || signup;
    cta.textContent = store ? 'Buy the book' : 'Get notified';
    details.hidden = false;
    details.textContent = 'The linked ' + (store ? 'bookshop' : 'signup service') + ' handles information you provide there under its own privacy policy.';
  }
  if (store) {
    heading.textContent = 'Available now';
    releaseLabel.textContent = 'Get the book';
    summary.textContent = 'Confessions of a Pure Heart';
  } else if (signup || connected) {
    releaseLabel.textContent = 'Get notified';
    $('.release-link use').setAttribute('href', '#mail-icon');
    summary.textContent = 'Receive a note when Confessions of a Pure Heart is available.';
    if (!signup) $('.signup').hidden = false;
  }
  if (connected) {
    details.hidden = false;
    details.textContent += ' When you join the release list on this page, your email address and signup time are stored in the author’s Cloudflare database for a single book release announcement.';
    $('#withdraw-note').hidden = false;
  }
  all('.privacy-link').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => openDialog(privacy));
  });

  async function send(action,body) {
    const response = await fetch('api/' + action, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),
      credentials:'omit',
      cache:'no-store',
      signal:AbortSignal.timeout(12000)
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error('Request failed');
    return data;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (!connected || button.disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    if (!/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(fields.email.trim())) {
      result.textContent = 'Please enter a complete email address.';
      return;
    }
    result.textContent = 'Saving your request…';
    button.disabled = true;
    try {
      const data = await send('subscribe',fields);
      if (!/^[a-f0-9-]{36}$/.test(data.token)) throw new Error('No receipt');
      form.reset();
      form.hidden = true;
      result.textContent = 'Thank you. If this is a new signup, save the private link below to leave the list. Existing signups keep their original link.';
      const link = document.createElement('a');
      const linkURL = new URL(location.href);
      linkURL.hash = 'remove/' + data.token;
      link.href = linkURL.href;
      link.textContent = 'Your private removal link';
      result.append(link);
    } catch {
      result.textContent = 'We couldn’t confirm your signup. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
  function removalRequest() {
    const token = location.hash.match(/^#remove\/([a-f\d-]{36})$/)?.[1];
    if (!connected || !token) return;
    location.replace('#release');
    $('.signup').hidden = false;
    form.hidden = true;
    $('.signup .small').hidden = true;
    result.textContent = 'Remove this signup from the release list? ';
    const remove = document.createElement('button');
    remove.className = 'text-link';
    remove.textContent = 'Remove my address';
    result.append(remove);
    remove.addEventListener('click',async () => {
      remove.disabled = true;
      try {
        const data = await send('remove',{token});
        result.textContent = data.removed ? 'Your address has been removed.' : 'No active signup matches this link.';
      } catch {
        remove.textContent = 'Try again';
        remove.disabled = false;
      }
    });
  }
  window.addEventListener('hashchange', removalRequest);
  removalRequest();
})();
