import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  Code2,
  Folder,
  FolderPlus,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Settings,
  Sun,
  Trash2,
  TrendingUp,
  User,
  Users,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import type { Project } from '@/api/types'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'

export function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [projects, setProjects] = useState<Project[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  useEffect(() => {
    let isMounted = true

    const fetchProjects = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await projectsApi.getAll()
        if (isMounted) {
          setProjects(data)
        }
      } catch (err) {
        if (isMounted) {
          setError(extractErrorMessage(err))
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchProjects()

    return () => {
      isMounted = false
    }
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleProjectCreated = (newProject: Project) => {
    setProjects((prev) => [newProject, ...prev])
  }

  const handleDeleteProject = async (projectId: number, projectName: string) => {
    if (!window.confirm(`Are you sure you want to delete "${projectName}"? This action cannot be undone.`)) {
      return
    }

    setDeletingId(projectId)
    try {
      await projectsApi.delete(projectId)
      setProjects((prev) => prev.filter((p) => p.id !== projectId))
    } catch (err) {
      alert(extractErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  const username = user?.username || 'Developer'
  const initials = username.slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* PERSISTENT LEFT SIDEBAR */}
      <aside className="w-64 border-r border-slate-200 bg-white flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Header */}
          <div className="h-16 flex items-center px-6 border-b border-slate-100">
            <Link to="/" className="flex items-center gap-2.5">
              <Code2 className="h-6 w-6 text-blue-600" />
              <span className="text-xl font-bold tracking-tight text-slate-900">
                DevTrack
              </span>
            </Link>
          </div>

          {/* Navigation Links */}
          <div className="p-4">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Overview
            </p>
            <nav className="space-y-1">
              <Link
                to="/dashboard"
                className="flex items-center gap-3 rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-600"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </Link>
              <a
                href="#projects"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Folder className="h-4 w-4 text-slate-500" />
                  <span>Projects</span>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {projects.length}
                </span>
              </a>
              <a
                href="#tasks"
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <CheckSquare className="h-4 w-4 text-slate-500" />
                <span>Tasks</span>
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
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="rounded-lg gap-1.5 shadow-sm bg-blue-600 hover:bg-blue-700 text-white"
            >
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
                Here&apos;s an overview of your active projects and development workspace.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="rounded-lg gap-1.5 shadow-sm bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-8 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.location.reload()}
                className="border-red-300 text-red-800 hover:bg-red-100"
              >
                Retry
              </Button>
            </div>
          )}

          {/* 4 STAT CARDS */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {/* Total Projects */}
            <Card className="p-6 border-slate-100 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Total Projects
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {isLoading ? '-' : projects.length}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    Active workspaces
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Folder className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Active Tasks */}
            <Card className="p-6 border-slate-100 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Active Tasks
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">0</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    Sprint underway
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckSquare className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Hours Logged */}
            <Card className="p-6 border-slate-100 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Hours Logged
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">0h</p>
                  <p className="mt-1 text-xs font-semibold text-purple-600">
                    This sprint
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                  <Clock className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Completion Rate */}
            <Card className="p-6 border-slate-100 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Completion Rate
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">0%</p>
                  <p className="mt-1 text-xs font-semibold text-amber-600">
                    Milestones reached
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>
            </Card>
          </div>

          {/* ACTIVE PROJECTS SECTION */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Active Projects
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Projects you own or collaborate on
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsCreateModalOpen(true)}
                className="gap-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Button>
            </div>

            {/* Projects Grid */}
            {isLoading ? (
              <div className="flex min-h-48 items-center justify-center rounded-2xl border border-slate-200/60 bg-white p-12">
                <div className="flex flex-col items-center gap-3 text-slate-500">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  <p className="text-sm font-medium">Loading your projects...</p>
                </div>
              </div>
            ) : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
                  <FolderPlus className="h-7 w-7" />
                </div>
                <h4 className="text-base font-bold text-slate-900">
                  No projects yet
                </h4>
                <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                  Get started by creating your first software project to organize tasks and track progress.
                </p>
                <Button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="mt-6 gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  Create Your First Project
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <Card
                    key={project.id}
                    className="flex flex-col justify-between rounded-2xl border-slate-200/80 bg-white p-6 shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <Folder className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="truncate text-base font-bold text-slate-900">
                              {project.name}
                            </h4>
                            <p className="text-xs text-slate-400">
                              Owner: {project.owner.username}
                            </p>
                          </div>
                        </div>

                        {/* Owner / Member badge */}
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              project.is_owner
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {project.is_owner ? 'Owner' : 'Member'}
                          </span>

                          {/* Delete button (Owner only) */}
                          {project.is_owner && (
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(project.id, project.name)}
                              disabled={deletingId === project.id}
                              className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-50"
                              title="Delete project"
                            >
                              {deletingId === project.id ? (
                                <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Description */}
                      <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-slate-600">
                        {project.description || (
                          <span className="italic text-slate-400">
                            No description provided.
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Card Footer Meta */}
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {project.members_count} {project.members_count === 1 ? 'member' : 'members'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          {new Date(project.created_at).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Project Creation Modal */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onProjectCreated={handleProjectCreated}
      />
    </div>
  )
}
