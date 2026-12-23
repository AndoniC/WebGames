import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import stories from "./storiesData";
import "./darkstories.css";

const CARD_HUES = stories.map((_, i) => (i * 37) % 360);

function DifficultyBar({ level }) {
  const label =
    level <= 3 ? "Fácil" : level <= 6 ? "Media" : level <= 8 ? "Difícil" : "Extrema";
  return (
    <div className="ds-difficulty" title={`Dificultad: ${level}/10`}>
      <div className="ds-diff-dots">
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={`ds-diff-dot ${i < level ? "filled" : ""}`}
            style={i < level ? { "--dot-idx": i } : undefined}
          />
        ))}
      </div>
      <span className="ds-diff-label">{label}</span>
    </div>
  );
}

export default function DarkStoriesPage() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const handleEscape = useCallback(() => {
    if (flipped) {
      setFlipped(false);
    } else if (zoomed) {
      setZoomed(false);
    } else if (selectedId !== null) {
      setSelectedId(null);
    } else {
      navigate("/");
    }
  }, [flipped, zoomed, selectedId, navigate]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleEscape();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleEscape]);

  function handleCardClick(id) {
    if (zoomed) return;
    if (selectedId === id) {
      setFlipped((f) => !f);
    } else {
      setSelectedId(id);
      setFlipped(false);
    }
  }

  function handleCardDblClick(id) {
    setSelectedId(id);
    setFlipped(false);
    setZoomed(true);
  }

  function handleZoomedClick(e) {
    e.stopPropagation();
    setFlipped((f) => !f);
  }

  function handleOverlayClick() {
    setFlipped(false);
    setZoomed(false);
  }

  const selectedStory = stories.find((s) => s.id === selectedId);

  function handlePageClick(e) {
    if (e.target.closest(".ds-card")) return;
    setSelectedId(null);
    setFlipped(false);
  }

  return (
    <div className="ds-page" onClick={handlePageClick}>
      <header className="ds-header">
        <button className="ds-back" onClick={() => navigate("/")}>
          ← Volver
        </button>
        <h1 className="ds-title">Solvable Stories</h1>
        <p className="ds-subtitle">
          Haz clic para leer la historia. Clic de nuevo para ver la solución.
          Doble clic para ampliar.
        </p>
      </header>

      <div className="ds-grid">
        {stories.map((story, idx) => {
          const isSelected = selectedId === story.id;
          const isFlipped = isSelected && flipped && !zoomed;
          const dimmed = selectedId !== null && !isSelected;

          return (
            <div
              key={story.id}
              className={`ds-card ${isSelected ? "selected" : ""} ${dimmed ? "dimmed" : ""}`}
              style={{ "--card-hue": CARD_HUES[idx] }}
              onClick={() => handleCardClick(story.id)}
              onDoubleClick={() => handleCardDblClick(story.id)}
            >
              <div className={`ds-card-inner ${isFlipped ? "flipped" : ""}`}>
                <div className="ds-card-front">
                  <div className="ds-card-visual">
                    <span className="ds-card-emoji">{story.emoji}</span>
                    <span className="ds-card-number">#{story.id}</span>
                  </div>
                  <h3 className="ds-card-name">{story.title}</h3>
                  <DifficultyBar level={story.difficulty} />
                  {isSelected && (
                    <p className="ds-card-story">{story.story}</p>
                  )}
                </div>
                <div className="ds-card-back">
                  <div className="ds-card-back-header">
                    <span className="ds-card-emoji-sm">{story.emoji}</span>
                    <h3>{story.title}</h3>
                  </div>
                  <p className="ds-card-solution">{story.solution}</p>
                  <span className="ds-card-label">SOLUCIÓN</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {zoomed && selectedStory && (
        <div className="ds-overlay" onClick={handleOverlayClick}>
          <div
            className={`ds-zoomed-card ${flipped ? "flipped" : ""}`}
            style={{
              "--card-hue": CARD_HUES[stories.indexOf(selectedStory)],
            }}
            onClick={handleZoomedClick}
          >
            <div className="ds-card-inner">
              <div className="ds-card-front">
                <div className="ds-zoomed-visual">
                  <span className="ds-zoomed-emoji">
                    {selectedStory.emoji}
                  </span>
                </div>
                <h2 className="ds-zoomed-title">{selectedStory.title}</h2>
                <DifficultyBar level={selectedStory.difficulty} />
                <p className="ds-zoomed-story">{selectedStory.story}</p>
                <span className="ds-zoomed-hint">
                  Clic para ver la solución
                </span>
              </div>
              <div className="ds-card-back">
                <div className="ds-zoomed-back-header">
                  <span className="ds-zoomed-emoji-sm">
                    {selectedStory.emoji}
                  </span>
                  <h2>{selectedStory.title}</h2>
                </div>
                <p className="ds-zoomed-solution">
                  {selectedStory.solution}
                </p>
                <span className="ds-card-label">SOLUCIÓN</span>
              </div>
            </div>
          </div>
          <button
            className="ds-overlay-close"
            onClick={(e) => {
              e.stopPropagation();
              handleOverlayClick();
            }}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
