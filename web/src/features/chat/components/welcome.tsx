import { Brand } from '../../../components/shared/brand';
import { CHAT_COPY as COPY } from '../constants/copy';
export function Welcome() {
  return (
    <div className="welcome">
      <Brand compact />
      <p className="eyebrow">{COPY.eyebrow}</p>
      <h1>{COPY.title}</h1>
      <p>{COPY.description}</p>
    </div>
  );
}
