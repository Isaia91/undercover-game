const screens = {
  setup: document.getElementById('screen-setup'),
  pass: document.getElementById('screen-pass'),
  reveal: document.getElementById('screen-reveal'),
  discussion: document.getElementById('screen-discussion'),
  votePass: document.getElementById('screen-vote-pass'),
  voteChoose: document.getElementById('screen-vote-choose'),
  elimination: document.getElementById('screen-elimination'),
  results: document.getElementById('screen-results'),
};

function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.add('hidden'));
  screens[name].classList.remove('hidden');
  document.getElementById('btn-home').classList.toggle('hidden', name === 'setup');
}

function showError(message) {
  const banner = document.getElementById('error-banner');
  banner.textContent = message;
  banner.classList.remove('hidden');
  setTimeout(() => banner.classList.add('hidden'), 4000);
}

document.getElementById('btn-home').addEventListener('click', () => location.reload());

const game = {
  pairs: [],
  mrWhiteEnabled: true,
  players: [], // { name, role: 'civil' | 'undercover' | 'mrwhite', word, alive }
  civilWord: null,
  undercoverWord: null,
  round: 1,
  revealIndex: 0,
  voteOrder: [],
  voteTurn: 0,
  votes: new Map(),
  pendingEliminatedIndex: null,
};

fetch('/api/pairs')
  .then((res) => res.json())
  .then((pairs) => {
    game.pairs = pairs;
  })
  .catch(() => showError('Impossible de charger les mots.'));

function getUndercoverCount(total) {
  return total >= 7 ? 2 : 1;
}

// --- Configuration ---

document.getElementById('btn-count-next').addEventListener('click', () => {
  const count = Number(document.getElementById('player-count').value);
  const mrWhiteEnabled = document.getElementById('toggle-mr-white').checked;

  if (!count || count < 3) return showError('Il faut au moins 3 joueurs.');
  if (count > 16) return showError('16 joueurs maximum.');
  if (mrWhiteEnabled && count < 4) return showError('Il faut au moins 4 joueurs pour inclure Mr White.');

  game.mrWhiteEnabled = mrWhiteEnabled;

  const inputsContainer = document.getElementById('name-inputs');
  inputsContainer.innerHTML = '';
  for (let i = 1; i <= count; i++) {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 20;
    input.placeholder = `Joueur ${i}`;
    input.className = 'name-input';
    inputsContainer.appendChild(input);
  }

  document.getElementById('setup-count-section').classList.add('hidden');
  document.getElementById('setup-names-section').classList.remove('hidden');
});

document.getElementById('btn-start-round').addEventListener('click', () => {
  if (!game.pairs.length) return showError('Les mots ne sont pas encore chargés, réessaie.');

  const nameInputs = Array.from(document.querySelectorAll('.name-input'));
  const names = nameInputs.map((input, i) => input.value.trim() || `Joueur ${i + 1}`);

  assignNewRound(names);
  startRevealLoop();
});

function assignNewRound(names) {
  const pair = game.pairs[Math.floor(Math.random() * game.pairs.length)];
  const [wordA, wordB] = Math.random() < 0.5 ? pair : [pair[1], pair[0]];
  game.civilWord = wordA;
  game.undercoverWord = wordB;

  const undercoverCount = getUndercoverCount(names.length);
  const mrWhiteCount = game.mrWhiteEnabled ? 1 : 0;

  const order = names.map((_, i) => i).sort(() => Math.random() - 0.5);
  const undercoverIndexes = new Set(order.slice(0, undercoverCount));
  const mrWhiteIndexes = new Set(order.slice(undercoverCount, undercoverCount + mrWhiteCount));

  game.players = names.map((name, i) => {
    let role = 'civil';
    let word = game.civilWord;
    if (undercoverIndexes.has(i)) {
      role = 'undercover';
      word = game.undercoverWord;
    } else if (mrWhiteIndexes.has(i)) {
      role = 'mrwhite';
      word = null;
    }
    return { name, role, word, alive: true };
  });

  game.round = 1;
}

