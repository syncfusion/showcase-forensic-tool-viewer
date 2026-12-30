// The one loading indicator: a spinner ring and visible text in a role="status" region. Its styles are in
// index.html too, so the startup frame looks the same before the app's CSS has loaded. `overlay` covers its
// positioned parent (a control loading a document); the default sits in the page's content area.
export function LoadingState({ label, variant = 'page' }: { label: string; variant?: 'page' | 'overlay' }) {
  return (
    <div className={`app-loading${variant === 'overlay' ? ' app-loading--overlay' : ''}`} role="status" aria-live="polite">
      <div className="app-loading__ring" aria-hidden="true" />
      <div>{label}</div>
    </div>
  );
}
