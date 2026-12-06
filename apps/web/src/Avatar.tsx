export function Avatar({ name, bot }: { name: string; bot?: boolean }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span className={`avatar ${bot ? 'bot' : ''}`} style={bot ? undefined : { background: `hsl(${hue} 70% 60%)` }} aria-hidden="true">
      {bot ? 'AI' : [...name][0]}
    </span>
  );
}
