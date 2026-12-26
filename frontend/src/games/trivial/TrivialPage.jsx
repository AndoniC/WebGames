import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import './trivial.css';

function getInitials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().substring(0, 2);
}
function avatarColor(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return `hsl(${Math.abs(h) % 360}, 55%, 45%)`;
}

function Avatar({ name, avatar, size = 48 }) {
  if (avatar) return <img src={`/data/trivial/users/${avatar}`} alt={name} className="tv-avatar-img" style={{ width: size, height: size }} />;
  return <div className="tv-avatar-initials" style={{ width: size, height: size, background: avatarColor(name) }}>{getInitials(name)}</div>;
}

function Timer({ timeLeft, maxTime }) {
  const r = 26, c = 2 * Math.PI * r;
  const pct = maxTime > 0 ? timeLeft / maxTime : 0;
  const urgent = timeLeft <= 5;
  return (
    <svg className={`tv-timer ${urgent ? 'urgent' : ''}`} viewBox="0 0 64 64">
      <circle cx="32" cy="32" r={r} className="tv-timer-bg" />
      <circle cx="32" cy="32" r={r} className="tv-timer-fg" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - pct) }} />
      <text x="32" y="36" className="tv-timer-text">{timeLeft}</text>
    </svg>
  );
}

export default function TrivialPage() {
  const navigate = useNavigate();
  const wsRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [config, setConfig] = useState({ questionTime: 30, revealTime: 5, notesTime: 5, showNotes: true, oneResponse: false });
  const [view, setView] = useState('menu');
  const [setupMode, setSetupMode] = useState(null);

  const [roomsList, setRoomsList] = useState([]);
  const [questionFiles, setQuestionFiles] = useState([]);
  const [availableAvatars, setAvailableAvatars] = useState([]);

  const [playerName, setPlayerName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [selectedQFiles, setSelectedQFiles] = useState([]);

  const [room, setRoom] = useState(null);
  const [playerId, setPlayerId] = useState(null);
  const [question, setQuestion] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [revealData, setRevealData] = useState(null);
  const [notesData, setNotesData] = useState(null);
  const [gameOverData, setGameOverData] = useState(null);
  const [phase, setPhase] = useState('question');
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [error, setError] = useState(null);
  const [showScores, setShowScores] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/trivial/ws`;
    let socket, reconTimer;

    function connect() {
      socket = new WebSocket(url);
      wsRef.current = socket;
      socket.onopen = () => { setConnected(true); socket.send(JSON.stringify({ type: 'get-rooms' })); };
      socket.onclose = () => { setConnected(false); reconTimer = setTimeout(connect, 3000); };
      socket.onerror = () => {};
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        switch (msg.type) {
          case 'connected': setConfig(msg.config); break;
          case 'rooms-list': setRoomsList(msg.rooms); break;
          case 'room-created': case 'room-joined':
            setPlayerId(msg.playerId); setRoom(msg.room);
            if (msg.config) setConfig(msg.config);
            setView('lobby'); setError(null); setSelectedAnswer(null);
            setRevealData(null); setNotesData(null); setGameOverData(null);
            break;
          case 'room-update': setRoom(msg.room); break;
          case 'game-started':
            setView('game'); setPhase('question'); setSelectedAnswer(null); setTotalQuestions(msg.totalQuestions);
            break;
          case 'question':
            setQuestion(msg); setTimeLeft(msg.timeLeft); setPhase('question');
            setSelectedAnswer(null); setRevealData(null); setNotesData(null);
            break;
          case 'timer': setTimeLeft(msg.timeLeft); break;
          case 'player-answered': setRoom(msg.room); break;
          case 'reveal': setRevealData(msg); setPhase('reveal'); break;
          case 'notes': setNotesData(msg); setPhase('notes'); break;
          case 'game-over': setGameOverData(msg); setView('gameover'); break;
          case 'kicked':
            setView('menu'); setRoom(null); setPlayerId(null);
            setError('Has sido expulsado de la sala'); break;
          case 'error':
            setError(msg.message); setTimeout(() => setError(null), 4000); break;
        }
      };
    }
    connect();
    return () => { clearTimeout(reconTimer); if (socket) socket.close(); };
  }, []);

  useEffect(() => {
    fetch('/trivial/api/avatars').then(r => r.json()).then(d => setAvailableAvatars(d.avatars || [])).catch(() => {});
    fetch('/trivial/api/questions').then(r => r.json()).then(d => {
      setQuestionFiles(d.files || []);
      setSelectedQFiles((d.files || []).map(f => f.file));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (view !== 'menu') return;
    const iv = setInterval(() => {
      const ws = wsRef.current;
      if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'get-rooms' }));
    }, 3000);
    return () => clearInterval(iv);
  }, [view]);

  useEffect(() => {
    if (room && ['playing', 'reveal', 'notes'].includes(room.state) && view === 'lobby') setView('game');
  }, [room, view]);

  const send = useCallback((msg) => {
    const ws = wsRef.current;
    if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
  }, []);

  const isHost = room && playerId === room.hostId;

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('avatar', file);
    try {
      const res = await fetch('/trivial/api/avatars', { method: 'POST', body: form });
      const data = await res.json();
      if (data.filename) { setSelectedAvatar(data.filename); setAvailableAvatars(p => [...p, data.filename]); }
    } catch {}
  };

  const handleCreate = () => {
    if (!playerName.trim()) return setError('Escribe tu nombre');
    send({ type: 'create-room', playerName: playerName.trim(), avatar: selectedAvatar, questionFiles: selectedQFiles });
  };

  const handleJoin = (code) => {
    if (!playerName.trim()) return setError('Escribe tu nombre');
    send({ type: 'join-room', roomCode: code || joinCode.toUpperCase(), playerName: playerName.trim(), avatar: selectedAvatar });
  };

  const leaveRoom = () => {
    send({ type: 'leave-room' });
    setView('menu'); setRoom(null); setPlayerId(null);
    send({ type: 'get-rooms' });
  };

  const toggleQFile = (file) => {
    setSelectedQFiles(prev => prev.includes(file) ? prev.filter(f => f !== file) : [...prev, file]);
  };

  if (error) {
    return (
      <div className="tv-page">
        <div className="tv-error-toast">{error}</div>
        {renderContent()}
      </div>
    );
  }

  function renderContent() {
    if (view === 'setup') return renderSetup();
    if (view === 'lobby') return renderLobby();
    if (view === 'game') return renderGame();
    if (view === 'gameover') return renderGameOver();
    return renderMenu();
  }

  function renderMenu() {
    return (
      <div className="tv-menu">
        <button className="tv-back" onClick={() => navigate('/')}>← Volver</button>
        <h1 className="tv-title">Trivial</h1>
        <p className="tv-subtitle">Juego multijugador de preguntas</p>
        {!connected && <p className="tv-connecting">Conectando al servidor...</p>}

        <div className="tv-menu-actions">
          <button className="tv-btn tv-btn-primary" onClick={() => { setSetupMode('create'); setView('setup'); }} disabled={!connected}>
            Crear Sala
          </button>
          <button className="tv-btn tv-btn-secondary" onClick={() => { setSetupMode('join'); setView('setup'); }} disabled={!connected}>
            Unirse a Sala
          </button>
        </div>

        <div className="tv-rooms-list">
          <h3>Salas</h3>
          {roomsList.length === 0 && <p className="tv-no-rooms">No hay salas activas</p>}
          {roomsList.map(r => {
            const stateLabel = { lobby: 'Esperando', playing: 'Jugando', paused: 'Pausado', reveal: 'Jugando', notes: 'Jugando', finished: 'Finalizada' }[r.state] || r.state;
            const stateClass = r.state === 'finished' ? 'finished' : r.state === 'lobby' ? 'waiting' : 'playing';
            return (
              <div key={r.code} className={`tv-room-card ${r.locked ? 'locked' : ''}`}>
                <div className="tv-room-info">
                  <span className="tv-room-code">{r.code}</span>
                  <span className={`tv-room-state ${stateClass}`}>{stateLabel}</span>
                  {r.state !== 'lobby' && r.totalQuestions > 0 && (
                    <span className="tv-room-progress">{r.currentQuestion + 1}/{r.totalQuestions}</span>
                  )}
                  <span className="tv-room-players">{r.playerCount} jugador{r.playerCount !== 1 ? 'es' : ''}</span>
                  {r.locked && <span className="tv-room-locked">🔒</span>}
                </div>
                {r.top3 && r.top3.length > 0 && r.state !== 'lobby' && (
                  <div className="tv-room-top3">
                    {r.top3.map((p, i) => (
                      <span key={i} className="tv-room-top-player">
                        <span className="tv-room-medal">{['🥇', '🥈', '🥉'][i]}</span>
                        {p.name} <span className="tv-room-top-score">{p.score}pts</span>
                      </span>
                    ))}
                  </div>
                )}
                {r.state === 'lobby' && <div className="tv-room-names">{r.players.join(', ')}</div>}
                {!r.locked && (
                  <button className="tv-btn tv-btn-small" onClick={() => { setJoinCode(r.code); setSetupMode('join'); setView('setup'); }}>
                    Unirse
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderSetup() {
    return (
      <div className="tv-setup">
        <button className="tv-back" onClick={() => setView('menu')}>← Volver</button>
        <h2>{setupMode === 'create' ? 'Crear Sala' : 'Unirse a Sala'}</h2>

        {setupMode === 'join' && (
          <div className="tv-field">
            <label>Código de sala</label>
            <input type="text" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} maxLength={4} placeholder="ABCD" className="tv-input tv-code-input" />
          </div>
        )}

        <div className="tv-field">
          <label>Tu nombre</label>
          <input type="text" value={playerName} onChange={e => setPlayerName(e.target.value)} maxLength={20} placeholder="Nombre" className="tv-input" />
        </div>

        <div className="tv-field">
          <label>Avatar</label>
          <div className="tv-avatar-selector">
            <div className="tv-avatar-grid">
              <div className={`tv-avatar-option ${!selectedAvatar ? 'selected' : ''}`} onClick={() => setSelectedAvatar(null)}>
                <Avatar name={playerName || 'X'} avatar={null} size={56} />
              </div>
              {availableAvatars.map(a => (
                <div key={a} className={`tv-avatar-option ${selectedAvatar === a ? 'selected' : ''}`} onClick={() => setSelectedAvatar(a)}>
                  <Avatar name="" avatar={a} size={56} />
                </div>
              ))}
            </div>
            <label className="tv-btn tv-btn-small tv-upload-btn">
              <input type="file" accept="image/*" onChange={handleAvatarUpload} hidden />
              Subir imagen
            </label>
          </div>
        </div>

        {setupMode === 'create' && (
          <div className="tv-field">
            <label>Paquetes de preguntas</label>
            <div className="tv-qfile-list">
              {questionFiles.map(qf => (
                <label key={qf.file} className="tv-qfile-item">
                  <input type="checkbox" checked={selectedQFiles.includes(qf.file)} onChange={() => toggleQFile(qf.file)} />
                  <span>{qf.title}</span>
                  <span className="tv-qfile-count">{qf.count} preguntas</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <button className="tv-btn tv-btn-primary tv-btn-lg" onClick={setupMode === 'create' ? handleCreate : () => handleJoin()}>
          {setupMode === 'create' ? 'Crear Sala' : 'Unirse'}
        </button>
      </div>
    );
  }

  function renderLobby() {
    if (!room) return null;
    const totalQs = questionFiles.filter(f => room.questionFiles.includes(f.file)).reduce((s, f) => s + f.count, 0);

    return (
      <div className="tv-lobby">
        <button className="tv-back" onClick={leaveRoom}>← Salir</button>
        <div className="tv-lobby-header">
          <h2>Sala</h2>
          <div className="tv-room-code-big">{room.code}</div>
          <p className="tv-lobby-hint">Comparte este código para que se unan</p>
        </div>

        <div className="tv-lobby-players">
          <h3>Jugadores ({room.players.length})</h3>
          <div className="tv-player-list">
            {room.players.map(p => (
              <div key={p.id} className={`tv-player-card ${p.id === room.hostId ? 'host' : ''}`}>
                <Avatar name={p.name} avatar={p.avatar} size={48} />
                <span className="tv-player-name">{p.name}</span>
                {p.id === room.hostId && <span className="tv-host-badge">Host</span>}
                {isHost && p.id !== playerId && (
                  <button className="tv-kick-btn" onClick={() => send({ type: 'kick-player', playerId: p.id })}>✕</button>
                )}
              </div>
            ))}
          </div>
        </div>

        {isHost && (
          <div className="tv-lobby-controls">
            <div className="tv-field">
              <label>Paquetes de preguntas ({totalQs} preguntas)</label>
              <div className="tv-qfile-list">
                {questionFiles.map(qf => (
                  <label key={qf.file} className="tv-qfile-item">
                    <input type="checkbox" checked={room.questionFiles.includes(qf.file)}
                      onChange={() => {
                        const files = room.questionFiles.includes(qf.file)
                          ? room.questionFiles.filter(f => f !== qf.file)
                          : [...room.questionFiles, qf.file];
                        send({ type: 'update-question-files', questionFiles: files });
                      }} />
                    <span>{qf.title}</span>
                    <span className="tv-qfile-count">{qf.count}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="tv-lobby-buttons">
              <button className="tv-btn tv-btn-secondary" onClick={() => send({ type: room.locked ? 'unlock-room' : 'lock-room' })}>
                {room.locked ? '🔓 Desbloquear' : '🔒 Bloquear'}
              </button>
              <button className="tv-btn tv-btn-primary tv-btn-lg" onClick={() => send({ type: 'start-game' })} disabled={room.players.length < 1}>
                Iniciar
              </button>
            </div>
          </div>
        )}

        {!isHost && (
          <p className="tv-waiting">Esperando a que el host inicie la partida...</p>
        )}
      </div>
    );
  }

  function renderGame() {
    if (phase === 'notes' && notesData) return renderNotes();
    if (!question && phase !== 'reveal') return <div className="tv-game"><p className="tv-waiting">Esperando siguiente pregunta...</p></div>;

    const q = question;
    const isReveal = phase === 'reveal' && revealData;
    const hasMedia = q?.file;
    const layout = hasMedia ? (q.layout || 'media-left') : 'text';

    const answerClass = (i) => {
      const classes = ['tv-answer'];
      if (selectedAnswer === i && !isReveal) classes.push('selected');
      if (isReveal) {
        if (revealData.correct.includes(i)) classes.push('correct');
        else if (selectedAnswer === i) classes.push('wrong');
        else classes.push('dimmed');
      }
      return classes.join(' ');
    };

    const playersForAnswer = (i) => {
      if (!isReveal || !revealData) return [];
      return revealData.playerResponses.filter(p => p.answer === i);
    };

    const isFlexible = config.responseMode === 'flexible';
    const handleAnswer = (i) => {
      if (isReveal) return;
      if (!isFlexible && selectedAnswer !== null) return;
      if (selectedAnswer === i) return;
      setSelectedAnswer(i);
      send({ type: 'answer', optionIndex: i });
    };

    const answeredCount = room ? room.players.filter(p => p.answered).length : 0;
    const totalPlayers = room ? room.players.length : 0;

    return (
      <div className="tv-game">
        <div className="tv-game-topbar">
          <button className="tv-topbar-back" onClick={leaveRoom}>← Salir</button>
          <div className="tv-game-info">
            {room && <span className="tv-room-badge" title="Código de sala">{room.code}</span>}
            {isHost && room && (
              <button className="tv-lock-toggle" onClick={() => send({ type: room.locked ? 'unlock-room' : 'lock-room' })} title={room.locked ? 'Desbloquear sala' : 'Bloquear sala'}>
                {room.locked ? '🔒' : '🔓'}
              </button>
            )}
            {isHost && (
              <button className="tv-end-btn" onClick={() => setShowEndConfirm(true)} title="Finalizar partida">⏹</button>
            )}
            <span className="tv-question-num">Pregunta {(q?.index ?? 0) + 1}/{q?.total || totalQuestions}</span>
            {q?.category && <span className="tv-category-badge">{q.category}</span>}
          </div>
          {phase === 'question' && <Timer timeLeft={timeLeft} maxTime={config.questionTime} />}
          <div className="tv-game-status">
            <span className="tv-answered-count">{answeredCount}/{totalPlayers} respondieron</span>
            <button className="tv-scores-toggle" onClick={() => setShowScores(s => !s)}>Scores</button>
            {isHost && phase === 'question' && (
              <button className="tv-btn tv-btn-small" onClick={() => send({ type: 'pause-game' })}>⏸</button>
            )}
          </div>
        </div>

        {room?.state === 'paused' && (
          <div className="tv-paused-overlay">
            <h2>Partida Pausada</h2>
            {isHost && <button className="tv-btn tv-btn-primary" onClick={() => send({ type: 'resume-game' })}>▶ Reanudar</button>}
          </div>
        )}

        {showEndConfirm && (
          <div className="tv-paused-overlay" onClick={() => setShowEndConfirm(false)}>
            <div className="tv-confirm-dialog" onClick={e => e.stopPropagation()}>
              <h3>Finalizar partida</h3>
              <p>Se mostrará el ranking final con las puntuaciones actuales.</p>
              <div className="tv-confirm-actions">
                <button className="tv-btn tv-btn-secondary" onClick={() => setShowEndConfirm(false)}>Cancelar</button>
                <button className="tv-btn tv-btn-primary" onClick={() => { send({ type: 'end-game' }); setShowEndConfirm(false); }}>Finalizar</button>
              </div>
            </div>
          </div>
        )}

        <div className={`tv-game-content layout-${layout}`}>
          {hasMedia && (
            <div className="tv-media-panel">
              {q.fileType === 'audio' ? (
                <audio controls src={`/${q.file}`} className="tv-question-audio" />
              ) : (
                <img src={`/${q.file}`} alt="" className="tv-question-media" />
              )}
              {layout === 'media-left' && <h2 className="tv-question-text">{q?.question}</h2>}
            </div>
          )}

          <div className="tv-answers-panel">
            {(layout === 'text' || layout === 'media-top') && <h2 className="tv-question-text">{q?.question}</h2>}
            <div className="tv-answers">
              {(q?.answers || []).map((a, i) => (
                <button key={i} className={answerClass(i)} onClick={() => handleAnswer(i)} disabled={(!isFlexible && selectedAnswer !== null) || isReveal}>
                  <span className="tv-answer-letter">{String.fromCharCode(65 + i)}</span>
                  <span className="tv-answer-text">{a}</span>
                  {isReveal && (
                    <div className="tv-answer-avatars">
                      {playersForAnswer(i).map(p => (
                        <div key={p.id} className={`tv-mini-avatar ${p.correct ? 'correct' : 'wrong'}`} title={p.name}>
                          <Avatar name={p.name} avatar={p.avatar} size={28} />
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {room && (
          <div className="tv-reveal-scores">
            {[...room.players].sort((a, b) => b.score - a.score).map((s, i) => (
              <div key={s.id} className={`tv-score-row ${s.id === playerId ? 'self' : ''}`}>
                <span className="tv-score-rank">#{i + 1}</span>
                <Avatar name={s.name} avatar={s.avatar} size={28} />
                <span className="tv-score-name">{s.name}</span>
                <span className="tv-score-val">{s.score} pts</span>
              </div>
            ))}
          </div>
        )}

        {showScores && room && (
          <div className="tv-scores-overlay" onClick={() => setShowScores(false)}>
            <div className="tv-scores-panel" onClick={e => e.stopPropagation()}>
              <h3>Marcadores</h3>
              {[...room.players].sort((a, b) => b.score - a.score).map((p, i) => (
                <div key={p.id} className="tv-score-row">
                  <span className="tv-score-rank">#{i + 1}</span>
                  <Avatar name={p.name} avatar={p.avatar} size={32} />
                  <span className="tv-score-name">{p.name}</span>
                  <span className="tv-score-val">{p.score} pts</span>
                </div>
              ))}
              <button className="tv-btn tv-btn-small" onClick={() => setShowScores(false)}>Cerrar</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderNotes() {
    return (
      <div className="tv-game">
        <div className="tv-game-topbar">
          <button className="tv-topbar-back" onClick={leaveRoom}>← Salir</button>
          <div className="tv-game-info">
            {room && <span className="tv-room-badge">{room.code}</span>}
            {isHost && room && (
              <button className="tv-lock-toggle" onClick={() => send({ type: room.locked ? 'unlock-room' : 'lock-room' })}>
                {room.locked ? '🔒' : '🔓'}
              </button>
            )}
            <span className="tv-question-num">Notas</span>
          </div>
        </div>
        <div className="tv-notes-card">
          <div className="tv-notes-icon">📝</div>
          <p className="tv-notes-text">{notesData.notes}</p>
        </div>
      </div>
    );
  }

  function renderGameOver() {
    if (!gameOverData) return null;
    return (
      <div className="tv-gameover">
        <h1 className="tv-gameover-title">Fin de la Partida</h1>
        <div className="tv-podium">
          {gameOverData.scores.slice(0, 3).map((s, i) => (
            <div key={s.id} className={`tv-podium-item rank-${i + 1}`}>
              <div className="tv-podium-medal">{['🥇', '🥈', '🥉'][i]}</div>
              <Avatar name={s.name} avatar={s.avatar} size={64} />
              <span className="tv-podium-name">{s.name}</span>
              <span className="tv-podium-score">{s.score} pts</span>
            </div>
          ))}
        </div>
        {gameOverData.scores.length > 3 && (
          <div className="tv-gameover-rest">
            {gameOverData.scores.slice(3).map((s, i) => (
              <div key={s.id} className="tv-score-row">
                <span className="tv-score-rank">#{i + 4}</span>
                <Avatar name={s.name} avatar={s.avatar} size={28} />
                <span className="tv-score-name">{s.name}</span>
                <span className="tv-score-val">{s.score} pts</span>
              </div>
            ))}
          </div>
        )}
        <div className="tv-gameover-actions">
          {isHost && <button className="tv-btn tv-btn-primary" onClick={() => send({ type: 'start-game' })}>Jugar de nuevo</button>}
          <button className="tv-btn tv-btn-secondary" onClick={leaveRoom}>Salir</button>
        </div>
      </div>
    );
  }

  return (
    <div className="tv-page">
      {error && <div className="tv-error-toast">{error}</div>}
      {renderContent()}
    </div>
  );
}
