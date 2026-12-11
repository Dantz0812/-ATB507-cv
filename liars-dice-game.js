const get = (id) => document.getElementById(`dice-${id}`);
const playerSelect = get('players');
const sceneSelect = get('scene');
const start = get('start');
const game = get('game');
const seats = get('seats');
const cupSelect = get('cup');
const skinSelect = get('skin');
const art = 'assets/liars-dice';
const portraits = ['p0_linzhixia', 'p1_wenbailu', 'p2_chenqiao', 'p3_afeng', 'p4_zhoushu'];
const positions = {
  3: ['near', 'far-left', 'far-right'],
  4: ['near', 'far-left', 'far-right', 'right'],
  5: ['near', 'left', 'far-left', 'far-right', 'right'],
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const countSelect = get('count');
const faceSelect = get('face');
const bidButton = get('bid');
const openButton = get('open');
const splitButton = get('split');
const counterButton = get('counter');
const faces = [1, 2, 3, 4, 5, 6];
const dicePerPlayer = 5;
const name = (seat) => seat === 0 ? '你' : `电脑 ${seat}`;

let hands = [];
let penalties = [];
let round = 0;
let turn = 0;
let call;
let challenger;
let loser;
let phase = 'idle';
let wild = true;
let aiTimer;
let peeking = false;

const minimum = () => hands.length + 1;
const total = () => hands.length * dicePerPlayer;
const canRaise = (count, face) =>
  count >= minimum() && count <= total() &&
  (!call || count > call.count || (count === call.count && face > call.face));
const canChallenge = (seat) => phase === 'bid' && call && call.seat !== seat;
const matches = (die, face) => die === face || (wild && die === 1);
const describe = ({ count, face }) => `${count} 个 ${face} 点`;

function render(message) {
  if (message !== undefined) get('status').textContent = message;
  get('round').textContent = `第 ${round} 轮 · ${wild ? '1 点百搭' : '1 点只算自身'}`;
  game.dataset.phase = phase;
  seats.replaceChildren(...hands.map((hand, seat) => {
    const item = document.createElement('li');
    item.className = `dice-seat dice-seat--${positions[hands.length][seat]}`;
    item.classList.toggle('is-turn', ['bid', 'response'].includes(phase) && seat === turn);
    const visible = phase === 'done' || (seat === 0 && peeking);
    item.classList.toggle('is-open', visible);

    const label = document.createElement('div');
    label.className = 'dice-player';
    label.append(image(`avatars/${portraits[seat]}.png`, ''), document.createTextNode(`${name(seat)} · ${penalties[seat] / 2} 杯`));

    const props = document.createElement('div');
    props.className = 'dice-props';
    const cup = document.createElement(seat === 0 ? 'button' : 'div');
    cup.className = 'dice-cup';
    if (seat === 0) {
      cup.type = 'button';
      cup.disabled = phase === 'shaking' || phase === 'done';
      cup.setAttribute('aria-label', '查看或盖回自己的骰子');
      cup.setAttribute('aria-pressed', String(visible));
      cup.addEventListener('click', () => {
        peeking = !peeking;
        render();
        seats.querySelector('button.dice-cup').focus();
      });
    }
    cup.append(image(`cups/cup_${cupSelect.value}.png`, ''));
    props.append(image('drink.png', '', 'dice-drink'), cup);

    const dice = document.createElement('span');
    dice.className = 'dice-hand';
    if (visible) {
      for (const value of hand) {
        const die = image(`dice/style${skinSelect.value}/face_${value}.png`, `${value} 点`);
        die.classList.toggle('is-match', phase === 'done' && matches(value, call.face));
        dice.append(die);
      }
    }
    props.append(dice);
    item.append(label, props);
    return item;
  }));
  updateControls();
}

function image(path, alt, className = '') {
  const img = document.createElement('img');
  img.src = `${art}/${path}`;
  img.alt = alt;
  img.className = className;
  img.draggable = false;
  return img;
}

function updateControls() {
  const humanTurn = phase === 'bid' && turn === 0;
  const responding = phase === 'response' && turn === 0;
  countSelect.disabled = faceSelect.disabled = !humanTurn;
  bidButton.disabled = !humanTurn || !canRaise(Number(countSelect.value), Number(faceSelect.value));
  openButton.disabled = !responding && !canChallenge(0);
  splitButton.disabled = !canChallenge(0);
  counterButton.disabled = !responding;
  start.disabled = phase !== 'done';
  start.textContent = phase === 'done' ? '下一轮' : '对局进行中';
}

function beginRound() {
  if (phase !== 'idle' && phase !== 'done') return;
  if (phase === 'idle') penalties = Array(Number(playerSelect.value)).fill(0);
  clearTimeout(aiTimer);
  playerSelect.disabled = true;
  hands = penalties.map(() => Array.from({ length: dicePerPlayer }, () => 1 + Math.floor(Math.random() * 6)));
  turn = loser ?? 0;
  call = undefined;
  wild = true;
  phase = 'shaking';
  peeking = false;
  round++;
  get('controls').hidden = false;
  countSelect.replaceChildren(...Array.from({ length: total() - minimum() + 1 }, (_, i) => new Option(i + minimum())));
  faceSelect.value = '2';
  render('正在摇骰…');
  setTimeout(() => {
    phase = 'bid';
    render(`${name(turn)}先叫点。点自己的骰盅可查看私骰。`);
    scheduleAi();
  }, reducedMotion.matches ? 0 : 700);
}

function raise(seat, count, face) {
  if (phase !== 'bid' || turn !== seat || !canRaise(count, face)) return;
  call = { seat, count, face };
  if (face === 1) wild = false;
  turn = (turn + 1) % hands.length;
  if (face === 6) {
    countSelect.value = String(Math.min(count + 1, total()));
    faceSelect.value = count === total() ? '6' : '1';
  } else {
    countSelect.value = String(count);
    faceSelect.value = String(face + 1);
  }
  render(`${name(seat)}叫了 ${describe(call)}。轮到${name(turn)}叫点。`);
  speak(seat, `count_${count}`, `face_${face}`);
  scheduleAi();
}

function split(seat) {
  if (!canChallenge(seat)) return;
  challenger = seat;
  turn = call.seat;
  phase = 'response';
  render(`${name(seat)}对 ${describe(call)} 劈盅。${name(turn)}可以开盅或反劈。`);
  speak(seat, 'split_1');
  scheduleAi();
}

function settle(seat, multiplier) {
  const responding = phase === 'response' && seat === turn;
  if (multiplier === 1 ? !canChallenge(seat) : !responding) return;
  clearTimeout(aiTimer);
  const opponent = responding ? challenger : seat;
  const actual = hands.flat().filter((die) => matches(die, call.face)).length;
  const callerWins = actual >= call.count;
  loser = callerWins ? opponent : call.seat;
  const winner = callerWins ? call.seat : opponent;
  penalties[loser] += multiplier;
  phase = 'done';
  const cue = multiplier === 4 ? 'counterSplit_1' : responding ? 'acceptSplit_1' : 'challenge_1';
  speak(seat, cue);
  render(`${name(seat)}${multiplier === 4 ? '反劈' : '开盅'}！叫点是 ${describe(call)}，实际有 ${actual} 个。${name(winner)}赢，${name(loser)}记 ${multiplier / 2} 杯。`);
}

function scheduleAi() {
  clearTimeout(aiTimer);
  if (turn === 0) return;
  aiTimer = setTimeout(playAi, 850);
}

function playAi() {
  const seat = turn;
  const expected = (face) => hands[seat].filter((die) => matches(die, face)).length +
    (total() - dicePerPlayer) * (wild && face !== 1 ? 2 : 1) / 6;

  if (phase === 'response') {
    settle(seat, expected(call.face) >= call.count + 0.5 && Math.random() < 0.65 ? 4 : 2);
    return;
  }

  const candidates = faces.map((face) => {
    const count = call ? call.count + Number(face <= call.face) : minimum();
    return { count, face, score: expected(face) - count + Math.random() * 1.3 };
  }).filter(({ count, face }) => canRaise(count, face));
  candidates.sort((a, b) => b.score - a.score);
  const excess = call ? call.count - expected(call.face) : 0;
  if (!candidates.length || excess > 1.4 || (call && excess > -0.3 && Math.random() < 0.35)) {
    if (excess > 1.4 && Math.random() < 0.55) split(seat);
    else settle(seat, 1);
    return;
  }
  raise(seat, candidates[0].count, candidates[0].face);
}

const music = get('music');
const sound = get('sound');
music.volume = 0.4;
let started = false;
let voiceContext;
let clipIndex;
let voiceRequest = 0;
const voiceBuffers = new Map();
let activeSpeech = [];

function stopSpeech() {
  voiceRequest++;
  for (const source of activeSpeech) source.stop();
  activeSpeech = [];
}

function loadVoice(seat) {
  if (!voiceBuffers.has(seat)) {
    const buffer = fetch(`${art}/voices/${seat}.wav`)
      .then(response => {
        if (!response.ok) throw new Error('Could not load voice');
        return response.arrayBuffer();
      })
      .then(bytes => voiceContext.decodeAudioData(bytes))
      .catch(error => {
        voiceBuffers.delete(seat);
        throw error;
      });
    voiceBuffers.set(seat, buffer);
  }
  return voiceBuffers.get(seat);
}

function prepareVoices() {
  if (!window.AudioContext) return;
  voiceContext ??= new AudioContext();
  voiceContext.resume().catch(() => {});
  clipIndex ??= fetch(`${art}/voices/clips.json`).then(response => response.json());
  clipIndex.catch(() => { clipIndex = undefined; });
  for (let seat = 0; seat < Number(playerSelect.value); seat++) {
    loadVoice(seat).catch(() => {});
  }
}

async function speak(seat, ...cues) {
  if (music.muted || !voiceContext) return;
  stopSpeech();
  const request = voiceRequest;
  try {
    const [index, buffer] = await Promise.all([clipIndex, loadVoice(seat)]);
    if (request !== voiceRequest || music.muted) return;
    let when = voiceContext.currentTime;
    for (const cue of cues) {
      const [offset, duration] = index[seat][cue];
      const source = voiceContext.createBufferSource();
      source.buffer = buffer;
      source.connect(voiceContext.destination);
      source.addEventListener('ended', () => {
        activeSpeech = activeSpeech.filter(item => item !== source);
        source.disconnect();
      });
      source.start(when, offset, duration);
      activeSpeech.push(source);
      when += duration;
    }
  } catch {
    // Gameplay remains available when audio is unavailable.
  }
}

function playMusic() {
  if (!music.muted && music.paused) music.play().catch(() => {});
}

sound.addEventListener('click', () => {
  music.muted = !music.muted;
  sound.setAttribute('aria-pressed', String(music.muted));
  if (music.muted) stopSpeech();
  else if (started) {
    playMusic();
    prepareVoices();
  }
});

start.addEventListener('click', () => {
  started = true;
  stopSpeech();
  playMusic();
  if (!music.muted) prepareVoices();
  beginRound();
});
bidButton.addEventListener('click', () => raise(0, Number(countSelect.value), Number(faceSelect.value)));
openButton.addEventListener('click', () => settle(0, phase === 'response' ? 2 : 1));
splitButton.addEventListener('click', () => split(0));
counterButton.addEventListener('click', () => settle(0, 4));
countSelect.addEventListener('change', updateControls);
faceSelect.addEventListener('change', updateControls);
cupSelect.addEventListener('change', () => {
  for (const img of seats.querySelectorAll('.dice-cup img')) {
    img.src = `${art}/cups/cup_${cupSelect.value}.png`;
  }
});
skinSelect.addEventListener('change', () => {
  for (const img of seats.querySelectorAll('.dice-hand img')) {
    img.src = img.src.replace(/style[0-5]\//, `style${skinSelect.value}/`);
  }
});
sceneSelect.addEventListener('change', () => {
  game.style.setProperty('--table-animated', `url("${art}/${sceneSelect.value}.webp")`);
  game.style.setProperty('--table-still', `url("${art}/${sceneSelect.value}.jpg")`);
});
