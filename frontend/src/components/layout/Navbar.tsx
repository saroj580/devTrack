import { Link } from 'react-router-dom'
import { Code2, LogIn, User } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <Code2 className="h-6 w-6 text-blue-600 transition-transform group-hover:scale-105" />
          <span className="text-xl font-bold tracking-tight text-slate-900">
            DevTrack
          </span>
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <Link to="/" className="text-slate-900 hover:text-blue-600 transition-colors">
            Home
          </Link>
          <a href="#about" className="hover:text-blue-600 transition-colors">
            About
          </a>
          <a href="#contact" className="hover:text-blue-600 transition-colors">
            Contact
          </a>
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-700 transition-colors">
            Dashboard
          </Link>
        </nav>

        {/* Auth CTA Actions */}
        <div className="flex items-center gap-4">
          <Link
            to="/login"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors"
          >
            <LogIn className="h-4 w-4" />
            <span>Login</span>
          </Link>
          <Link to="/register">
            <Button size="sm" className="rounded-full px-5">
              <User className="h-3.5 w-3.5 mr-1" />
              Sign Up
            </Button>
          </Link>
        </div>
      </div>
    </header>
  )
}
