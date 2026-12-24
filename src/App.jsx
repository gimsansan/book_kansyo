import { Link, NavLink, Route, Routes } from 'react-router-dom'
import StorageNotice from './components/StorageNotice.jsx'
import Book from './pages/Book.jsx'
import Favorites from './pages/Favorites.jsx'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import Share from './pages/Share.jsx'

function NotFound() {
  return (
    <div className="stack">
      <p className="empty">페이지를 찾지 못했습니다.</p>
      <Link to="/">홈으로</Link>
    </div>
  )
}

export default function App() {
  return (
    <div className="app">
      <header className="top">
        <h1>
          <Link to="/">
            북<span className="logo-point">칸</span>쇼
          </Link>
        </h1>
        <nav>
          <NavLink to="/" end>
            홈
          </NavLink>
          <NavLink to="/favorites">★</NavLink>
          <NavLink to="/search">검색</NavLink>
        </nav>
      </header>
      <main>
        <StorageNotice />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/book/:id" element={<Book />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/search" element={<Search />} />
          <Route path="/share" element={<Share />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}
