"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  MASSAGE_AREAS,
  MASSAGE_AREA_KEYS,
  PRESSURE_DEFAULT,
  PRESSURE_LABELS,
  PRESSURE_MAX,
  PRESSURE_MIN,
  pressureLabel,
  type MassageInput,
} from "@/lib/massages/model";
import type { MassageFormState } from "./massage-actions";

type Props = {
  action: (state: MassageFormState, formData: FormData) => Promise<MassageFormState>;
  massage?: MassageInput;
  cancelHref: string;
  submitLabel: string;
};

const PRESSURE_STEPS = Array.from({ length: PRESSURE_MAX - PRESSURE_MIN + 1 }, (_, index) => PRESSURE_MIN + index);

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} className="mt-1 text-sm text-red-700">
      {error}
    </p>
  );
}

function PressureSlider({ initial, error }: { initial: number; error?: string }) {
  const [pressure, setPressure] = useState(initial);

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor="pressure" className="text-sm font-medium text-slate-700">
          Intenzita tlaku
        </label>
        <span className="text-sm font-semibold text-teal-800" aria-hidden="true">
          {pressure}/{PRESSURE_MAX} · {pressureLabel(pressure)}
        </span>
      </div>
      <input
        id="pressure"
        name="pressure"
        type="range"
        min={PRESSURE_MIN}
        max={PRESSURE_MAX}
        step={1}
        value={pressure}
        onChange={(event) => setPressure(Number(event.target.value))}
        list="pressure-steps"
        aria-valuetext={`${pressure} z ${PRESSURE_MAX}, ${pressureLabel(pressure)}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "pressure-error" : undefined}
        className="h-2 w-full cursor-pointer accent-teal-700"
      />
      <datalist id="pressure-steps">
        {PRESSURE_STEPS.map((step) => (
          <option key={step} value={step} label={String(step)} />
        ))}
      </datalist>
      <div className="relative mt-1 h-4 text-xs text-slate-500 sm:h-8" aria-hidden="true">
        {PRESSURE_STEPS.map((step) => {
          const fraction = (step - PRESSURE_MIN) / (PRESSURE_MAX - PRESSURE_MIN);
          const position =
            step === PRESSURE_MIN
              ? "left-0 text-left"
              : step === PRESSURE_MAX
                ? "right-0 text-right"
                : "-translate-x-1/2 text-center";
          return (
            <span
              key={step}
              style={step === PRESSURE_MIN || step === PRESSURE_MAX ? undefined : { left: `calc(0.5rem + (100% - 1rem) * ${fraction})` }}
              className={`absolute top-0 whitespace-nowrap ${position} ${step === pressure ? "font-semibold text-teal-800" : ""}`}
            >
              {step}
              <span className="hidden sm:block">{PRESSURE_LABELS[step]}</span>
            </span>
          );
        })}
      </div>
      <FieldError id="pressure-error" error={error} />
    </div>
  );
}

export function MassageForm({ action, massage, cancelHref, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const errors = state?.errors;
  const name = state?.values.name ?? massage?.name ?? "";
  const notes = state?.values.notes ?? massage?.notes ?? "";
  const selected = new Set<string>(state?.values.areas ?? massage?.areas ?? []);
  const submittedPressure = Number(state?.values.pressure);
  const pressure = Number.isInteger(submittedPressure) && submittedPressure >= PRESSURE_MIN && submittedPressure <= PRESSURE_MAX
    ? submittedPressure
    : (massage?.pressure ?? PRESSURE_DEFAULT);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      {state?.message && (
        <p role="status" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </p>
      )}
      <div className="card grid gap-5">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Názov *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            defaultValue={name}
            autoComplete="off"
            placeholder="napr. Bežná, Po tréningu, Relaxačná"
            aria-invalid={errors?.name ? true : undefined}
            aria-describedby={errors?.name ? "name-error" : undefined}
            className="field-input"
          />
          <FieldError id="name-error" error={errors?.name} />
        </div>

        <fieldset aria-describedby={errors?.areas ? "areas-error" : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Oblasti masáže *</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MASSAGE_AREA_KEYS.map((key) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 transition hover:bg-slate-50 has-checked:border-teal-600 has-checked:bg-teal-50 has-checked:text-teal-900 has-focus-visible:ring-2 has-focus-visible:ring-teal-600/30"
              >
                <input
                  type="checkbox"
                  name="areas"
                  value={key}
                  defaultChecked={selected.has(key)}
                  className="size-4 accent-teal-700"
                />
                <span className="font-medium">{MASSAGE_AREAS[key]}</span>
              </label>
            ))}
          </div>
          <FieldError id="areas-error" error={errors?.areas} />
        </fieldset>

        <PressureSlider key={`pressure-${pressure}`} initial={pressure} error={errors?.pressure} />

        <div>
          <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-slate-700">
            Poznámka
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={notes}
            placeholder="napr. citlivé lýtka, obľúbený olej, vyhnúť sa ľavému ramenu"
            aria-invalid={errors?.notes ? true : undefined}
            aria-describedby={errors?.notes ? "notes-error" : undefined}
            className="field-input resize-y"
          />
          <FieldError id="notes-error" error={errors?.notes} />
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className="btn-secondary">
          Zrušiť
        </Link>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Ukladám…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
