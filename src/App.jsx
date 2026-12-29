import { Suspense, lazy } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import StorageNotice from './components/StorageNotice.jsx'
import Home from './pages/Home.jsx'

const Book = lazy(() => import('./pages/Book.jsx'))
const Favorites = lazy(() => import('./pages/Favorites.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Share = lazy(() => import('./pages/Share.jsx'))

function PageFallback() {
  return (
    <div className="stack">
      <p className="hint" role="status" aria-live="polite">
        불러오는 중…
      </p>
    </div>
  )
}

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
        <nav aria-label="주요 메뉴">
          <NavLink to="/" end>
            홈
          </NavLink>
          <NavLink to="/favorites" aria-label="즐겨찾기" title="즐겨찾기">
            <span aria-hidden="true">★</span>
            <span className="nav-label-fav">즐겨찾기</span>
          </NavLink>
          <NavLink to="/search">검색</NavLink>
        </nav>
      </header>
      <main>
        <StorageNotice />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/book/:id" element={<Book />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/search" element={<Search />} />
            <Route path="/share" element={<Share />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}
