const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const PORT = parseInt(process.env.TRIVIAL_PORT || '3100');
const QUESTIONS_DIR = process.env.QUESTIONS_DIR || '/resources/trivial/questions';
const USERS_DIR = process.env.USERS_DIR || '/resources/trivial/users';

const CONFIG = {
  questionTime: parseInt(process.env.TRIVIAL_QUESTION_TIME || '30'),
  revealTime: parseInt(process.env.TRIVIAL_REVEAL_TIME || '5'),
  notesTime: parseInt(process.env.TRIVIAL_NOTES_TIME || '5'),
  showNotes: ['on', 'true', '1'].includes((process.env.TRIVIAL_NOTES || 'on').toLowerCase()),
  oneResponse: ['on', 'true', '1'].includes((process.env.TRIVIAL_ONE_RESPONSE || 'off').toLowerCase()),
  responseMode: (process.env.TRIVIAL_RESPONSE_MODE || 'strict').toLowerCase(),
  maxQuestions: parseInt(process.env.TRIVIAL_MAX_QUESTIONS || '0'),
};

console.log('[trivial] config:', CONFIG);

const app = express();
app.use(express.json());

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdirSync(USERS_DIR, { recursive: true });
      cb(null, USERS_DIR);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      const name = path.basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .substring(0, 50);
      cb(null, `${name}_${Date.now()}${ext}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, /\.(png|jpg|jpeg|gif|webp)$/i.test(file.originalname));
  }
});

app.get('/api/avatars', (req, res) => {
  try {
    const files = fs.readdirSync(USERS_DIR).filter(f => /\.(png|jpg|jpeg|gif|webp)$/i.test(f));
    res.json({ avatars: files });
  } catch { res.json({ avatars: [] }); }
});

app.post('/api/avatars', upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  res.json({ filename: req.file.filename });
});

app.get('/api/questions', (req, res) => {
  try {
    const files = fs.readdirSync(QUESTIONS_DIR).filter(f => f.endsWith('.json')).map(f => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(QUESTIONS_DIR, f), 'utf-8'));
        const qs = Array.isArray(data) ? data : (data.questions || []);
        return { file: f, title: data.title || path.basename(f, '.json'), count: qs.length };
      } catch { return { file: f, title: path.basename(f, '.json'), count: 0 }; }
    });
    res.json({ files, config: CONFIG });
  } catch { res.json({ files: [], config: CONFIG }); }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const rooms = new Map();
let playerCounter = 0;

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateCode() : code;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadQuestions(fileNames) {
  const all = [];
  const files = fileNames && fileNames.length > 0
    ? fileNames
    : fs.readdirSync(QUESTIONS_DIR).filter(f => f.endsWith('.json'));
  for (const f of files) {
    try {
      const raw = fs.readFileSync(path.join(QUESTIONS_DIR, f), 'utf-8');
      const data = JSON.parse(raw);
      const qs = Array.isArray(data) ? data : (data.questions || []);
      const title = data.title || path.basename(f, '.json');
      for (const q of qs) {
        const correct = [];
        q.answers.forEach((a, i) => { if (a.val === 'correct') correct.push(i); });
        all.push({
          question: q.question,
          answers: q.answers.map(a => a.text),
          correct,
          file: q.file || null,
          fileType: q.fileType || (q.file ? 'image' : null),
          notes: q.notes || null,
          layout: q.layout || (q.file ? 'media-left' : 'text'),
          category: title,
          points: q.points || 1,
        });
      }
    } catch (e) { console.error(`[trivial] error loading ${f}:`, e.message); }
  }
  return shuffle(all);
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    locked: room.locked,
    state: room.state,
    players: Array.from(room.players.values()).map(p => ({
      id: p.id, name: p.name, avatar: p.avatar, score: p.score,
      connected: p.connected, answered: p.answer !== null
    })),
    currentQuestion: room.currentQuestion,
    totalQuestions: room.questions.length,
    timeLeft: room.timeLeft,
    questionFiles: room.questionFiles,
  };
}

function serializeQuestion(room) {
  const q = room.questions[room.currentQuestion];
  return {
    index: room.currentQuestion,
    total: room.questions.length,
    question: q.question,
    answers: q.answers,
    file: q.file,
    fileType: q.fileType,
    layout: q.layout,
    category: q.category,
    timeLeft: room.timeLeft,
  };
}

function broadcast(room, msg) {
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.connected && p.ws.readyState === 1) {
      try { p.ws.send(data); } catch {}
    }
  }
}

function send(ws, msg) {
  if (ws.readyState === 1) {
    try { ws.send(JSON.stringify(msg)); } catch {}
  }
}

function clearRoomTimer(room) {
  if (room.timer) { clearInterval(room.timer); room.timer = null; }
  if (room.phaseTimeout) { clearTimeout(room.phaseTimeout); room.phaseTimeout = null; }
}

function checkAllAnswered(room) {
  if (!CONFIG.oneResponse) return false;
  const activePlayers = Array.from(room.players.values()).filter(p => p.connected);
  return activePlayers.length > 0 && activePlayers.every(p => p.answer !== null);
}

function startQuestionTimer(room) {
  room.timeLeft = CONFIG.questionTime;
  broadcast(room, { type: 'question', ...serializeQuestion(room) });

  room.timer = setInterval(() => {
    room.timeLeft--;
    broadcast(room, { type: 'timer', timeLeft: room.timeLeft });
    if (room.timeLeft <= 0) {
      clearRoomTimer(room);
      revealAnswer(room);
    }
  }, 1000);
}

function revealAnswer(room) {
  clearRoomTimer(room);
  room.state = 'reveal';
  const q = room.questions[room.currentQuestion];

  const playerResponses = [];
  for (const p of room.players.values()) {
    const isCorrect = p.answer !== null && q.correct.includes(p.answer);
    if (isCorrect) p.score += q.points;
    playerResponses.push({
      id: p.id, name: p.name, avatar: p.avatar,
      answer: p.answer, answerText: p.answer !== null ? q.answers[p.answer] : null,
      correct: isCorrect, score: p.score
    });
  }

  broadcast(room, {
    type: 'reveal',
    question: q.question,
    answers: q.answers,
    correct: q.correct,
    playerResponses,
    scores: playerResponses.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score })),
  });

  room.phaseTimeout = setTimeout(() => {
    if (CONFIG.showNotes && q.notes) {
      showNotes(room, q.notes);
    } else {
      nextQuestion(room);
    }
  }, CONFIG.revealTime * 1000);
}

function showNotes(room, notes) {
  room.state = 'notes';
  room.timeLeft = CONFIG.notesTime;
  broadcast(room, { type: 'notes', notes, timeLeft: room.timeLeft });

  room.timer = setInterval(() => {
    room.timeLeft--;
    if (room.timeLeft <= 0) {
      clearRoomTimer(room);
      nextQuestion(room);
    }
  }, 1000);
}

function nextQuestion(room) {
  clearRoomTimer(room);
  room.currentQuestion++;

  if (room.currentQuestion >= room.questions.length) {
    room.state = 'finished';
    const scores = Array.from(room.players.values())
      .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score }))
      .sort((a, b) => b.score - a.score);
    broadcast(room, { type: 'game-over', scores });
    return;
  }

  for (const p of room.players.values()) p.answer = null;
  room.state = 'playing';
  startQuestionTimer(room);
}

function handleMessage(ws, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return send(ws, { type: 'error', message: 'Invalid JSON' }); }

  switch (msg.type) {
    case 'get-rooms': {
      const list = [];
      for (const room of rooms.values()) {
        const sorted = Array.from(room.players.values())
          .map(p => ({ name: p.name, avatar: p.avatar, score: p.score }))
          .sort((a, b) => b.score - a.score);
        list.push({
          code: room.code,
          locked: room.locked,
          state: room.state,
          playerCount: room.players.size,
          players: Array.from(room.players.values()).map(p => p.name),
          top3: sorted.slice(0, 3),
          currentQuestion: room.currentQuestion,
          totalQuestions: room.questions.length,
        });
      }
      send(ws, { type: 'rooms-list', rooms: list });
      break;
    }

    case 'create-room': {
      const code = generateCode();
      const id = `p${++playerCounter}`;
      const room = {
        code,
        hostId: id,
        locked: false,
        state: 'lobby',
        players: new Map(),
        questions: [],
        currentQuestion: -1,
        timer: null,
        phaseTimeout: null,
        timeLeft: 0,
        questionFiles: msg.questionFiles || [],
      };
      room.players.set(id, {
        id, name: msg.playerName || 'Anónimo',
        avatar: msg.avatar || null, score: 0,
        ws, answer: null, connected: true
      });
      rooms.set(code, room);
      ws._trivialPlayerId = id;
      ws._trivialRoomCode = code;
      send(ws, { type: 'room-created', roomCode: code, playerId: id, room: serializeRoom(room), config: CONFIG });
      console.log(`[trivial] room ${code} created by ${msg.playerName}`);
      break;
    }

    case 'join-room': {
      const room = rooms.get(msg.roomCode);
      if (!room) return send(ws, { type: 'error', message: 'Sala no encontrada' });
      if (room.locked) return send(ws, { type: 'error', message: 'Sala bloqueada' });

      const id = `p${++playerCounter}`;
      room.players.set(id, {
        id, name: msg.playerName || 'Anónimo',
        avatar: msg.avatar || null, score: 0,
        ws, answer: null, connected: true
      });
      ws._trivialPlayerId = id;
      ws._trivialRoomCode = msg.roomCode;

      send(ws, { type: 'room-joined', playerId: id, room: serializeRoom(room), config: CONFIG });
      broadcast(room, { type: 'room-update', room: serializeRoom(room) });

      if (room.state === 'playing' && room.currentQuestion >= 0) {
        send(ws, { type: 'question', ...serializeQuestion(room) });
      }

      console.log(`[trivial] ${msg.playerName} joined room ${msg.roomCode}`);
      break;
    }

    case 'lock-room':
    case 'unlock-room': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      room.locked = msg.type === 'lock-room';
      broadcast(room, { type: 'room-update', room: serializeRoom(room) });
      break;
    }

    case 'update-question-files': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      if (room.state !== 'lobby') return;
      room.questionFiles = msg.questionFiles || [];
      broadcast(room, { type: 'room-update', room: serializeRoom(room) });
      break;
    }

    case 'start-game': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      if (room.state !== 'lobby' && room.state !== 'finished') return;

      room.questions = loadQuestions(room.questionFiles);
      if (room.questions.length === 0) return send(ws, { type: 'error', message: 'No hay preguntas disponibles' });
      if (CONFIG.maxQuestions > 0) room.questions = room.questions.slice(0, CONFIG.maxQuestions);

      room.currentQuestion = 0;
      room.state = 'playing';
      for (const p of room.players.values()) { p.score = 0; p.answer = null; }

      broadcast(room, { type: 'game-started', totalQuestions: room.questions.length });
      startQuestionTimer(room);
      console.log(`[trivial] game started in room ${room.code} with ${room.questions.length} questions`);
      break;
    }

    case 'pause-game': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      if (room.state !== 'playing') return;
      clearRoomTimer(room);
      room.state = 'paused';
      broadcast(room, { type: 'room-update', room: serializeRoom(room) });
      break;
    }

    case 'resume-game': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      if (room.state !== 'paused') return;
      room.state = 'playing';
      startQuestionTimer(room);
      break;
    }

    case 'answer': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.state !== 'playing') return;
      const player = room.players.get(ws._trivialPlayerId);
      if (!player) return;
      if (CONFIG.responseMode === 'strict' && player.answer !== null) return;

      const wasNew = player.answer === null;
      player.answer = msg.optionIndex;
      broadcast(room, {
        type: 'player-answered',
        playerId: player.id,
        room: serializeRoom(room)
      });

      if (wasNew && checkAllAnswered(room)) {
        clearRoomTimer(room);
        revealAnswer(room);
      }
      break;
    }

    case 'end-game': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      if (room.state !== 'playing' && room.state !== 'paused' && room.state !== 'reveal' && room.state !== 'notes') return;
      clearRoomTimer(room);
      room.state = 'finished';
      const scores = Array.from(room.players.values())
        .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score }))
        .sort((a, b) => b.score - a.score);
      broadcast(room, { type: 'game-over', scores });
      console.log(`[trivial] game ended by host in room ${room.code}`);
      break;
    }

    case 'kick-player': {
      const room = rooms.get(ws._trivialRoomCode);
      if (!room || room.hostId !== ws._trivialPlayerId) return;
      const target = room.players.get(msg.playerId);
      if (!target || target.id === room.hostId) return;
      room.players.delete(msg.playerId);
      if (target.ws.readyState === 1) {
        send(target.ws, { type: 'kicked' });
      }
      broadcast(room, { type: 'room-update', room: serializeRoom(room) });
      break;
    }

    case 'leave-room': {
      handleDisconnect(ws);
      break;
    }
  }
}

function handleDisconnect(ws) {
  const roomCode = ws._trivialRoomCode;
  const playerId = ws._trivialPlayerId;
  if (!roomCode || !playerId) return;

  const room = rooms.get(roomCode);
  if (!room) return;

  room.players.delete(playerId);
  ws._trivialRoomCode = null;
  ws._trivialPlayerId = null;

  if (room.players.size === 0) {
    clearRoomTimer(room);
    rooms.delete(roomCode);
    console.log(`[trivial] room ${roomCode} deleted (empty)`);
    return;
  }

  if (playerId === room.hostId) {
    const newHost = room.players.values().next().value;
    room.hostId = newHost.id;
    console.log(`[trivial] host transferred to ${newHost.name} in room ${roomCode}`);
  }

  broadcast(room, { type: 'room-update', room: serializeRoom(room) });
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => handleMessage(ws, raw.toString()));
  ws.on('close', () => handleDisconnect(ws));
  ws.on('error', () => handleDisconnect(ws));
  send(ws, { type: 'connected', config: CONFIG });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[trivial] servidor escuchando en puerto ${PORT}`);
});
