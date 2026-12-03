// The row of day buttons: All, Today, then the next few days. `children` goes at the end
// (Discover puts the calendar there, for other days and ranges).
function CalendarBar({ dates, dateFilter, toggleDateFilter, showAll, onShowAll, children }) {
  const today = new Date().toDateString()

  return (
    <div className="calendar-bar">
      <button
        type="button"
        className={showAll ? 'calendar-button active' : 'calendar-button'}
        aria-pressed={showAll}
        onClick={onShowAll}
      >
        <span>All</span>
        <span className="calendar-button-sub">games</span>
      </button>
      {dates.map((date) => {
        const active = !showAll && dateFilter === date.toDateString()
        return (
          <button
            type="button"
            key={date.toDateString()}
            className={active ? 'calendar-button active' : 'calendar-button'}
            aria-pressed={active}
            onClick={() => toggleDateFilter(date)}
          >
            <span>
              {date.toDateString() === today ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}
            </span>
            <span>{date.getDate()}</span>
          </button>
        )
      })}
      {children}
    </div>
  )
}

export default CalendarBar
