"use client";

import { LIMITS } from "@catboxd/shared";
import { startTransition, useActionState } from "react";
import { PhotoInput } from "@/components/photo";
import { addAnimal, updateAnimal } from "@/lib/actions";
import type { Animal } from "@/lib/types";
import styles from "../app/pages.module.css";

/** Adds a pet, or edits the one it is given. */
export function PetForm({ pet }: { pet?: Animal }) {
  const [{ errors }, action, pending] = useActionState(pet ? updateAnimal.bind(null, pet.id) : addAnimal, { errors: {} });
  const field = (name: "name" | "looks" | "about", label: string, placeholder?: string) => {
    const props = {
      id: name, name, placeholder, maxLength: LIMITS[name], className: "input", defaultValue: pet?.[name],
      "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby": errors[name] ? `${name}-error` : undefined,
    };
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        {name === "about" ? <textarea {...props} /> : <input type="text" autoComplete="off" {...props} />}
        {errors[name] && <p id={`${name}-error`} className="error" role="alert">{errors[name]}</p>}
      </div>
    );
  };
  return (
    // Submitted by hand so a mistake does not clear the form.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      style={{ display: "contents" }}
    >
      <div className={styles.form}>
        <div>
          <PhotoInput label="Add a photo" ratio="2 / 3" error={errors.photo} current={pet?.photo} />
          <p className="muted">Their name is set on the photo to make a poster. We remove the location.</p>
        </div>
        <div>
          {field("name", "Name")}
          {field("looks", "What do they look like?", "Grey tabby, white socks")}
          {field("about", "About them")}
          {errors.form && <p className="error" role="alert">{errors.form}</p>}
          <div><button className="button" disabled={pending}>{pending ? "Saving" : pet ? "Save changes" : "Add pet"}</button></div>
        </div>
      </div>
    </form>
  );
}
