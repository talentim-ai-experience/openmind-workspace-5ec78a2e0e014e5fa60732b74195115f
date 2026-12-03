import { CHAT_COPY as COPY } from '../constants/copy';
const THINKING_DOTS = ['first', 'second', 'third'] as const;
export function ThinkingIndicator() {
  return (
    <span aria-label={COPY.waiting} className="thinking" role="status">
      <span aria-hidden="true">
        {THINKING_DOTS.map((dot, index) => (
          <i key={dot} style={{ animationDelay: `${index * 120}ms` }} />
        ))}
      </span>
      {COPY.waiting}
    </span>
  );
}
