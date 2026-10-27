import React, { useState } from 'react'
import {
  Calendar,
  CheckSquare,
  Clock,
  Folder,
  GripVertical,
  User,
} from 'lucide-react'
import type { Task } from '@/api/types'
import { getTaskUrgency } from '@/utils/date'

interface KanbanBoardProps {
  tasks: Task[]
  onTaskClick: (task: Task) => void
  onTaskStatusChange: (taskId: number, newStatus: Task['status']) => void
}

interface ColumnConfig {
  status: Task['status']
  title: string
  dotColor: string
  badgeBg: string
  badgeText: string
  columnBg: string
  borderColor: string
}

const COLUMNS: ColumnConfig[] = [
  {
    status: 'BACKLOG',
    title: 'Backlog',
    dotColor: 'bg-slate-400',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-700 dark:text-slate-300',
    columnBg: 'bg-slate-50/70 dark:bg-slate-900/40',
    borderColor: 'border-slate-200 dark:border-slate-800',
  },
  {
    status: 'IN_PROGRESS',
    title: 'In Progress',
    dotColor: 'bg-blue-500',
    badgeBg: 'bg-blue-50 dark:bg-blue-950/60',
    badgeText: 'text-blue-700 dark:text-blue-300',
    columnBg: 'bg-blue-50/30 dark:bg-blue-950/20',
    borderColor: 'border-blue-100 dark:border-blue-900/60',
  },
  {
    status: 'REVIEW',
    title: 'Review',
    dotColor: 'bg-amber-500',
    badgeBg: 'bg-amber-50 dark:bg-amber-950/60',
    badgeText: 'text-amber-700 dark:text-amber-300',
    columnBg: 'bg-amber-50/30 dark:bg-amber-950/20',
    borderColor: 'border-amber-100 dark:border-amber-900/60',
  },
  {
    status: 'DONE',
    title: 'Done',
    dotColor: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    columnBg: 'bg-emerald-50/30 dark:bg-emerald-950/20',
    borderColor: 'border-emerald-100 dark:border-emerald-900/60',
  },
]

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks,
  onTaskClick,
  onTaskStatusChange,
}) => {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<Task['status'] | null>(null)

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, taskId: number) => {
    e.dataTransfer.setData('text/plain', String(taskId))
    e.dataTransfer.effectAllowed = 'move'
    setDraggedTaskId(taskId)
  }

  const handleDragEnd = () => {
    setDraggedTaskId(null)
    setDragOverColumn(null)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, status: Task['status']) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverColumn !== status) {
      setDragOverColumn(status)
    }
  }

  const handleDragLeave = (status: Task['status']) => {
    if (dragOverColumn === status) {
      setDragOverColumn(null)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetStatus: Task['status']) => {
    e.preventDefault()
    setDragOverColumn(null)
    setDraggedTaskId(null)

    const rawId = e.dataTransfer.getData('text/plain')
    const taskId = Number(rawId)
    if (!taskId) return

    const task = tasks.find((t) => t.id === taskId)
    if (task && task.status !== targetStatus) {
      onTaskStatusChange(taskId, targetStatus)
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.status)
        const isDragOver = dragOverColumn === col.status

        return (
          <div
            key={col.status}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={() => handleDragLeave(col.status)}
            onDrop={(e) => handleDrop(e, col.status)}
            className={`flex flex-col rounded-2xl border p-4 transition-all min-h-[520px] ${col.columnBg} ${col.borderColor} ${
              isDragOver
                ? 'ring-2 ring-blue-500 bg-blue-50/70 dark:bg-blue-950/40 border-blue-400 border-dashed scale-[1.01]'
                : ''
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/60 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dotColor}`} />
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  {col.title}
                </h4>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${col.badgeBg} ${col.badgeText}`}
              >
                {columnTasks.length}
              </span>
            </div>

            {/* Droppable Task Cards Container */}
            <div className="flex-1 space-y-3">
              {columnTasks.length === 0 ? (
                <div
                  className={`h-36 flex flex-col items-center justify-center rounded-xl border border-dashed text-xs text-slate-400 p-4 text-center transition-colors ${
                    isDragOver
                      ? 'border-blue-400 bg-blue-100/30 text-blue-600'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Clock className="h-5 w-5 mb-1.5 opacity-40" />
                  <span>No tasks in {col.title}</span>
                  <span className="text-[11px] opacity-70 mt-0.5">Drag tasks here</span>
                </div>
              ) : (
                columnTasks.map((task) => {
                  const isBeingDragged = draggedTaskId === task.id
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onTaskClick(task)}
                      className={`group relative rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs hover:shadow-md hover:border-blue-400 dark:hover:border-blue-500 transition-all cursor-grab active:cursor-grabbing ${
                        isBeingDragged ? 'opacity-40 scale-95' : 'opacity-100'
                      }`}
                    >
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {task.task_key && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 shrink-0">
                              {task.task_key}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
                            <Folder className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate">{task.project.name}</span>
                          </span>
                        </div>

                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                            task.priority === 'HIGH'
                              ? 'text-red-700 bg-red-50 dark:bg-red-950/50 dark:text-red-300'
                              : task.priority === 'MEDIUM'
                              ? 'text-amber-700 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>

                      {/* Title */}
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {task.title}
                      </h5>

                      {/* Description Preview */}
                      {task.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                          {task.description}
                        </p>
                      )}

                      {/* Footer Row */}
                      <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 font-medium">
                          {task.assignee ? (
                            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                              <div className="h-5 w-5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[9px] font-bold">
                                {task.assignee.username.slice(0, 2).toUpperCase()}
                              </div>
                              <span className="truncate max-w-[90px]">{task.assignee.username}</span>
                            </div>
                          ) : (
                            <span className="flex items-center gap-1 text-slate-400 italic">
                              <User className="h-3 w-3" />
                              Unassigned
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Checklist preview counter (Issue #24) */}
                          {(task.subtasks_total ?? 0) > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                task.subtasks_completed === task.subtasks_total
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                              title={`${task.subtasks_completed ?? 0} of ${task.subtasks_total} checklist items completed`}
                            >
                              <CheckSquare className="h-3 w-3 shrink-0" />
                              <span>
                                {task.subtasks_completed ?? 0}/{task.subtasks_total}
                              </span>
                            </span>
                          )}
                          {task.due_date &&
                            (() => {
                              const urgency = getTaskUrgency(task.due_date, task.status)
                              if (!urgency) return null
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${urgency.badgeClass}`}
                                  title={`Due: ${new Date(task.due_date).toLocaleDateString()}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${urgency.dotClass}`} />
                                  <Calendar className="h-3 w-3 shrink-0" />
                                  <span>{urgency.label}</span>
                                </span>
                              )
                            })()}
                          <GripVertical className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
