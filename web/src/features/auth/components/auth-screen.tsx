import { Brand } from '../../../components/shared/brand';
import { AUTH_COPY as COPY } from '../constants/copy';
import { AuthForm } from './auth-form';
export function AuthScreen() {
  return (
    <main className="auth-screen">
      <header>
        <Brand />
      </header>
      <section className="auth-intro">
        <p className="eyebrow">{COPY.tagline}</p>
        <h1>{COPY.title}</h1>
        <p>{COPY.description}</p>
      </section>
      <AuthForm />
      <p className="auth-privacy">{COPY.privacy}</p>
    </main>
  );
}
