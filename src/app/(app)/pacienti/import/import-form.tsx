"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CSV_MAX_BYTES, parsePatientsCsv, type CsvParseResult } from "@/lib/patients/csv";
import { importPatientsAction, type ImportActionResult } from "./actions";

const PREVIEW_ROWS = 10;

export function ImportForm() {
  const [text, setText] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvParseResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const onFile = async (file: File | undefined) => {
    setFileError(null);
    setResult(null);
    setPreview(null);
    setText(null);
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) {
      setFileError("Súbor je príliš veľký (maximum 900 kB).");
      return;
    }
    try {
      const content = await file.text();
      setText(content);
      setPreview(parsePatientsCsv(content));
    } catch {
      setFileError("Súbor sa nepodarilo prečítať. Uložte ho v Exceli ako CSV (UTF-8).");
    }
  };

  const onImport = () => {
    if (!text) return;
    startTransition(async () => {
      setResult(await importPatientsAction(text));
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <label className="btn-secondary w-fit cursor-pointer">
        Vybrať CSV súbor
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(event) => {
            void onFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>

      {fileError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {fileError}
        </p>
      )}

      {preview && !result?.ok && (
        <section className="card flex flex-col gap-3 p-5">
          <p className="font-medium">
            Pripravených na import: {preview.rows.length}
            {preview.errors.length > 0 && <span className="text-red-700"> · s chybou: {preview.errors.length}</span>}
          </p>
          {preview.ignoredColumns.length > 0 && (
            <p className="text-sm text-slate-500">Ignorované stĺpce: {preview.ignoredColumns.join(", ")}</p>
          )}
          {preview.rows.length > 0 && (
            <ul className="text-sm text-slate-700">
              {preview.rows.slice(0, PREVIEW_ROWS).map(({ line, input }) => (
                <li key={line}>
                  {input.last_name} {input.first_name}
                  {input.birth_year ? ` (${input.birth_year})` : ""}
                </li>
              ))}
              {preview.rows.length > PREVIEW_ROWS && <li>… a ďalší ({preview.rows.length - PREVIEW_ROWS})</li>}
            </ul>
          )}
          {preview.errors.length > 0 && (
            <ul className="max-h-48 overflow-auto rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {preview.errors.map(({ line, message }) => (
                <li key={`${line}-${message}`}>{line > 0 ? `Riadok ${line}: ${message}` : message}</li>
              ))}
            </ul>
          )}
          {preview.rows.length > 0 && (
            <button type="button" onClick={onImport} disabled={pending} className="btn-primary w-fit">
              {pending ? "Importujem…" : `Importovať ${preview.rows.length} pacientov`}
            </button>
          )}
          <p className="text-xs text-slate-500">Pacienti s rovnakým menom, priezviskom a rokom narodenia sa preskočia.</p>
        </section>
      )}

      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={`rounded-lg px-3 py-2 text-sm ${result.ok ? "bg-teal-50 text-teal-900" : "bg-red-50 text-red-700"}`}
        >
          {result.ok
            ? `Importovaní pacienti: ${result.imported}. Preskočené duplicity: ${result.skippedDuplicates}. Riadky s chybou: ${result.invalid}.`
            : result.error}
          {result.ok && (
            <>
              {" "}
              <Link href="/" className="font-medium underline">
                Zobraziť pacientov
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
