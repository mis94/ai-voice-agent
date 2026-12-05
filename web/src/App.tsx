import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ConversationPage } from './pages/ConversationPage'
import { DetailPage } from './pages/DetailPage'
import { HistoryPage } from './pages/HistoryPage'

export default function App() {
  return (
    <main>
      <nav>
        <NavLink to="/">Conversation</NavLink> <NavLink to="/history">History</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<ConversationPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/history/:id" element={<DetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  )
}