// --- Passage du téléphone + révélation ---

function startRevealLoop() {
  game.revealIndex = 0;
  showPass();
}

function showPass() {
  document.getElementById('pass-name').textContent = game.players[game.revealIndex].name;
  showScreen('pass');
}

document.getElementById('btn-pass-continue').addEventListener('click', () => {
  const player = game.players[game.revealIndex];
  const title = document.getElementById('role-title');
  const wordEl = document.getElementById('role-word');
  const desc = document.getElementById('role-desc');

  if (player.role === 'mrwhite') {
    title.textContent = 'Ton mot secret';
    wordEl.textContent = '???';
    desc.textContent = "Tu n'as aucun mot. Écoute bien les indices des autres et improvise un indice crédible à ton tour.";
  } else {
    title.textContent = 'Ton mot secret';
    wordEl.textContent = player.word;
    desc.textContent = 'Mémorise-le bien, tu ne pourras plus le revoir. À ton tour, donne un indice (un mot ou une courte phrase) sans jamais dire ce mot.';
  }

  showScreen('reveal');
});

document.getElementById('btn-role-seen').addEventListener('click', () => {
  game.revealIndex++;
  if (game.revealIndex < game.players.length) {
    showPass();
  } else {
    startDiscussion();
  }
});

// --- Discussion ---

function startDiscussion() {
  document.getElementById('discussion-round').textContent = `Tour ${game.round}`;

  const list = document.getElementById('discussion-player-list');
  list.innerHTML = '';
  game.players
    .filter((p) => p.alive)
    .forEach((p) => {
      const li = document.createElement('li');
      li.textContent = p.name;
      list.appendChild(li);
    });

  showScreen('discussion');
}

document.getElementById('btn-launch-vote').addEventListener('click', () => {
  startVoting();
});

// --- Vote ---

function startVoting() {
  game.votes = new Map();
  game.voteOrder = game.players.map((_, i) => i).filter((i) => game.players[i].alive);
  game.voteTurn = 0;
  showVotePass();
}

function showVotePass() {
  const voterIndex = game.voteOrder[game.voteTurn];
  document.getElementById('vote-pass-name').textContent = game.players[voterIndex].name;
  showScreen('votePass');
}

document.getElementById('btn-vote-pass-continue').addEventListener('click', () => {
  const voterIndex = game.voteOrder[game.voteTurn];
  const list = document.getElementById('vote-list');
  list.innerHTML = '';

  game.players.forEach((p, i) => {
    if (!p.alive || i === voterIndex) return;
    const li = document.createElement('li');
    li.textContent = p.name;
    li.addEventListener('click', () => {
      game.votes.set(voterIndex, i);
      game.voteTurn++;
      if (game.voteTurn < game.voteOrder.length) {
        showVotePass();
      } else {
        tallyVotes();
      }
    });
    list.appendChild(li);
  });

  showScreen('voteChoose');
});

function tallyVotes() {
  const aliveIndexes = game.voteOrder;
  const counts = {};
  aliveIndexes.forEach((i) => {
    counts[i] = 0;
  });
  game.votes.forEach((targetIndex) => {
    counts[targetIndex]++;
  });

  let maxVotes = -1;
  let topIndexes = [];
  aliveIndexes.forEach((i) => {
    const c = counts[i];
    if (c > maxVotes) {
      maxVotes = c;
      topIndexes = [i];
    } else if (c === maxVotes) {
      topIndexes.push(i);
    }
  });

  const tieHint = document.getElementById('elimination-tie-hint');
  const nameEl = document.getElementById('elimination-name');
  const roleEl = document.getElementById('elimination-role');
  const mrWhiteSection = document.getElementById('mr-white-guess-section');

  if (topIndexes.length > 1) {
    game.pendingEliminatedIndex = null;
    tieHint.classList.remove('hidden');
    nameEl.classList.add('hidden');
    roleEl.classList.add('hidden');
    mrWhiteSection.classList.add('hidden');
  } else {
    const eliminatedIndex = topIndexes[0];
    game.players[eliminatedIndex].alive = false;
    game.pendingEliminatedIndex = eliminatedIndex;

    const player = game.players[eliminatedIndex];
    tieHint.classList.add('hidden');
    nameEl.classList.remove('hidden');
    roleEl.classList.remove('hidden');
    nameEl.textContent = player.name;
    roleEl.textContent = `était ${roleLabel(player.role)} !`;

    mrWhiteSection.classList.toggle('hidden', player.role !== 'mrwhite');
    document.getElementById('mr-white-guess-input').value = '';
  }

  showScreen('elimination');
}

