"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        return;
      }

      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="email"
          className="block text-xs font-medium tracking-wide text-[#4E4A41] uppercase"
        >
          Correo electrónico
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="banquero@bolitero.local"
          className="mt-1.5 w-full rounded-sm border border-[#D8D2C5] bg-[#FFFFFF] px-3 py-2 text-sm text-[#1C1B18] focus:border-[#0F5132] focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-xs font-medium tracking-wide text-[#4E4A41] uppercase"
        >
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••••••"
          className="mt-1.5 w-full rounded-sm border border-[#D8D2C5] bg-[#FFFFFF] px-3 py-2 text-sm text-[#1C1B18] focus:border-[#0F5132] focus:outline-none"
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="border-l-2 border-[#9A3412] bg-[#FAEDE7] px-3 py-2 text-xs text-[#9A3412]"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-sm bg-[#0F5132] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {loading ? "Verificando sesión..." : "Ingresar al cuaderno"}
      </button>
    </form>
  );
}
