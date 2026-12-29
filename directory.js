(() => {
  'use strict';

  const episodes = window.LATERAL_DATA?.episodes;
  if (!Array.isArray(episodes)) return;

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const byDate = [...episodes].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || '')) || Number(b.episode_number) - Number(a.episode_number)
  );

  function el(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined && value !== null) node.textContent = String(value);
    if (className) node.className = className;
    return node;
  }

  function dateLabel(value) {
    if (!value) return 'Release date unavailable';
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(date);
  }

  function guestKey(value) {
    const initial = String(value).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[A-Za-z]/);
    return initial ? initial[0].toUpperCase() : '#';
  }

  function guestSlug(value) {
    return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guest';
  }

  function sortedGuestNames() {
    return [...new Set(episodes.flatMap(item => item.guests || []))]
      .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) || a.localeCompare(b, 'en'));
  }

  function guestAnchorMap(names) {
    return new Map(names.map((name, index) => [name, `guest-${index + 1}-${guestSlug(name)}`]));
  }

  function questionSearchUrl(episodeNumber) {
    return `./?episode=${encodeURIComponent(episodeNumber)}#browse`;
  }

  function episodeTitleLink(episode) {
    const link = el('a', episode.title || `Episode ${episode.episode_number}`);
    link.href = episode.source_url || `https://lateralcast.com/episodes/${episode.episode_number}/`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function renderEpisodes() {
    const list = document.getElementById('episode-list');
    const count = document.getElementById('episode-directory-count');
    if (!list || !count) return;
    count.textContent = `${byDate.length} episodes`;
    const guestAnchors = new Map();
    for (const [name, anchor] of guestAnchorMap(sortedGuestNames())) guestAnchors.set(name, anchor);

    for (const episode of byDate) {
      const card = el('article', null, 'episode-row');
      card.id = `episode-${episode.episode_number}`;
      const artwork = el('img', null, 'episode-artwork');
      artwork.src = `https://lateralcast.com/episodes/images/${episode.episode_number}.webp`;
      artwork.alt = `Artwork for episode ${episode.episode_number}: ${episode.title || 'Untitled episode'}`;
      artwork.loading = 'lazy';
      artwork.decoding = 'async';
      artwork.addEventListener('error', () => artwork.remove(), { once: true });
      const copy = el('div', null, 'episode-copy');
      copy.append(el('p', `EPISODE ${episode.episode_number}`, 'directory-kicker'));
      const heading = el('h2');
      heading.append(episodeTitleLink(episode));
      copy.append(heading);
      const meta = el('p', dateLabel(episode.date), 'episode-date');
      copy.append(meta);
      const guestList = el('ul', null, 'guest-pills');
      for (const name of episode.guests || []) {
        const item = el('li');
        const link = el('a', name);
        const anchor = guestAnchors.get(name);
        link.href = anchor ? `./guests.html#${anchor}` : './guests.html';
        item.append(link);
        guestList.append(item);
      }
      copy.append(guestList);
      const actions = el('div', null, 'episode-actions');
      const questionsLink = el('a', 'See episode questions', 'episode-page-link');
      questionsLink.href = questionSearchUrl(episode.episode_number);
      actions.append(questionsLink);
      const official = el('a', 'View episode details ↗', 'episode-page-link');
      official.href = `https://lateralcast.com/episodes/${episode.episode_number}/`;
      official.target = '_blank';
      official.rel = 'noopener noreferrer';
      actions.append(official);
      card.append(artwork, copy, actions);
      list.append(card);
    }
  }

  function renderGuests() {
    const list = document.getElementById('guest-list');
    const index = document.getElementById('alphabet-index');
    const count = document.getElementById('guest-directory-count');
    if (!list || !index || !count) return;
    const appearances = new Map();
    for (const episode of episodes) {
      for (const name of episode.guests || []) {
        if (!appearances.has(name)) appearances.set(name, []);
        appearances.get(name).push(episode);
      }
    }
    const guestNames = [...appearances.keys()].sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' }) || a.localeCompare(b, 'en')
    );
    const guestAnchors = guestAnchorMap(guestNames);
    const byLetter = new Map();
    for (const name of guestNames) {
      const key = guestKey(name);
      if (!byLetter.has(key)) byLetter.set(key, []);
      byLetter.get(key).push(name);
    }

    count.textContent = `${guestNames.length} guests`;
    for (const letter of letters) {
      const link = el(byLetter.has(letter) ? 'a' : 'span', letter, `alphabet-letter${byLetter.has(letter) ? '' : ' unavailable'}`);
      if (byLetter.has(letter)) link.href = `#letter-${letter}`;
      else link.setAttribute('aria-disabled', 'true');
      index.append(link);
    }
    if (byLetter.has('#')) {
      const link = el('a', '#', 'alphabet-letter');
      link.href = '#letter-other';
      index.append(link);
    }

    for (const letter of [...letters.filter(item => byLetter.has(item)), ...(byLetter.has('#') ? ['#'] : [])]) {
      const section = el('section', null, 'guest-letter-group');
      const heading = el('h2', letter);
      heading.id = letter === '#' ? 'letter-other' : `letter-${letter}`;
      section.append(heading);
      for (const name of byLetter.get(letter) || []) {
        const card = el('article', null, 'guest-row');
        card.id = guestAnchors.get(name);
        card.append(el('h3', name));
        const list = el('ul', null, 'guest-episode-list');
        const guestEpisodes = appearances.get(name).slice().sort((a, b) =>
          String(b.date || '').localeCompare(String(a.date || '')) || Number(b.episode_number) - Number(a.episode_number)
        );
        for (const episode of guestEpisodes) {
          const item = el('li');
          const link = el('a', `EP ${episode.episode_number} · ${episode.title || 'Untitled episode'}`);
          link.href = questionSearchUrl(episode.episode_number);
          item.append(link, el('span', dateLabel(episode.date), 'guest-episode-date'));
          list.append(item);
        }
        card.append(list);
        section.append(card);
      }
      list.append(section);
    }
  }

  renderEpisodes();
  renderGuests();
  if (window.location.hash) {
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    window.setTimeout(() => document.getElementById(targetId)?.scrollIntoView(), 0);
  }
})();
