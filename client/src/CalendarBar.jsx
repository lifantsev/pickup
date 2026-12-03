function CalendarBar ({dateFilter, toggleDateFilter, dates, showAll, onShowAll}){
    return (
        <div className = 'calendar-bar'>
          <button
            type="button"
            className={showAll ? 'calendar-button active' : 'calendar-button'}
            aria-pressed={showAll}
            onClick={onShowAll}>
                <span>All</span>
                <span>Games</span>
          </button>
          {dates.map((date) => (
            <button 
            key={date.toDateString()} 
            className= {!showAll && dateFilter === date.toDateString()? "calendar-button active": "calendar-button"}
            onClick={() => toggleDateFilter(date)}>
                <span>
                    {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span>
                    {date.getDate()}
                </span>
                
            </button>
          ))}
            
        </div>
    )
}

export default CalendarBar