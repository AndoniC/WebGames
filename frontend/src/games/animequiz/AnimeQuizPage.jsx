import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./animequiz.css";

const OPTIONS_COUNT = parseInt(import.meta.env.VITE_QUIZ_OPTIONS_COUNT, 10) || 4;
const REVEAL_MS = (parseFloat(import.meta.env.VITE_QUIZ_REVEAL_SECONDS) || 2) * 1000;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function AnimeQuizPage() {
  const navigate = useNavigate();
  const [allChars, setAllChars] = useState(null);
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ correct: 0, wrong: 0 });
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const revealTimer = useRef(null);

  useEffect(() => {
    fetch("/data/personajes_anime_3070.json")
      .then((r) => r.json())
      .then((data) => {
        const withImage = data.filter((c) => c.file);
        setAllChars(withImage);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const startGame = useCallback(() => {
    if (!allChars || allChars.length === 0) return;
    const shuffled = shuffle(allChars);
    setQueue(shuffled);
    setScore({ correct: 0, wrong: 0 });
    setFinished(false);
    setSelected(null);
    setRevealed(false);
  }, [allChars]);

  useEffect(() => {
    if (allChars) startGame();
  }, [allChars, startGame]);

  const nextQuestion = useCallback(() => {
    if (queue.length === 0) {
      setFinished(true);
      setCurrent(null);
      return;
    }
    const [next, ...rest] = queue;
    setQueue(rest);
    setCurrent(next);
    setSelected(null);
    setRevealed(false);
    setImgError(false);

    const correctName = next.nombre;
    const pool = allChars.filter((c) => c.nombre !== correctName);
    const wrongOnes = shuffle(pool).slice(0, OPTIONS_COUNT - 1);
    const opts = shuffle([
      { nombre: correctName, anime: next.anime, correct: true },
      ...wrongOnes.map((c) => ({ nombre: c.nombre, anime: c.anime, correct: false })),
    ]);
    setOptions(opts);
  }, [queue, allChars]);

  useEffect(() => {
    if (current === null && queue.length > 0 && !finished) {
      nextQuestion();
    }
  }, [current, queue, finished, nextQuestion]);

  const handleCheck = useCallback(() => {
    if (selected === null || revealed) return;
    setRevealed(true);
    const isCorrect = options[selected].correct;
    setScore((s) => ({
      correct: s.correct + (isCorrect ? 1 : 0),
      wrong: s.wrong + (isCorrect ? 0 : 1),
    }));
    revealTimer.current = setTimeout(() => {
      nextQuestion();
    }, REVEAL_MS);
  }, [selected, revealed, options, nextQuestion]);

  useEffect(() => {
    return () => {
      if (revealTimer.current) clearTimeout(revealTimer.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        navigate("/");
        return;
      }
      if (revealed || finished) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= options.length) {
        setSelected(num - 1);
      }
      if (e.key === "Enter" && selected !== null) {
        handleCheck();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, revealed, finished, options, selected, handleCheck]);

  const total = score.correct + score.wrong;
  const pct = total > 0 ? Math.round((score.correct / total) * 100) : 0;

  if (loading) {
    return (
      <div className="aq-page">
        <div className="aq-loading">Cargando personajes...</div>
      </div>
    );
  }

  return (
    <div className="aq-page">
      <header className="aq-header">
        <button className="aq-back" onClick={() => navigate("/")}>← Volver</button>
        <h1 className="aq-title">Anime Quiz</h1>
        <div className="aq-score">
          <span className="aq-score-ok">✓ {score.correct}</span>
          <span className="aq-score-fail">✗ {score.wrong}</span>
          {total > 0 && <span className="aq-score-pct">{pct}%</span>}
        </div>
      </header>

      {finished ? (
        <div className="aq-finished">
          <div className="aq-finished-card">
            <h2>🎉 ¡Partida terminada!</h2>
            <div className="aq-final-stats">
              <div className="aq-stat">
                <span className="aq-stat-num aq-green">{score.correct}</span>
                <span className="aq-stat-label">Aciertos</span>
              </div>
              <div className="aq-stat">
                <span className="aq-stat-num aq-red">{score.wrong}</span>
                <span className="aq-stat-label">Fallos</span>
              </div>
              <div className="aq-stat">
                <span className="aq-stat-num">{pct}%</span>
                <span className="aq-stat-label">Precisión</span>
              </div>
            </div>
            <button className="aq-btn aq-btn-restart" onClick={startGame}>
              🔄 Jugar de nuevo
            </button>
          </div>
        </div>
      ) : current ? (
        <div className="aq-game">
          <div className="aq-image-panel">
            <div className="aq-image-wrapper">
              {!imgError ? (
                <img
                  src={`/${current.file}`}
                  alt="¿Quién es?"
                  className="aq-character-img"
                  onError={() => setImgError(true)}
                  draggable={false}
                />
              ) : (
                <div className="aq-image-placeholder">🎭</div>
              )}
            </div>
            <div className="aq-question-info">
              <span className="aq-question-num">
                Pregunta {total + 1}
              </span>
            </div>
          </div>

          <div className="aq-options-panel">
            <h2 className="aq-question-text">¿Quién es este personaje?</h2>
            <div className="aq-options">
              {options.map((opt, i) => {
                let cls = "aq-option";
                if (selected === i && !revealed) cls += " selected";
                if (revealed) {
                  if (opt.correct) cls += " correct";
                  else if (selected === i) cls += " wrong";
                }
                return (
                  <button
                    key={i}
                    className={cls}
                    onClick={() => !revealed && setSelected(i)}
                    disabled={revealed}
                  >
                    <span className="aq-option-num">{i + 1}</span>
                    <span className="aq-option-name">{opt.nombre} <span className="aq-option-anime">— {opt.anime}</span></span>
                  </button>
                );
              })}
            </div>
            <button
              className="aq-btn aq-btn-check"
              onClick={handleCheck}
              disabled={selected === null || revealed}
            >
              Comprobar
            </button>
            {revealed && (
              <div className={`aq-reveal-msg ${options[selected]?.correct ? "ok" : "fail"}`}>
                {options[selected]?.correct
                  ? "¡Correcto! 🎉"
                  : `Incorrecto — era ${current.nombre}`}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
