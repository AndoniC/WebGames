import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useState, useEffect } from "react";
import Home from "./pages/Home";
import CrosswordPage from "./games/crossword/CrosswordPage";
import SomaPage from "./games/soma/SomaPage";
import DarkStoriesPage from "./games/darkstories/DarkStoriesPage";
import SudokuPage from "./games/sudoku/SudokuPage";
import AnimeQuizPage from "./games/animequiz/AnimeQuizPage";
import TrivialPage from "./games/trivial/TrivialPage";
import HanoiPage from "./games/hanoi/HanoiPage";
import "./NetworkInfo.css";

function NetworkInfo() {
  const [publicIp, setPublicIp] = useState("…");
  const [lanIp, setLanIp] = useState("…");
  const port = window.location.port || (window.location.protocol === "https:" ? "443" : "80");
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    fetch("https://api.ipify.org?format=json")
      .then(r => r.json())
      .then(d => setPublicIp(d.ip))
      .catch(() => setPublicIp("N/A"));
    fetch("/server-info.json")
      .then(r => r.json())
      .then(d => setLanIp(d.ip || "N/A"))
      .catch(() => setLanIp("N/A"));
  }, []);

  return (
    <div className={`network-info ${collapsed ? "collapsed" : ""}`} onClick={() => setCollapsed(c => !c)}>
      {collapsed ? (
        <span className="ni-icon">🌐</span>
      ) : (
        <>
          <div className="ni-row">
            <span className="ni-label">LAN</span>
            <span className="ni-value">{lanIp}:{port}</span>
          </div>
          <div className="ni-row">
            <span className="ni-label">WAN</span>
            <span className="ni-value">{publicIp}:{port}</span>
          </div>
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <NetworkInfo />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/crossword" element={<CrosswordPage />} />
        <Route path="/soma" element={<SomaPage />} />
        <Route path="/darkstories" element={<DarkStoriesPage />} />
        <Route path="/sudoku" element={<SudokuPage />} />
        <Route path="/animequiz" element={<AnimeQuizPage />} />
        <Route path="/trivial" element={<TrivialPage />} />
        <Route path="/hanoi" element={<HanoiPage />} />
      </Routes>
    </BrowserRouter>
  );
}
