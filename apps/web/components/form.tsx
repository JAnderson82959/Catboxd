"use client";

import Link from "next/link";
import { createContext, startTransition, use, useActionState, useEffect, useId, useRef, type ReactNode } from "react";

/** What a form's action answers with. "form" is for problems with no one field. */
export type FormState = {
  errors: Partial<Record<string, string>>;
  done?: string;
  /** Somewhere to go to put the problem right. */
  fix?: { href: string; label: string };
};

export const FormContext = createContext<{ id: string; errors: FormState["errors"] }>({ id: "", errors: {} });

export function Form({ action, button, danger, clear, once, children }: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  button: string;
  danger?: boolean;
  /** Empties the form once it has worked. */
  clear?: boolean;
  /** Shows only the message once it has worked, for things done a single time. */
  once?: boolean;
  children: ReactNode;
}) {
  const [state, send, pending] = useActionState(action, { errors: {} });
  const id = useId();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (clear && !Object.keys(state.errors).length) ref.current?.reset();
  }, [clear, state]);
  if (once && state.done) return <p className="panel soft" role="status">{state.done}</p>;
  return (
    // method="post" keeps passwords out of the address bar if the page's code
    // has not loaded. Submitted by hand so a mistake does not clear the form.
    <form
      ref={ref}
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => send(data));
      }}
      className="section"
    >
      <FormContext value={{ id, errors: state.errors }}>{children}</FormContext>
      {state.errors.form && (
        <p className="error" role="alert">
          {state.errors.form}
          {state.fix && <> <Link href={state.fix.href} className="underline">{state.fix.label}</Link></>}
        </p>
      )}
      {state.done && <p className="soft" role="status">{state.done}</p>}
      <div><button className={`button ${danger ? "danger" : ""}`} disabled={pending}>{button}</button></div>
    </form>
  );
}

export function Field({ name, label, hint, type = "text", ...rest }: {
  name: string;
  label: string;
  hint?: string;
  type?: "text" | "email" | "password" | "multiline";
  autoComplete?: string;
  defaultValue?: string;
  maxLength?: number;
  required?: boolean;
}) {
  const { id: form, errors } = use(FormContext);
  const id = `${form}-${name}`;
  const error = errors[name];
  const props = {
    id, name, className: "input", ...rest,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${id}-note` : undefined,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {type === "multiline" ? <textarea {...props} /> : <input type={type} {...props} />}
      {error ? <p id={`${id}-note`} className="error" role="alert">{error}</p> : hint && <p id={`${id}-note`} className="muted">{hint}</p>}
    </div>
  );
}

/** Pick one. */
export function Choices({ name, label, options }: { name: string; label: string; options: readonly string[] }) {
  const { id: form, errors } = use(FormContext);
  const id = `${form}-${name}-note`;
  return (
    <fieldset className="field" aria-describedby={errors[name] ? id : undefined}>
      <legend>{label}</legend>
      {options.map((o) => <label key={o} className="choice"><input type="radio" name={name} value={o} />{o}</label>)}
      {errors[name] && <p id={id} className="error" role="alert">{errors[name]}</p>}
    </fieldset>
  );
}
