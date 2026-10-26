import React, { useEffect, useState } from 'react'
import {
  ArrowRightLeft,
  Calendar,
  Flag,
  History,
  Loader2,
  MessageSquare,
  PlusCircle,
  UserCheck,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { tasksApi } from '@/api/tasks'
import type { ActivityAction, ActivityLogEntry } from '@/api/types'
import { activityActorName, describeActivity } from '@/utils/activity'

interface ActivityTimelineProps {
  taskId: number
  /** Changes whenever the task or its comments change, triggering a refetch */
  refreshKey: string
}

const ACTION_ICONS: Record<ActivityAction, React.ComponentType<{ className?: string }>> = {
  CREATED: PlusCircle,
  STATUS_CHANGED: ArrowRightLeft,
  PRIORITY_CHANGED: Flag,
  ASSIGNED: UserCheck,
  DUE_DATE_CHANGED: Calendar,
  COMMENTED: MessageSquare,
}

function formatTimestamp(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ taskId, refreshKey }) => {
  const [entries, setEntries] = useState<ActivityLogEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    const fetchActivity = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await tasksApi.getActivity(taskId)
        if (isMounted) setEntries(data)
      } catch (err) {
        if (isMounted) setError(extractErrorMessage(err))
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    fetchActivity()
    return () => {
      isMounted = false
    }
  }, [taskId, refreshKey])

  if (isLoading && entries.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        <span className="text-xs">Loading activity...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-2.5 text-xs text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
        {error}
      </div>
    )
  }

  if (entries.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        <History className="h-5 w-5 mx-auto mb-1.5" />
        No activity recorded yet.
      </div>
    )
  }

  return (
    <ol className="relative max-h-72 overflow-y-auto pr-1 space-y-3 border-l border-slate-200 dark:border-slate-800 ml-2.5">
      {entries.map((entry) => {
        const Icon = ACTION_ICONS[entry.action] ?? History
        return (
          <li key={entry.id} className="relative pl-5">
            <span className="absolute -left-[11px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              <Icon className="h-3 w-3" />
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
              <span className="font-bold text-slate-900 dark:text-white">{activityActorName(entry)}</span>{' '}
              {describeActivity(entry)}
            </p>
            {entry.action === 'COMMENTED' && entry.new_value && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 italic line-clamp-2">
                &ldquo;{entry.new_value}&rdquo;
              </p>
            )}
            <time dateTime={entry.created_at} className="text-[10px] text-slate-400">
              {formatTimestamp(entry.created_at)}
            </time>
          </li>
        )
      })}
    </ol>
  )
}
