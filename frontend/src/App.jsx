import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import CrosswordPage from "./games/crossword/CrosswordPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/crossword" element={<CrosswordPage />} />
      </Routes>
    </BrowserRouter>
  );
}
