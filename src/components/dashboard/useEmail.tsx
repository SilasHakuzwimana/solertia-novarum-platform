import { useId, useState, type ChangeEvent } from "react";
import { CircleAlert } from "lucide-react";
import { MESSAGES, isEmail } from "../../site/checks";

const problemWith = (v: string) => (!v.trim() ? MESSAGES.required : isEmail(v.trim()) ? "" : MESSAGES.email);

/** An email field that says what is wrong when you leave it, and stops saying so once it is right. */
export function useEmail(initial = "") {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  const set = (v: string) => {
    setValue(v);
    if (error) setError(problemWith(v));
  };
  return {
    value,
    set,
    /** Call before sending: shows the problem, if any, and returns whether the address is fine. */
    check() {
      const problem = problemWith(value);
      setError(problem);
      if (problem) document.querySelector<HTMLElement>(`[aria-describedby="${id}"]`)?.focus();
      return !problem;
    },
    field: {
      type: "email",
      value,
      onChange: (e: ChangeEvent<HTMLInputElement>) => set(e.target.value),
      onBlur: () => value.trim() && setError(problemWith(value)),
      "aria-invalid": Boolean(error),
      "aria-describedby": id,
    },
    note: (color: string) => (
      <p id={id} role="alert" className={error ? `mt-1.5 flex items-center gap-1.5 text-sm font-semibold ${color}` : "hidden"}>
        {error && <CircleAlert className="size-4 shrink-0" aria-hidden="true" />}
        {error}
      </p>
    ),
  };
}
