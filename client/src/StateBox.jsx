// The app's empty, error and loading states (the Game states board of the design).
// `kind`: 'empty' is a dashed box, 'error' a red one, 'loading' plain text.
// Children are the buttons or links that help: className "state-button" (navy), plus "red" or
// "outline" for the other two looks. `small` is a compact version for inside a list, like
// confirming a comment delete.
function StateBox({ kind = 'empty', message, small = false, children }) {
  return (
    <div className={`state-box ${kind}${small ? ' small' : ''}`} role={kind === 'error' ? 'alert' : 'status'}>
      <p>{message}</p>
      {children && <div className="state-actions">{children}</div>}
    </div>
  )
}

export default StateBox
