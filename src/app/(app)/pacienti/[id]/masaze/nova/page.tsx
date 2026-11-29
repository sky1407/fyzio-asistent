import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPatient } from "@/lib/server/patients";
import { createMassageAction } from "../../../massage-actions";
import { MassageForm } from "../../../massage-form";

async function NewMassage({ params }: { params: PageProps<"/pacienti/[id]/masaze/nova">["params"] }) {
  const { id } = await params;
  const patient = await getPatient(id);
  if (!patient) notFound();

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Nová obľúbená masáž</h1>
      <p className="mb-5 text-slate-600">
        {patient.first_name} {patient.last_name}
      </p>
      <MassageForm
        action={createMassageAction.bind(null, patient.id)}
        cancelHref={`/pacienti/${patient.id}`}
        submitLabel="Uložiť masáž"
      />
    </>
  );
}

export default function NewMassagePage({ params }: PageProps<"/pacienti/[id]/masaze/nova">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<p className="text-slate-500">Načítavam…</p>}>
        <NewMassage params={params} />
      </Suspense>
    </div>
  );
}
