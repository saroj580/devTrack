import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  Code2,
  Folder,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'

export function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const username = user?.username || 'Developer'
  const initials = username.slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* PERSISTENT LEFT SIDEBAR */}
      <aside className="w-64 border-r border-slate-200 bg-white flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Header */}
          <div className="flex h-16 items-center gap-2.5 px-6 border-b border-slate-100">
            <Code2 className="h-6 w-6 text-blue-600" />
            <Link to="/" className="text-xl font-bold tracking-tight text-slate-900">
              DevTrack
            </Link>
          </div>

          {/* Navigation Section */}
          <div className="px-4 py-6">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Navigation
            </p>
            <nav className="space-y-1">
              <Link
                to="/dashboard"
                className="flex items-center gap-3 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                <LayoutDashboard className="h-4 w-4 text-slate-900" />
                <span>Overview</span>
              </Link>
              <a
                href="#projects"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Folder className="h-4 w-4 text-slate-500" />
                  <span>Projects</span>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  1
                </span>
              </a>
              <a
                href="#tasks"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <CheckSquare className="h-4 w-4 text-slate-500" />
                  <span>Tasks</span>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  1
                </span>
              </a>
              <a
                href="#calendar"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <Calendar className="h-4 w-4 text-slate-500" />
                <span>Calendar</span>
              </a>
              <a
                href="#analytics"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <TrendingUp className="h-4 w-4 text-slate-500" />
                <span>Analytics</span>
              </a>
            </nav>

            {/* Account Section */}
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mt-8 mb-3">
              Account
            </p>
            <nav className="space-y-1">
              <a
                href="#profile"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <User className="h-4 w-4 text-slate-500" />
                <span>Profile</span>
              </a>
              <a
                href="#settings"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <Settings className="h-4 w-4 text-slate-500" />
                <span>Settings</span>
              </a>
            </nav>
          </div>
        </div>

        {/* Bottom User Card */}
        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold text-white text-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {username}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {user?.email || 'developer@devtrack.io'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-8">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-5 w-5 text-slate-500" />
            <h1 className="text-base font-semibold text-slate-900">Dashboard</h1>
          </div>

          <div className="flex items-center gap-3">
            <Button size="sm" className="rounded-lg gap-1.5 shadow-sm">
              <Plus className="h-4 w-4" />
              New Project
            </Button>
            <div className="relative">
              <button
                type="button"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors relative cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                  3
                </span>
              </button>
            </div>
            <button
              type="button"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              <Sun className="h-4 w-4" />
            </button>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
              {initials}
            </div>
          </div>
        </header>

        {/* Dashboard Workspace */}
        <main className="flex-1 p-8 overflow-y-auto">
          {/* Welcome Banner */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Welcome back, {username}!
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Here's an overview of your projects and tasks.
              </p>
            </div>
            <Button size="sm" className="rounded-lg gap-1.5 shadow-sm">
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          </div>

          {/* 4 STAT CARDS */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {/* Total Projects */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Total Projects
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">1</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    +2 this month
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Folder className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Active Tasks */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Active Tasks
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">1</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    +1 this week
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckSquare className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Hours Logged */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Hours Logged
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">0</p>
                  <p className="mt-1 text-xs font-semibold text-purple-600">
                    +24 this week
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                  <Clock className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Completion Rate */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Completion Rate
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">0%</p>
                  <p className="mt-1 text-xs font-semibold text-amber-600">
                    +5% vs last month
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>
            </Card>
          </div>

          {/* LOWER SECTION: RECENT PROJECTS & RECENT ACTIVITY */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Recent Projects */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Recent Projects
                </h3>
                <a
                  href="#projects"
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  View All
                </a>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">
                    Helen Mcfarland
                  </span>
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    planning
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>0/1 tasks completed</span>
                  <span>No deadline</span>
                </div>
                {/* Progress bar */}
                <div className="mt-2">
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>Progress</span>
                    <span>0%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full w-0"></div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Recent Activity */}
            <Card className="p-6 border-slate-100">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Recent Activity
                </h3>
                <Activity className="h-4 w-4 text-slate-400" />
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3 text-xs">
                  <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 shrink-0">
                    <Activity className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-slate-800">
                      Updated task{' '}
                      <span className="font-medium text-blue-600">
                        Nisi quia architecto
                      </span>{' '}
                      in Helen Mcfarland
                    </p>
                    <p className="text-slate-400 mt-0.5">8/4/2025</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}