function roleLabel(role) {
  if (role === 'civil') return 'CIVIL';
  if (role === 'undercover') return 'UNDERCOVER';
  return 'MR WHITE';
}

document.getElementById('btn-mr-white-guess').addEventListener('click', () => {
  const guess = document.getElementById('mr-white-guess-input').value.trim().toLowerCase();
  if (guess === game.civilWord.toLowerCase()) {
    finalizeGame({ outcome: 'mrwhite_guess' });
  } else {
    showError('Mauvaise réponse ! La partie continue.');
  }
});

document.getElementById('btn-elimination-continue').addEventListener('click', () => {
  game.round++;

  if (game.pendingEliminatedIndex === null) {
    startDiscussion();
    return;
  }

  const outcome = checkWinCondition();
  if (outcome) {
    finalizeGame({ outcome });
  } else {
    startDiscussion();
  }
});

function checkWinCondition() {
  const aliveUndercover = game.players.filter((p) => p.alive && p.role === 'undercover').length;
  const aliveMrWhite = game.players.filter((p) => p.alive && p.role === 'mrwhite').length;
  const aliveCivil = game.players.filter((p) => p.alive && p.role === 'civil').length;

  if (aliveUndercover === 0 && aliveMrWhite === 0) return 'civils';
  if (aliveUndercover + aliveMrWhite >= aliveCivil) return 'infiltres';
  return null;
}

// --- Résultats ---

function finalizeGame({ outcome }) {
  const title = document.getElementById('result-title');
  const wordEl = document.getElementById('result-word');
  const rolesList = document.getElementById('result-roles');

  title.classList.remove('win', 'lose');
  if (outcome === 'civils') {
    title.textContent = 'Les Civils gagnent !';
    title.classList.add('win');
  } else if (outcome === 'mrwhite_guess') {
    title.textContent = 'Mr White devine le mot et gagne seul !';
    title.classList.add('lose');
  } else {
    title.textContent = 'Les infiltrés gagnent !';
    title.classList.add('lose');
  }

  wordEl.textContent = `Mot des civils : "${game.civilWord}" — Mot Undercover : "${game.undercoverWord}"`;

  rolesList.innerHTML = '';
  game.players.forEach((p) => {
    const li = document.createElement('li');
    if (!p.alive) li.classList.add('eliminated');
    const name = document.createElement('span');
    name.textContent = p.name;
    const tag = document.createElement('span');
    tag.className = `role-tag ${p.role === 'civil' ? 'civil' : p.role === 'undercover' ? 'undercover' : 'mrwhite'}`;
    tag.textContent = roleLabel(p.role);
    li.appendChild(name);
    li.appendChild(tag);
    rolesList.appendChild(li);
  });

  showScreen('results');
}

document.getElementById('btn-new-round').addEventListener('click', () => {
  const names = game.players.map((p) => p.name);
  assignNewRound(names);
  startRevealLoop();
});

document.getElementById('btn-new-game').addEventListener('click', () => {
  document.getElementById('setup-count-section').classList.remove('hidden');
  document.getElementById('setup-names-section').classList.add('hidden');
  showScreen('setup');
});
