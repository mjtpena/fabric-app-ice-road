import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { GatehousePage } from './pages/GatehousePage';
import { HomePage } from './pages/HomePage';
import { LogPage } from './pages/LogPage';
import { PermitPage } from './pages/PermitPage';
import { SurveyPage } from './pages/SurveyPage';
import { ThawPage } from './pages/ThawPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/permit" element={<PermitPage />} />
      <Route path="/survey" element={<SurveyPage />} />
      <Route path="/gatehouse" element={<GatehousePage />} />
      <Route path="/log" element={<LogPage />} />
      <Route path="/thaw" element={<ThawPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
