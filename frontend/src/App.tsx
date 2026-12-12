import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Auth from './pages/Auth'
import StayDetail from './pages/StayDetail'
import Dashboard from './pages/Dashboard'
import Settings from './pages/Settings'
import Search from './pages/Search'
import MyBookings from './pages/MyBookings'
import Destinations from './pages/Destinations'
import OwnerProperties from './pages/OwnerProperties'
import Destination from './pages/Destination'
import { AuthProvider } from './lib/auth'

// Go back to the top whenever the page changes.
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        <Route path="/stays/:id" element={<StayDetail />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bookings" element={<MyBookings />} />
        <Route path="/owner/properties" element={<OwnerProperties />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/search" element={<Search />} />
        <Route path="/destinations" element={<Destinations />} />
        <Route path="/destinations/:slug" element={<Destination />} />
        <Route path="*" element={<Home />} />
      </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
