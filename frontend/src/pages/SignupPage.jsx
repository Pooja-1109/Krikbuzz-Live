import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

export function SignupPage() {
  const { signup } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError(t("auth.passwordShortError"));
      return;
    }

    setSubmitting(true);
    try {
      await signup({ name, email, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || t("auth.signupError"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-2xl bg-surface border border-line p-6 sm:p-8 space-y-6 shadow-[0_14px_34px_rgba(3,9,20,0.45)]">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <h1 className="font-broadcast text-3xl font-extrabold text-white uppercase">
            {t("auth.signupTitle")}
          </h1>
          <p className="text-sm text-ink-secondary">{t("auth.signupSubtitle")}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="signup-name"
              className="block text-xs font-semibold text-ink-secondary"
            >
              {t("auth.name")}
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime"
              placeholder={t("auth.namePlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-email"
              className="block text-xs font-semibold text-ink-secondary"
            >
              {t("auth.email")}
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime"
              placeholder={t("auth.emailPlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-password"
              className="block text-xs font-semibold text-ink-secondary"
            >
              {t("auth.password")}
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-white placeholder:text-ink-muted focus:border-lime"
              placeholder={t("auth.passwordSignupPlaceholder")}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-coral-soft border border-coral/35 px-3.5 py-2.5 text-xs font-medium text-[#ff9f87]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-lime px-4 py-2.5 text-sm font-bold text-canvas transition-colors hover:bg-lime-dim disabled:opacity-60"
          >
            {submitting ? t("auth.signingUp") : t("auth.signupBtn")}
          </button>
        </form>

        <p className="text-center text-xs text-ink-secondary">
          {t("auth.alreadyHave")}{" "}
          <Link to="/login" className="font-semibold text-cyan hover:text-lime">
            {t("auth.loginTitle")}
          </Link>
        </p>
      </div>
    </div>
  );
}
