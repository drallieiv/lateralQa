(() => {
  'use strict';

  const PAGE_SIZE = 12;
  const SEARCH_DEBOUNCE_MS = 120;
  const data = window.LATERAL_DATA;
  const searchInput = document.getElementById('search-input');
  const episodeFilter = document.getElementById('episode-filter');
  const typeFilter = document.getElementById('type-filter');
  const questionList = document.getElementById('question-list');
  const status = document.getElementById('results-status');
  const emptyState = document.getElementById('empty-state');
  const loadMoreButton = document.getElementById('load-more');
  const agentToolsStatus = document.getElementById('agent-tools-status');
  const focusAnnouncer = document.getElementById('focus-announcer');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!data || !Array.isArray(data.episodes) || !Array.isArray(data.questions)) {
    status.textContent = 'The archive data did not load. Rebuild the site package and try again.';
    return;
  }

  const episodes = [...data.episodes].sort((a, b) => b.episode_number - a.episode_number);
  const episodeByNumber = new Map(episodes.map(episode => [Number(episode.episode_number), episode]));
  const questions = [...data.questions].sort((a, b) =>
    Number(b.episode_number) - Number(a.episode_number) || Number(a.question_number) - Number(b.question_number)
  );
  let matchingQuestions = [];
  let renderedCount = 0;

  function text(tag, value, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined && value !== null) element.textContent = String(value);
    return element;
  }

  function episodeDate(value) {
    if (!value) return '';
    const parsed = new Date(`${value}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed);
  }

  function segmentLabel(kind) {
    return ({ opening_teaser: 'Opening teaser', main: 'Main question', bonus: 'Bonus' })[kind] || 'Question';
  }

  function matchesFilters(question, query, episodeNumber, segmentType) {
    if (episodeNumber && Number(question.episode_number) !== Number(episodeNumber)) return false;
    if (segmentType && question.segment_type !== segmentType) return false;
    if (!query) return true;
    const episode = episodeByNumber.get(Number(question.episode_number)) || {};
    const searchable = [
      question.question, question.answer,
      ...(Array.isArray(question.clues) ? question.clues : []),
      episode.title, ...(Array.isArray(episode.guests) ? episode.guests : []),
      question.question_id, question.segment_type
    ].filter(Boolean).join(' ').toLocaleLowerCase();
    return searchable.includes(query.toLocaleLowerCase());
  }

  function currentMatches() {
    const query = searchInput.value.trim();
    return questions.filter(question => matchesFilters(question, query, episodeFilter.value, typeFilter.value));
  }

  function createQuestionCard(question) {
    const episode = episodeByNumber.get(Number(question.episode_number)) || {};
    const card = text('article', null, 'question-card');
    card.id = `question-${question.question_id}`;
    card.dataset.questionId = question.question_id;

    const cardHeading = text('div', null, 'card-heading');
    cardHeading.append(text('span', `EP ${question.episode_number} · Q${question.question_number}`, 'question-number'));
    const chip = text('span', segmentLabel(question.segment_type), `segment-chip${question.segment_type === 'bonus' ? ' bonus' : ''}`);
    cardHeading.append(chip);
    card.append(cardHeading);
    card.append(text('h3', question.question));

    const meta = text('div', null, 'card-meta');
    meta.append(text('span', episode.title || `Episode ${question.episode_number}`, 'episode-title'));
    if (episode.date) meta.append(text('span', episodeDate(episode.date)));
    card.append(meta);

    const actions = text('div', null, 'card-actions');
    const clueDetails = document.createElement('details');
    const clueCount = Array.isArray(question.clues) ? question.clues.length : 0;
    clueDetails.append(text('summary', `Show clues · ${clueCount}`));
    if (clueCount) {
      const clueList = text('ol', null, 'clue-list');
      for (const clue of question.clues) clueList.append(text('li', clue));
      clueDetails.append(clueList);
    } else {
      clueDetails.append(text('p', 'No clue notes are available for this record.', 'clue-list'));
    }
    actions.append(clueDetails);

    const answerButton = text('button', 'Reveal answer', 'answer-toggle');
    answerButton.type = 'button';
    answerButton.setAttribute('aria-expanded', 'false');
    const answerText = text('p', question.answer || 'No answer is available for this record.', 'answer-text');
    answerText.hidden = true;
    answerButton.addEventListener('click', () => {
      const expanded = answerButton.getAttribute('aria-expanded') === 'true';
      answerButton.setAttribute('aria-expanded', String(!expanded));
      answerButton.textContent = expanded ? 'Reveal answer' : 'Hide answer';
      answerText.hidden = expanded;
    });
    actions.append(answerButton, answerText);
    card.append(actions);

    const footer = text('div', null, 'card-footer');
    const guests = Array.isArray(episode.guests) ? episode.guests.join(' · ') : '';
    footer.append(text('span', guests ? `With ${guests}` : ''));
    const source = document.createElement('a');
    source.href = episode.source_url || `https://lateralcast.com/episodes/${question.episode_number}/`;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = 'Official episode page ↗';
    footer.append(source);
    card.append(footer);
    return card;
  }

  function updateResults(reset = true) {
    matchingQuestions = currentMatches();
    if (reset) {
      questionList.replaceChildren();
      renderedCount = 0;
    }
    const next = matchingQuestions.slice(renderedCount, renderedCount + PAGE_SIZE);
    for (const question of next) questionList.append(createQuestionCard(question));
    renderedCount += next.length;
    const total = matchingQuestions.length;
    status.textContent = total === 1
      ? '1 question found'
      : `Showing ${Math.min(renderedCount, total)} of ${total} questions`;
    emptyState.hidden = total !== 0;
    loadMoreButton.hidden = renderedCount >= total;
  }

  function fillEpisodeFilter() {
    for (const episode of episodes) {
      const option = document.createElement('option');
      option.value = String(episode.episode_number);
      option.textContent = `Episode ${episode.episode_number} · ${episode.title}`;
      episodeFilter.append(option);
    }
  }

  function announce(text) {
    if (!focusAnnouncer) return;
    focusAnnouncer.textContent = '';
    window.setTimeout(() => { focusAnnouncer.textContent = text; }, 40);
  }

  function focusQuestion(questionId, label) {
    const question = questions.find(item => item.question_id === questionId);
    if (!question) return null;
    searchInput.value = '';
    episodeFilter.value = String(question.episode_number);
    typeFilter.value = '';
    updateResults(true);
    const card = document.getElementById(`question-${questionId}`);
    if (card) {
      card.classList.add('card-focus');
      card.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      window.setTimeout(() => card.classList.remove('card-focus'), 2400);
    }
    if (label) announce(`${label}: EP ${question.episode_number} · Q${question.question_number}`);
    return question;
  }

  fillEpisodeFilter();
  const requestedEpisode = new URLSearchParams(window.location.search).get('episode');
  if (requestedEpisode && /^\d+$/.test(requestedEpisode) && episodeByNumber.has(Number(requestedEpisode))) {
    episodeFilter.value = String(Number(requestedEpisode));
  }
  document.getElementById('episode-total').textContent = String(episodes.length);
  document.getElementById('question-total').textContent = String(questions.length);
  const guests = new Set(episodes.flatMap(episode => episode.guests || []));
  document.getElementById('guest-total').textContent = String(guests.size);
  updateResults();

  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => updateResults(true), SEARCH_DEBOUNCE_MS);
  });
  episodeFilter.addEventListener('change', () => updateResults(true));
  typeFilter.addEventListener('change', () => updateResults(true));
  loadMoreButton.addEventListener('click', () => updateResults(false));
  document.getElementById('clear-button').addEventListener('click', () => {
    window.clearTimeout(searchTimer);
    searchInput.value = '';
    episodeFilter.value = '';
    typeFilter.value = '';
    updateResults(true);
    searchInput.focus();
  });
  document.getElementById('random-button').addEventListener('click', () => {
    const pool = currentMatches().length ? currentMatches() : questions;
    const question = pool[Math.floor(Math.random() * pool.length)];
    if (question) focusQuestion(question.question_id, 'Random question');
  });

  function registerWebMCPTools() {
    const modelContext = document.modelContext;
    if (!window.isSecureContext) {
      agentToolsStatus.textContent = 'WebMCP is unavailable because this page is not in a secure context. Open the deployed HTTPS page (or localhost for local testing).';
      return;
    }
    if (!modelContext || typeof modelContext.registerTool !== 'function') {
      agentToolsStatus.textContent = 'WebMCP API is not exposed here. In Chrome, use Chromium 146+, enable chrome://flags/#enable-webmcp-testing, then relaunch. Chrome has no universal tools menu; use a WebMCP-capable agent/client.';
      return;
    }

    const controller = new AbortController();
    const tools = [
      {
        name: 'list_lateral_episodes',
        description: 'List the episode metadata and question counts in this Lateral archive.',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => JSON.stringify(episodes.map(episode => ({
          episode_number: episode.episode_number,
          title: episode.title,
          date: episode.date,
          guests: episode.guests,
          question_count: questions.filter(question => Number(question.episode_number) === Number(episode.episode_number)).length,
          source_url: episode.source_url
        }))),
        annotations: { readOnlyHint: true, untrustedContentHint: true }
      },
      {
        name: 'search_lateral_questions',
        description: 'Search this curated Lateral archive by question, answer, clue, guest, or episode. Results can include clue notes and answers when requested.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Words or phrase to search across prompts, clues, answers, guests, and episode titles.' },
            episode_number: { type: 'integer', description: 'Restrict results to one episode number.' },
            segment_type: { type: 'string', enum: ['opening_teaser', 'main', 'bonus'], description: 'Restrict results to an opening teaser, main question, or bonus segment.' },
            include_clues: { type: 'boolean', description: 'Include the paraphrased clue notes in returned question records.' },
            include_answers: { type: 'boolean', description: 'Include exact answer wording in returned question records.' },
            limit: { type: 'integer', description: 'Maximum number of records to return, from 1 to 10.' }
          }
        },
        execute: async input => {
          const query = typeof input.query === 'string' ? input.query.trim() : '';
          const episodeNumber = Number.isInteger(input.episode_number) ? input.episode_number : '';
          const segmentType = ['opening_teaser', 'main', 'bonus'].includes(input.segment_type) ? input.segment_type : '';
          const results = questions.filter(question => matchesFilters(question, query, episodeNumber, segmentType));
          searchInput.value = query;
          episodeFilter.value = episodeNumber ? String(episodeNumber) : '';
          typeFilter.value = segmentType;
          updateResults(true);
          const limit = Math.max(1, Math.min(10, Number.isInteger(input.limit) ? input.limit : 5));
          const records = results.slice(0, limit).map(question => {
            const episode = episodeByNumber.get(Number(question.episode_number)) || {};
            const record = {
              question_id: question.question_id,
              episode_number: question.episode_number,
              episode_title: episode.title || '',
              question_number: question.question_number,
              segment_type: question.segment_type,
              question: question.question
            };
            if (input.include_clues === true) record.clues = question.clues || [];
            if (input.include_answers === true) record.answer = question.answer || '';
            return record;
          });
          return JSON.stringify({ total_matches: results.length, returned: records.length, results: records });
        },
        annotations: { readOnlyHint: true, untrustedContentHint: true }
      },
      {
        name: 'get_lateral_question',
        description: 'Retrieve one question by its archive ID, including its exact transcript wording and paraphrased clue notes.',
        inputSchema: {
          type: 'object',
          properties: { question_id: { type: 'string', description: 'Archive question identifier, for example 219-02.' } },
          required: ['question_id']
        },
        execute: async input => {
          const id = typeof input.question_id === 'string' ? input.question_id.trim() : '';
          const question = questions.find(item => item.question_id === id);
          if (!question) return JSON.stringify({ error: `No question found with ID ${id || '(empty)'}.` });
          const episode = episodeByNumber.get(Number(question.episode_number)) || {};
          focusQuestion(id, 'Showing question');
          return JSON.stringify({
            question_id: question.question_id,
            episode: { episode_number: episode.episode_number, title: episode.title, date: episode.date, guests: episode.guests, source_url: episode.source_url },
            question_number: question.question_number,
            segment_type: question.segment_type,
            question: question.question,
            clues: question.clues || [],
            answer: question.answer || ''
          });
        },
        annotations: { readOnlyHint: true, untrustedContentHint: true }
      }
    ];

    (async () => {
      try {
        await Promise.all(tools.map(tool => modelContext.registerTool(tool, { signal: controller.signal })));
        if (typeof modelContext.getTools === 'function') {
          const available = await modelContext.getTools();
          const availableNames = new Set(available.map(tool => tool.name));
          const missing = tools.filter(tool => !availableNames.has(tool.name)).map(tool => tool.name);
          if (missing.length) throw new Error(`Registration read-back did not find: ${missing.join(', ')}`);
          agentToolsStatus.textContent = `Verified ${tools.length} registered tools: ${tools.map(tool => tool.name).join(', ')}.`;
        } else {
          agentToolsStatus.textContent = `Registered ${tools.length} read-only tools. This browser does not expose getTools() for verification.`;
        }
      } catch (error) {
        controller.abort();
        agentToolsStatus.textContent = 'WebMCP could not register in this browser. The regular archive remains available.';
        console.info('WebMCP registration unavailable:', error);
      }
    })();
    window.addEventListener('pagehide', () => controller.abort(), { once: true });
  }

  registerWebMCPTools();
})();
