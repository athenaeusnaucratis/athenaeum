// The small centred card used by the sign-in and new-password pages.
// Form styles (.login-field, .login-btn, .login-error, .login-note, .login-link)
// are defined here so both pages share them.
export default function AuthCard({ tagline, children }) {
  return (
    <div className="login-wrap">
      <style>{`
        .login-wrap {
          min-height: 100vh; display: flex; align-items: center; justify-content: center;
          padding: 2rem;
        }
        .login-card {
          width: 100%; max-width: 380px;
          border: 1px solid var(--rule); padding: 3rem 2.5rem;
          background: var(--warm-mid);
        }
        .login-logo {
          font-family: var(--serif); font-size: 1.4rem; font-weight: 300;
          color: var(--ink); text-align: center; margin-bottom: 0.4rem;
        }
        .login-logo em { font-style: italic; color: var(--coral); }
        .login-tagline {
          font-family: var(--mono); font-size: var(--text-min); color: var(--muted);
          letter-spacing: 0.18em; text-transform: uppercase;
          text-align: center; margin-bottom: 2.5rem;
        }
        .login-field { display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 1.2rem; }
        .login-field label {
          font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.12em;
          text-transform: uppercase; color: var(--muted);
        }
        .login-field input {
          font-family: var(--serif); font-size: 1rem; color: var(--ink);
          background: transparent; border: none; border-bottom: 1px solid var(--rule);
          padding: 0.4rem 0;
          transition: border-color 0.15s;
        }
        .login-field input:focus { border-bottom-color: var(--coral); }
        .login-btn {
          font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.1em;
          text-transform: uppercase; color: var(--parchment); background: var(--coral);
          border: none; padding: 0.7rem 1.4rem; cursor: pointer; width: 100%;
          margin-top: 0.5rem; transition: background 0.15s;
        }
        .login-btn:hover { background: #c05530; }
        .login-btn:disabled { opacity: 0.5; cursor: default; }
        .login-error, .login-note {
          font-family: var(--mono); font-size: var(--text-min);
          margin-top: 1rem; text-align: center; line-height: 1.5;
        }
        .login-error { color: var(--coral); }
        .login-note { color: var(--ink); }
        .login-link {
          display: block; width: fit-content; margin: 1.4rem auto 0; background: none; border: none; padding: 0.3rem;
          font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.08em;
          color: var(--muted); text-decoration: underline; cursor: pointer;
        }
        .login-link:hover { color: var(--coral); }
      `}</style>

      <div className="login-card">
        <div className="login-logo">Athenaeum <em>Deipnon</em></div>
        <div className="login-tagline">{tagline}</div>
        {children}
      </div>
    </div>
  )
}
