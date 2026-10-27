import { useEffect, useState, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckSquare,
  Clock,
  Folder,
  FolderPlus,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import { tasksApi } from '@/api/tasks'
import type { NotificationItem, Project, Task } from '@/api/types'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { InviteMemberModal } from '@/components/projects/InviteMemberModal'
import { ProjectTeamCard } from '@/components/projects/ProjectTeamCard'
import { CreateTaskModal } from '@/components/tasks/CreateTaskModal'
import { KanbanBoard } from '@/components/tasks/KanbanBoard'
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAuth } from '@/hooks/useAuth'
import { filterTasks } from '@/utils/taskFilters'

type DashboardTab = 'overview' | 'projects' | 'tasks' | 'team' | 'settings'

export function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  // Navigation tab state
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview')

  // Data state
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Modals state
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false)
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false)
  const [isInviteMemberOpen, setIsInviteMemberOpen] = useState(false)
  const [inviteModalProjectId, setInviteModalProjectId] = useState<number | undefined>(undefined)
  const [selectedTaskForDetail, setSelectedTaskForDetail] = useState<Task | null>(null)

  // Task view mode & filter state (Issue #10)
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board')
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<number | 'ALL'>('ALL')
  const [taskFilterStatus, setTaskFilterStatus] = useState<string>('ALL')
  const [taskSearch, setTaskSearch] = useState('')
  const [showMyTasks, setShowMyTasks] = useState(false)

  // Action loading states
  const [deletingProjectId, setDeletingProjectId] = useState<number | null>(null)
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: React.ReactNode
    confirmText?: string
    cancelText?: string
    isLoading?: boolean
    error?: string | null
    onConfirm: () => void | Promise<void>
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  })

  // Dynamic Topbar notifications state
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('devtrack_read_notifs') || '[]')
    } catch {
      return []
    }
  })

  // Auto-dismiss action error after 5s
  useEffect(() => {
    if (!actionError) return
    const timer = setTimeout(() => setActionError(null), 5000)
    return () => clearTimeout(timer)
  }, [actionError])

  // Dynamic notifications generated from live workspace projects and tasks
  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = []

    // 1. Tasks assigned to current user
    tasks.forEach((t) => {
      if (t.assignee && user && t.assignee.id === user.id) {
        list.push({
          id: `task-assign-${t.id}`,
          title: 'Task Assigned',
          message: `You are assigned to "${t.title}" in ${t.project.name}.`,
          time: new Date(t.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          read: readNotifIds.includes(`task-assign-${t.id}`),
          type: 'task',
        })
      }
    })

    // 2. High priority tasks
    tasks.forEach((t) => {
      if (t.priority === 'HIGH' && t.status !== 'DONE') {
        list.push({
          id: `task-urgent-${t.id}`,
          title: 'High Priority Alert',
          message: `"${t.title}" in ${t.project.name} is marked as HIGH priority.`,
          time: new Date(t.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          read: readNotifIds.includes(`task-urgent-${t.id}`),
          type: 'task',
        })
      }
    })

    // 3. Tasks in review
    tasks.forEach((t) => {
      if (t.status === 'REVIEW') {
        list.push({
          id: `task-review-${t.id}`,
          title: 'Ready for Review',
          message: `"${t.title}" in ${t.project.name} is awaiting review.`,
          time: new Date(t.updated_at || t.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          read: readNotifIds.includes(`task-review-${t.id}`),
          type: 'task',
        })
      }
    })

    // 4. Projects workspace
    projects.forEach((p) => {
      list.push({
        id: `project-${p.id}`,
        title: 'Project Workspace',
        message: `Project "${p.name}" has ${p.members_count} team member(s).`,
        time: new Date(p.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        read: readNotifIds.includes(`project-${p.id}`),
        type: 'project',
      })
    })

    return list
  }, [tasks, projects, user, readNotifIds])

  // Click outside to close notifications popover
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false)
      }
    }
    if (isNotificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isNotificationsOpen])

  // Topbar theme state
  const [isDark, setIsDark] = useState<boolean>(() => {
    return localStorage.getItem('devtrack_theme') === 'dark' || document.documentElement.classList.contains('dark')
  })

  // Theme effect
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('devtrack_theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('devtrack_theme', 'light')
    }
  }, [isDark])

  // Fetch initial data
  useEffect(() => {
    let isMounted = true

    const loadData = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const [projectsData, tasksData] = await Promise.all([
          projectsApi.getAll(),
          tasksApi.getAll(),
        ])
        if (isMounted) {
          setProjects(projectsData)
          setTasks(tasksData)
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

    loadData()

    return () => {
      isMounted = false
    }
  }, [])

  // Dynamic calculated metrics
  const stats = useMemo(() => {
    const totalProjects = projects.length
    const activeTasks = tasks.filter((t) => t.status !== 'DONE').length
    const doneTasks = tasks.filter((t) => t.status === 'DONE').length
    const completionRate = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0
    return {
      totalProjects,
      activeTasks,
      doneTasks,
      completionRate,
    }
  }, [projects, tasks])

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleProjectCreated = (newProject: Project) => {
    setProjects((prev) => [newProject, ...prev])
  }

  const handleTaskCreated = (newTask: Task) => {
    setTasks((prev) => [newTask, ...prev])
  }

  const handleMemberInvited = (projectId: number) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, members_count: p.members_count + 1 } : p
      )
    )
  }

  const closeConfirmDialog = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: null }))
  }

  const handleOpenConfirmDialog = (config: {
    title: string
    message: React.ReactNode
    confirmText?: string
    cancelText?: string
    onConfirm: () => Promise<void> | void
  }) => {
    setConfirmDialog({
      isOpen: true,
      title: config.title,
      message: config.message,
      confirmText: config.confirmText || 'Confirm',
      cancelText: config.cancelText || 'Cancel',
      error: null,
      isLoading: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isLoading: true, error: null }))
        try {
          await config.onConfirm()
          setConfirmDialog((prev) => ({ ...prev, isOpen: false, isLoading: false }))
        } catch (err) {
          setConfirmDialog((prev) => ({
            ...prev,
            isLoading: false,
            error: extractErrorMessage(err),
          }))
        }
      },
    })
  }

  const handleDeleteProject = (projectId: number, projectName: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Project',
      message: (
        <span>
          Are you sure you want to delete <strong className="font-semibold text-slate-900 dark:text-white">"{projectName}"</strong>? This will also delete all associated tasks.
        </span>
      ),
      confirmText: 'Yes, Delete',
      cancelText: 'No, Cancel',
      error: null,
      isLoading: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isLoading: true, error: null }))
        setDeletingProjectId(projectId)
        try {
          await projectsApi.delete(projectId)
          setProjects((prev) => prev.filter((p) => p.id !== projectId))
          setTasks((prev) => prev.filter((t) => t.project.id !== projectId))
          setConfirmDialog((prev) => ({ ...prev, isOpen: false, isLoading: false }))
        } catch (err) {
          setConfirmDialog((prev) => ({
            ...prev,
            isLoading: false,
            error: extractErrorMessage(err),
          }))
        } finally {
          setDeletingProjectId(null)
        }
      },
    })
  }

  const handleDeleteTask = (taskId: number, taskTitle?: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Task',
      message: (
        <span>
          Are you sure you want to delete {taskTitle ? (
            <strong className="font-semibold text-slate-900 dark:text-white">"{taskTitle}"</strong>
          ) : (
            'this task'
          )}? This action cannot be undone.
        </span>
      ),
      confirmText: 'Yes, Delete',
      cancelText: 'No, Cancel',
      error: null,
      isLoading: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isLoading: true, error: null }))
        setDeletingTaskId(taskId)
        try {
          await tasksApi.delete(taskId)
          setTasks((prev) => prev.filter((t) => t.id !== taskId))
          setConfirmDialog((prev) => ({ ...prev, isOpen: false, isLoading: false }))
        } catch (err) {
          setConfirmDialog((prev) => ({
            ...prev,
            isLoading: false,
            error: extractErrorMessage(err),
          }))
        } finally {
          setDeletingTaskId(null)
        }
      },
    })
  }

  const handleTaskStatusChange = async (taskId: number, newStatus: 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE') => {
    try {
      const updated = await tasksApi.update(taskId, { status: newStatus })
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)))
    } catch (err) {
      setActionError(extractErrorMessage(err))
    }
  }

  const markAllNotificationsRead = () => {
    const allIds = notifications.map((n) => n.id)
    setReadNotifIds(allIds)
    localStorage.setItem('devtrack_read_notifs', JSON.stringify(allIds))
  }

  const handleTaskUpdated = (updated: Task) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
  }

  // Only patch checklist counters so other fields edited in the modal are never overwritten
  const handleChecklistChange = (taskId: number, completed: number, total: number) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, subtasks_completed: completed, subtasks_total: total } : t
      )
    )
  }

  const handleTaskDeleted = (taskId: number) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }

  const filteredTasks = useMemo(
    () =>
      filterTasks(tasks, {
        projectId: selectedProjectFilter,
        status: taskFilterStatus,
        search: taskSearch,
        assigneeId: showMyTasks ? user?.id ?? null : null,
      }),
    [tasks, selectedProjectFilter, taskFilterStatus, taskSearch, showMyTasks, user]
  )
  const hasActiveTaskFilters = taskSearch.trim() !== '' || showMyTasks

  const username = user?.username || 'Developer'
  const initials = username.slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors">
      {/* PERSISTENT LEFT SIDEBAR */}
      <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Header */}
          <div className="h-16 flex items-center px-6 border-b border-slate-100 dark:border-slate-800">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="DevTrack Logo"
                className="h-8 w-8 object-contain rounded-lg shadow-xs"
              />
              <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                DevTrack
              </span>
            </Link>
          </div>

          {/* Navigation Links */}
          <div className="p-4">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              Workspace
            </p>
            <nav className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'projects'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Folder className="h-4 w-4" />
                  <span>Projects</span>
                </div>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold">
                  {projects.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'tasks'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CheckSquare className="h-4 w-4" />
                  <span>Tasks</span>
                </div>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold">
                  {tasks.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'team'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Team & Members</span>
              </button>
            </nav>

            {/* Account Section */}
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-8 mb-3">
              Account
            </p>
            <nav className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Settings className="h-4 w-4" />
                <span>Settings</span>
              </button>
            </nav>
          </div>
        </div>

        {/* Bottom User Card */}
        <div className="border-t border-slate-100 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold text-white text-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {username}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user?.email || 'developer@devtrack.io'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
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
        <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between px-8 relative z-20">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-5 w-5 text-slate-500" />
            <h1 className="text-base font-semibold capitalize text-slate-900 dark:text-white">
              {activeTab}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Action Buttons */}
            <Button
              size="sm"
              onClick={() => setIsCreateTaskOpen(true)}
              disabled={projects.length === 0}
              variant="outline"
              className="gap-1.5 shadow-xs text-xs font-semibold"
            >
              <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
              Add Task
            </Button>

            <Button
              size="sm"
              onClick={() => setIsCreateProjectOpen(true)}
              className="rounded-lg gap-1.5 shadow-sm bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              New Project
            </Button>

            {/* Notification Bell with Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* Notification Popover Dropdown */}
              {isNotificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-xl border border-slate-200 dark:border-slate-800 z-50">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      Notifications ({notifications.length})
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-xl text-xs transition-colors ${
                            item.read
                              ? 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                              : 'bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-white border border-blue-100 dark:border-blue-900'
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span>{item.title}</span>
                            <span className="text-[10px] text-slate-400">{item.time}</span>
                          </div>
                          <p className="mt-1 leading-relaxed text-[11px] text-slate-500 dark:text-slate-400">{item.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Dark Mode Theme Toggle */}
            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Toggle theme"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Profile Avatar */}
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-700 dark:text-blue-300">
              {initials}
            </div>
          </div>
        </header>

        {/* Dashboard Workspace */}
        <main className="flex-1 p-8 overflow-y-auto">
          {/* Welcome Banner */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Welcome back, {username}!
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Here&apos;s a live overview of your projects, tasks, and team collaborations.
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-8 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-300"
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

          {/* DYNAMIC STAT CARDS */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {/* Total Projects */}
            <Card className="p-6 border-slate-100 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Projects</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                    {isLoading ? '-' : stats.totalProjects}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-blue-600">Active workspaces</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                  <Folder className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Active Tasks */}
            <Card className="p-6 border-slate-100 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Tasks</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                    {isLoading ? '-' : stats.activeTasks}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">In backlog / progress</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                  <CheckSquare className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Completed Tasks */}
            <Card className="p-6 border-slate-100 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Done Tasks</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                    {isLoading ? '-' : stats.doneTasks}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-purple-600">Successfully closed</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400">
                  <Clock className="h-6 w-6" />
                </div>
              </div>
            </Card>

            {/* Completion Rate */}
            <Card className="p-6 border-slate-100 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion Rate</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                    {isLoading ? '-' : `${stats.completionRate}%`}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-amber-600">Sprint progress</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </div>
            </Card>
          </div>

          {/* TAB 1: OVERVIEW OR PROJECTS VIEW */}
          {(activeTab === 'overview' || activeTab === 'projects') && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Active Projects</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Projects you own or collaborate on
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setIsCreateProjectOpen(true)}
                  className="gap-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Project
                </Button>
              </div>

              {isLoading ? (
                <div className="flex min-h-48 items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12">
                  <div className="flex flex-col items-center gap-3 text-slate-500">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <p className="text-sm font-medium">Loading workspaces...</p>
                  </div>
                </div>
              ) : projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950 text-blue-600 mb-4">
                    <FolderPlus className="h-7 w-7" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">No projects yet</h4>
                  <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                    Create your first software development project to organize tasks and assign team members.
                  </p>
                  <Button
                    onClick={() => setIsCreateProjectOpen(true)}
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
                      className="flex flex-col justify-between rounded-2xl border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs hover:shadow-md transition-shadow"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                              <Folder className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="truncate text-base font-bold text-slate-900 dark:text-white">
                                {project.name}
                              </h4>
                              <p className="text-xs text-slate-400">Owner: {project.owner.username}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                project.can_manage
                                  ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {project.is_owner ? 'Owner' : project.can_manage ? 'Admin' : 'Member'}
                            </span>

                            {project.is_owner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(project.id, project.name)}
                                disabled={deletingProjectId === project.id}
                                className="rounded-lg p-1 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 transition-colors cursor-pointer"
                                title="Delete project"
                              >
                                {deletingProjectId === project.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-red-600" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                          {project.description || <span className="italic text-slate-400">No description provided.</span>}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInviteModalProjectId(project.id)
                              setIsInviteMemberOpen(true)
                            }}
                            className="inline-flex items-center gap-1.5 text-blue-600 hover:underline cursor-pointer"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>{project.members_count} members</span>
                            <UserPlus className="h-3 w-3 ml-0.5 opacity-70" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>{new Date(project.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TASKS VIEW (Issue #9 & #10) */}
          {activeTab === 'tasks' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Tasks Management</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Interactive Kanban board and sprint tasks across your projects
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Real-time task search (title, description or key like DT-12) */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Search tasks or DT-12..."
                      aria-label="Search tasks"
                      className="h-8 w-48 sm:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-7 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
                    />
                    {taskSearch && (
                      <button
                        type="button"
                        onClick={() => setTaskSearch('')}
                        aria-label="Clear search"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* "My Tasks" quick toggle */}
                  <button
                    type="button"
                    onClick={() => setShowMyTasks((prev) => !prev)}
                    aria-pressed={showMyTasks}
                    className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      showMyTasks
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    My Tasks
                  </button>

                  {/* Project Selector Filter */}
                  <select
                    value={selectedProjectFilter}
                    onChange={(e) =>
                      setSelectedProjectFilter(
                        e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                      )
                    }
                    className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-hidden"
                  >
                    <option value="ALL">All Projects ({tasks.length})</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  {/* View Mode Toggle: Board vs List */}
                  <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setViewMode('board')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        viewMode === 'board'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      Board
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      List
                    </button>
                  </div>

                  <Button
                    size="sm"
                    onClick={() => setIsCreateTaskOpen(true)}
                    disabled={projects.length === 0}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Task
                  </Button>
                </div>
              </div>

              {/* View 1: Interactive Kanban Board (Issue #10) */}
              {viewMode === 'board' ? (
                <KanbanBoard
                  tasks={filteredTasks}
                  onTaskClick={(t) => setSelectedTaskForDetail(t)}
                  onTaskStatusChange={handleTaskStatusChange}
                />
              ) : (
                /* View 2: Classic List View */
                <div className="space-y-4">
                  {/* Status Filter Tabs */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {['ALL', 'BACKLOG', 'IN_PROGRESS', 'REVIEW', 'DONE'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setTaskFilterStatus(s)}
                        className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                          taskFilterStatus === s
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        {s.replace('_', ' ')}
                      </button>
                    ))}
                  </div>

                  {filteredTasks.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
                      <CheckSquare className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600 mb-3" />
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">No tasks found</h4>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {hasActiveTaskFilters
                          ? 'No tasks match your search or "My Tasks" filter.'
                          : 'No tasks match the selected filter. Click "Add Task" to create one.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredTasks.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => setSelectedTaskForDetail(t)}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs hover:border-blue-400 dark:hover:border-blue-500 transition-all cursor-pointer"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  t.status === 'DONE'
                                    ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60'
                                    : t.status === 'IN_PROGRESS'
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60'
                                    : t.status === 'REVIEW'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800'
                                }`}
                              >
                                {t.status.replace('_', ' ')}
                              </span>
                              <span className="text-xs font-semibold text-slate-400">• {t.project.name}</span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                  t.priority === 'HIGH'
                                    ? 'text-red-600 bg-red-50 dark:bg-red-950/40'
                                    : t.priority === 'MEDIUM'
                                    ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40'
                                    : 'text-slate-600 bg-slate-50 dark:bg-slate-800'
                                }`}
                              >
                                {t.priority}
                              </span>
                            </div>
                            <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{t.title}</h4>
                            {t.description && <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{t.description}</p>}
                          </div>

                          <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                            <div className="text-right text-xs">
                              <p className="text-slate-400">Assignee</p>
                              <p className="font-medium text-slate-800 dark:text-slate-200">
                                {t.assignee ? t.assignee.username : <span className="italic text-slate-400">Unassigned</span>}
                              </p>
                            </div>

                            {/* Status switcher pills */}
                            <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 text-xs">
                              {(['BACKLOG', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const).map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => handleTaskStatusChange(t.id, s)}
                                  title={`Set ${s}`}
                                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                    t.status === s ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-900'
                                  }`}
                                >
                                  {s === 'IN_PROGRESS' ? 'Prog' : s === 'BACKLOG' ? 'Back' : s === 'REVIEW' ? 'Rev' : 'Done'}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteTask(t.id, t.title)}
                              disabled={deletingTaskId === t.id}
                              className="p-1.5 text-slate-400 hover:text-red-600 transition-colors rounded-lg cursor-pointer"
                              title="Delete task"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TEAM & COLLABORATION VIEW */}
          {activeTab === 'team' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Project Members & Collaborators</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Manage team access, pending invitations, and assign developers to tasks
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setIsInviteMemberOpen(true)}
                  disabled={projects.length === 0}
                  className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Invite Member
                </Button>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
                  <Users className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                  <h4 className="font-bold text-slate-800 dark:text-slate-200 text-base">No projects created yet</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                    Create your first project to start collaborating and inviting team members.
                  </p>
                  <Button size="sm" onClick={() => setIsCreateProjectOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                    Create Project
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {projects.map((p) => (
                    <ProjectTeamCard
                      key={p.id}
                      project={p}
                      currentUser={user}
                      onInviteClick={(projId) => {
                        setInviteModalProjectId(projId)
                        setIsInviteMemberOpen(true)
                      }}
                      onMemberCountChange={(projId, newCount) => {
                        setProjects((prev) =>
                          prev.map((proj) =>
                            proj.id === projId ? { ...proj, members_count: newCount } : proj
                          )
                        )
                      }}
                      onOpenConfirmDialog={handleOpenConfirmDialog}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Account & Preferences</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage your developer profile and application preferences
                </p>
              </div>

              <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-2xl bg-blue-600 text-white font-bold text-xl flex items-center justify-center shadow-md">
                    {initials}
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">{username}</h4>
                    <p className="text-xs text-slate-400">{user?.email || 'developer@devtrack.io'}</p>
                    <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 text-[10px] font-bold">
                      ACTIVE USER • ID #{user?.id ?? 1}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <h5 className="font-bold text-xs uppercase text-slate-400 tracking-wider">Appearance</h5>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">Dark Theme</p>
                      <p className="text-xs text-slate-500">Toggle between dark and light workspace interface</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDark(!isDark)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                        isDark ? 'bg-blue-600' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                          isDark ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-sm text-red-600">Sign Out</p>
                    <p className="text-xs text-slate-400">Terminate your current authenticated session</p>
                  </div>
                  <Button variant="outline" onClick={handleLogout} className="text-xs text-red-600 border-red-200 hover:bg-red-50">
                    Log Out
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* MODALS */}
      <CreateProjectModal
        isOpen={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
        onProjectCreated={handleProjectCreated}
      />

      <CreateTaskModal
        isOpen={isCreateTaskOpen}
        projects={projects}
        selectedProjectId={selectedProjectFilter !== 'ALL' ? selectedProjectFilter : undefined}
        onClose={() => setIsCreateTaskOpen(false)}
        onTaskCreated={handleTaskCreated}
      />

      <InviteMemberModal
        isOpen={isInviteMemberOpen}
        projects={projects}
        selectedProjectId={inviteModalProjectId}
        onClose={() => {
          setIsInviteMemberOpen(false)
          setInviteModalProjectId(undefined)
        }}
        onMemberInvited={handleMemberInvited}
      />

      {/* Task Details & Comments Modal (Issue #9) */}
      <TaskDetailModal
        isOpen={Boolean(selectedTaskForDetail)}
        task={selectedTaskForDetail}
        onClose={() => setSelectedTaskForDetail(null)}
        onTaskUpdated={handleTaskUpdated}
        onChecklistChange={handleChecklistChange}
        onTaskDeleted={handleTaskDeleted}
      />

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
        error={confirmDialog.error}
        isLoading={confirmDialog.isLoading}
        onConfirm={confirmDialog.onConfirm}
        onClose={closeConfirmDialog}
      />

      {/* Action Error Notification Toast */}
      {actionError && (
        <div
          role="alert"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 shadow-xl dark:border-red-900/50 dark:bg-red-950/90 dark:text-red-300 animate-in slide-in-from-bottom-2"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <span className="font-medium">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="ml-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}
