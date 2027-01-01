import "./signal-mark.css";

export default function SignalMark() {
  return (
    <span className="signal-welcome-mark" dir="ltr" aria-hidden="true">
      {[22.5, 50, 82.5, 42.5, 100, 67.5, 30].map((height) => (
        <span key={height} style={{ height: `${height}%` }} />
      ))}
    </span>
  );
}
