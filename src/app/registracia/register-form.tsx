"use client";

import { useActionState, useState } from "react";
import { register } from "@/app/prihlasenie/actions";
import { PASSWORD_MIN_LENGTH } from "@/lib/users/model";

const FIELD =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/30";
const INPUT = `-mt-2 ${FIELD}`;
const LABEL = "text-sm font-medium text-slate-700";

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  const [visible, setVisible] = useState(false);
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
      <div className="relative -mt-2">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={200}
          className={`${FIELD} pr-24`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-pressed={visible}
          aria-controls="password passwordConfirm"
          className="absolute inset-y-1.5 right-1.5 rounded-lg px-3 text-sm font-medium text-teal-800 hover:bg-teal-50"
        >
          {visible ? "Skryť" : "Zobraziť"}
        </button>
      </div>

      <label htmlFor="passwordConfirm" className={LABEL}>
        Zopakujte heslo
      </label>
      <input
        id="passwordConfirm"
        name="passwordConfirm"
        type={visible ? "text" : "password"}
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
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
