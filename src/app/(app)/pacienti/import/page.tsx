import { ImportForm } from "./import-form";

export default function ImportPatientsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-2 text-2xl font-semibold">Import a export pacientov</h1>
      <p className="mb-5 text-sm text-slate-600">
        Pacientov z Excelu alebo iného programu nahráte ako CSV súbor. Prvý riadok musí obsahovať názvy stĺpcov ako vo
        vzorovom súbore. Povinné sú len Meno a Priezvisko.
      </p>
      <div className="mb-6 flex flex-wrap gap-3 text-sm">
        <a href="/api/export/pacienti?vzor=1" className="btn-secondary">
          Stiahnuť vzorový CSV
        </a>
        <a href="/api/export/pacienti" className="btn-secondary">
          Exportovať pacientov (CSV)
        </a>
        <a href="/api/export/data" className="btn-secondary">
          Exportovať všetky moje dáta (JSON)
        </a>
      </div>
      <ImportForm />
    </div>
  );
}
