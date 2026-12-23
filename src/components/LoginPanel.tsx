import { useState } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import type { FormEvent } from "react";

type AuthStep = "login" | "mfa" | "app" | "site_select";
type Candidate = { site: string; auth_status: string };

type Props = {
  authStep: AuthStep;
  authError: string;
  authLoading: boolean;
  username: string;
  setUsername: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  otp: string;
  setOtp: (value: string) => void;
  siteCandidates: Candidate[];
  onLogin: (event: FormEvent) => void;
  onMfa: (event: FormEvent) => void;
  onSiteSelect: (site: string) => void;
  onBack: () => void;
};

export function LoginPanel(props: Props) {
  const {
    authStep,
    authError,
    authLoading,
    username,
    setUsername,
    password,
    setPassword,
    otp,
    setOtp,
    siteCandidates,
    onLogin,
    onMfa,
    onSiteSelect,
    onBack,
  } = props;
  const login = authStep === "login";
  const sites = authStep === "site_select";
  const [visible, show] = useState(false);
  return (
    <main className="auth-screen">
      <div className="auth-box">
        <header>
          <strong>MVP</strong> / selector
        </header>
        <h1>
          {login
            ? "Вход в Глобус"
            : sites
              ? "Выбор сайта"
              : "Подтверждение входа"}
        </h1>
        {authError && (
          <p className="warn" role="alert">
            {authError}
          </p>
        )}
        {sites ? (
          <div className="site-list">
            <p>
              {siteCandidates.length
                ? "Выберите аккаунт для загрузки расписания."
                : "Сайты не найдены. Попробуйте войти снова."}
            </p>
            {siteCandidates.map((c) => (
              <button
                key={c.site}
                disabled={authLoading}
                onClick={() => onSiteSelect(c.site)}
              >
                <span>
                  {c.site === "globusmvp" ? "GlobusMVP" : "GlobusGo"}
                  <small>
                    {c.site === "globusmvp" ? "globusmvp.co" : "globusgo.pro"}
                    {c.auth_status === "mfa_required" ? " · 2FA" : ""}
                  </small>
                </span>
                <ArrowRight size={18} />
              </button>
            ))}
          </div>
        ) : (
          <form key={authStep} onSubmit={login ? onLogin : onMfa}>
            {login ? (
              <>
                <label>
                  Логин
                  <input
                    required
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </label>
                <label htmlFor="secret">Пароль</label>
                <div className="secret">
                  <input
                    id="secret"
                    type={visible ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </>
            ) : (
              <label>
                Код двухфакторной авторизации
                <input
                  required
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  className="otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </label>
            )}
            <button className="primary" disabled={authLoading}>
              {authLoading ? "Проверяем…" : login ? "Войти" : "Подтвердить"}
              <ArrowRight size={17} />
            </button>
          </form>
        )}
        {!login && (
          <button className="back" disabled={authLoading} onClick={onBack}>
            ← К логину и паролю
          </button>
        )}
      </div>
    </main>
  );
}
