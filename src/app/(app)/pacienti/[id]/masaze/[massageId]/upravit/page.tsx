import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { getMassage } from "@/lib/server/massages";
import { deleteMassageAction, updateMassageAction } from "../../../../massage-actions";
import { MassageForm } from "../../../../massage-form";

async function EditMassage({ params }: { params: PageProps<"/pacienti/[id]/masaze/[massageId]/upravit">["params"] }) {
  const { id, massageId } = await params;
  const massage = await getMassage(id, massageId);
  if (!massage) notFound();

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Upraviť masáž</h1>
        <ConfirmDeleteButton
          action={deleteMassageAction.bind(null, massage.patient_id, massage.id)}
          confirmMessage={`Naozaj vymazať obľúbenú masáž „${massage.name}“?`}
        />
      </div>
      <MassageForm
        action={updateMassageAction.bind(null, massage.patient_id, massage.id)}
        massage={massage}
        cancelHref={`/pacienti/${massage.patient_id}`}
        submitLabel="Uložiť zmeny"
      />
    </>
  );
}

export default function EditMassagePage({ params }: PageProps<"/pacienti/[id]/masaze/[massageId]/upravit">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<p className="text-slate-500">Načítavam…</p>}>
        <EditMassage params={params} />
      </Suspense>
    </div>
  );
}
