import { videosEnabled } from "@/lib/server/videos";
import { createExerciseAction } from "../actions";
import { ExerciseForm } from "../exercise-form";

export default function NewExercisePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className={`${videosEnabled() ? "mb-2" : "mb-5"} text-2xl font-semibold`}>Nový cvik</h1>
      {videosEnabled() && (
        <p className="mb-5 text-sm text-slate-500">Vlastné video nahráte po uložení cviku cez tlačidlo Upraviť.</p>
      )}
      <ExerciseForm action={createExerciseAction} submitLabel="Uložiť cvik" />
    </div>
  );
}
