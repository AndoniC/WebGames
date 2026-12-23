import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import CrosswordPage from "./games/crossword/CrosswordPage";
import SomaPage from "./games/soma/SomaPage";
import DarkStoriesPage from "./games/darkstories/DarkStoriesPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/crossword" element={<CrosswordPage />} />
        <Route path="/soma" element={<SomaPage />} />
        <Route path="/darkstories" element={<DarkStoriesPage />} />
      </Routes>
    </BrowserRouter>
  );
}
