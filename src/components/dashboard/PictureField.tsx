import { useId, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import type { Picture } from "../../site/catalog";
import { danger, input, quiet } from "./form-kit";

/** Upload, preview and remove one picture. With `describe`, also asks what it shows. */
export function PictureField({
  label,
  hint,
  value,
  onChange,
  describe,
  longest,
}: {
  label: string;
  hint: string;
  value: Picture | null;
  onChange: (next: Picture | null) => void;
  describe?: boolean;
  longest?: number;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem("");
    const result = await AdminService.uploadImage(file, longest);
    setBusy(false);
    if ("error" in result) return setProblem(result.error);
    onChange({ ...result, alt: describe ? (value?.alt ?? "") : "" });
  };

  return (
    <fieldset className="rounded-lg border border-line p-4">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <p id={`${id}-hint`} className="text-sm text-body">
        {hint}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {value && (
          <img
            src={value.src}
            width={value.width}
            height={value.height}
            alt=""
            className="h-20 w-auto max-w-48 rounded-md border border-line object-cover"
          />
        )}
        <label className={`${quiet} cursor-pointer focus-within:outline-3 focus-within:outline-azure/40`}>
          <ImagePlus className="size-4" aria-hidden="true" />
          {busy ? "Uploading…" : value ? "Replace picture" : "Upload a picture"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            aria-describedby={`${id}-hint`}
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange(null)} className={danger}>
            <Trash2 className="size-4" aria-hidden="true" /> Remove picture
          </button>
        )}
      </div>
      {problem && (
        <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
          {problem}
        </p>
      )}
      {value && describe && (
        <label className="mt-4 block text-sm font-semibold">
          What the picture shows, for people who cannot see it
          <input
            value={value.alt}
            maxLength={300}
            onChange={(e) => onChange({ ...value, alt: e.target.value })}
            className={input}
          />
        </label>
      )}
    </fieldset>
  );
}
