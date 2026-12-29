import { Component, Suspense, lazy, useEffect, useSyncExternalStore } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import StorageNotice from './components/StorageNotice.jsx'
import { cycleTheme, getThemePreference, subscribeTheme } from './lib/theme.js'
import { useDocumentTitle } from './lib/useDocumentTitle.js'
import Home from './pages/Home.jsx'

const Book = lazy(() => import('./pages/Book.jsx'))
const Favorites = lazy(() => import('./pages/Favorites.jsx'))
const Search = lazy(() => import('./pages/Search.jsx'))
const Share = lazy(() => import('./pages/Share.jsx'))

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="stack">
          <div className="notice notice-alert" role="alert">
            <p>
              화면을 불러오지 못했습니다. 오프라인 상태이거나 앱이 새로
              업데이트되었을 수 있습니다.
            </p>
            <div className="row">
              <button
                type="button"
                className="primary"
                onClick={() => window.location.reload()}
              >
                새로고침
              </button>
              <Link to="/" className="back">
                홈으로
              </Link>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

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
  useDocumentTitle('페이지를 찾지 못했습니다')
  return (
    <div className="stack">
      <p className="empty">페이지를 찾지 못했습니다.</p>
      <Link to="/">홈으로</Link>
    </div>
  )
}

function MainRoutes() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <RouteErrorBoundary key={pathname}>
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
    </RouteErrorBoundary>
  )
}

const THEME_META = {
  system: {
    icon: '◐',
    title: '테마: 시스템 설정',
    label: '화면 테마: 시스템 설정 (누르면 다크 모드로 전환)',
  },
  dark: {
    icon: '☾',
    title: '테마: 다크 모드',
    label: '화면 테마: 다크 모드 (누르면 라이트 모드로 전환)',
  },
  light: {
    icon: '☀',
    title: '테마: 라이트 모드',
    label: '화면 테마: 라이트 모드 (누르면 시스템 설정으로 전환)',
  },
}

function ThemeToggle() {
  const preference = useSyncExternalStore(subscribeTheme, getThemePreference)
  const meta = THEME_META[preference] ?? THEME_META.system
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycleTheme}
      aria-label={meta.label}
      title={meta.title}
    >
      <span aria-hidden="true">{meta.icon}</span>
    </button>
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
          <ThemeToggle />
        </nav>
      </header>
      <main>
        <StorageNotice />
        <MainRoutes />
      </main>
    </div>
  )
}
