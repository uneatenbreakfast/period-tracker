import type { CycleDayLabel } from '../lib/cycle'
import { fromISODate } from '../lib/dates'
import { DAY_DATE_TEXT_CLASS } from '../lib/ui'

interface DaySummaryProps {
  date: string
  /** Cycle-day position for the tapped date — null when no period logged yet. */
  label: CycleDayLabel | null
  /** Replace this summary with the notes & mood form (DaySheet). */
  onOpenForm: () => void
  /** Dismiss — returns to just the calendar without opening the form. */
  onClose: () => void
}

/**
 * Inline summary shown UNDER the "day of cycle" text beneath the calendar when
 * a day is tapped, BEFORE the notes & mood form: tells the user where the day
 * sits in the current cycle (e.g. "day 2 of 26"), with a single button that
 * opens the full logging form (DaySheet) as a modal.
 */
export default function DaySummary({ date, label, onOpenForm, onClose }: DaySummaryProps) {
  const title = fromISODate(date).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  return (
    <section
      data-day-summary
      className="w-full border-t border-rose-100 bg-white px-4 pb-5 pt-4"
    >
      <div className="mb-1 flex items-start justify-between">
        <h2 className={`text-lg font-extrabold ${DAY_DATE_TEXT_CLASS}`}>{title}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-cream p-2 text-ink-soft transition-colors hover:bg-rose-50 hover:text-rose-500"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <p className="mt-2 text-center text-2xl font-extrabold tracking-tight text-ink">
        {label === null
          ? 'No cycle yet'
          : label.total === null
            ? `Day ${label.day}`
            : `Day ${label.day} of ${label.total}`}
      </p>
      <p className="mt-1 text-center text-xs text-ink-soft">
        {label === null
          ? 'Log your period days to place this day in a cycle.'
          : 'Tap below to log your notes, flow and symptoms for this day.'}
      </p>
      <button
        type="button"
        onClick={onOpenForm}
        className="mt-5 w-full rounded-full bg-rose-400 px-5 py-3 text-sm font-bold text-white shadow-[0_3px_10px_rgba(217,111,147,0.4)] transition-colors hover:bg-rose-500"
      >
        Open notes &amp; mood
      </button>
    </section>
  )
}
