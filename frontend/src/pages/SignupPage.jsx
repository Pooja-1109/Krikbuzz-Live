import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export function SignupPage() {
  const { signup } = useAuth();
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
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      await signup({ name, email, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to create account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-xl bg-white border border-rule p-6 sm:p-8 space-y-6">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <h1 className="font-broadcast text-3xl font-extrabold text-green-deep uppercase">
            Create account
          </h1>
          <p className="text-sm text-ink-secondary">
            Join Krikbuzz Live to track your predictions and chat in upcoming stages.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="block text-xs font-semibold text-ink">
              Name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-rule bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-green focus:bg-white"
              placeholder="Your name"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="block text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-rule bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-green focus:bg-white"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="block text-xs font-semibold text-ink">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-rule bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-green focus:bg-white"
              placeholder="At least 8 characters"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-[#b83f12]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-green px-4 py-2.5 text-sm font-bold text-lime transition-colors hover:bg-green-deep disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Sign up"}
          </button>
        </form>

        <p className="text-center text-xs text-ink-secondary">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-green hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
