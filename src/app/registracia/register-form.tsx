"use client";

import { useActionState } from "react";
import { register } from "@/app/prihlasenie/actions";
import { PASSWORD_MIN_LENGTH } from "@/lib/users/model";

const INPUT =
  "-mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const LABEL = "text-sm font-medium text-slate-700";

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  const describedBy = state ? "register-error" : undefined;

  return (
    <form action={action} className="flex flex-col gap-4">
      <label htmlFor="name" className={LABEL}>
        Meno a priezvisko
      </label>
      <input
        id="name"
        name="name"
        defaultValue={state?.name}
        key={`name-${state?.name ?? ""}`}
        autoComplete="name"
        required
        maxLength={100}
        autoFocus
        className={INPUT}
      />

      <label htmlFor="email" className={LABEL}>
        E-mail
      </label>
      <input
        id="email"
        name="email"
        type="email"
        defaultValue={state?.email}
        key={`email-${state?.email ?? ""}`}
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        maxLength={254}
        className={INPUT}
        aria-describedby={describedBy}
      />

      <label htmlFor="password" className={LABEL}>
        Heslo (aspoň {PASSWORD_MIN_LENGTH} znakov)
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={200}
        className={INPUT}
      />

      <label htmlFor="passwordConfirm" className={LABEL}>
        Zopakujte heslo
      </label>
      <input
        id="passwordConfirm"
        name="passwordConfirm"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={200}
        className={INPUT}
      />

      <label htmlFor="code" className={LABEL}>
        Registračný kód
      </label>
      <input
        id="code"
        name="code"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        maxLength={200}
        className={INPUT}
      />

      {state && (
        <p id="register-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-teal-700 px-4 py-3 text-base font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
      >
        {pending ? "Vytváram účet…" : "Vytvoriť účet"}
      </button>
    </form>
  );
}
