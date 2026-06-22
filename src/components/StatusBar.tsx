export function StatusBar() {
  return (
    <div className="status-bar" aria-label="Status">
      <div className="status-bar__left">
        <span className="status-bar__dot" aria-hidden />
        <span className="status-bar__text">
          424 substances · HSE EH40/2005 Workplace Exposure Limits
        </span>
      </div>
      <div className="status-bar__right">
        <span className="status-bar__hint">
          Press <kbd className="status-bar__kbd">⌘K</kbd> for commands
        </span>
      </div>
    </div>
  );
}
