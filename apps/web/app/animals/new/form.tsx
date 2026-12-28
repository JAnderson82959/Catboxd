"use client";

import { LIMITS } from "@catboxd/shared";
import { startTransition, useActionState, useState } from "react";
import { PhotoInput } from "@/components/photo";
import { addAnimal } from "@/lib/actions";
import styles from "../../pages.module.css";

const HOMES = [
  ["pet", "My pet", "They live with you. Your name goes on their page."],
  ["local", "A local", "You keep meeting them, but nobody knows whose they are."],
] as const;

export function AddAnimalForm() {
  const [{ errors }, action, pending] = useActionState(addAnimal, { errors: {} });
  const [home, setHome] = useState<"pet" | "local">("pet");
  const local = home === "local";
  const field = (name: "name" | "looks" | "area" | "about", label: string, placeholder?: string) => {
    const props = {
      id: name, name, placeholder, maxLength: LIMITS[name], className: "input",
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
      <fieldset>
        <legend className="visually-hidden">Who do they live with?</legend>
        <div className={styles.homes}>
          {HOMES.map(([value, name, description]) => (
            <label key={value}>
              <input type="radio" name="home" value={value} checked={home === value} onChange={() => setHome(value)} className="visually-hidden" />
              <strong>{name}</strong><span className="soft">{description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.form}>
        <div>
          <PhotoInput label="Add a photo" ratio="2 / 3" error={errors.photo} />
          <p className="muted">Their name is set on the photo to make a poster. We remove the location.</p>
        </div>
        <div>
          {field("name", local ? "What do people call them?" : "Name")}
          <fieldset className="field">
            <legend>Cat or dog?</legend>
            <div style={{ display: "flex" }}>
              <div className="segments">
                <label><input type="radio" name="species" value="cat" defaultChecked className="visually-hidden" />Cat</label>
                <label><input type="radio" name="species" value="dog" className="visually-hidden" />Dog</label>
              </div>
            </div>
          </fieldset>
          {field("looks", "What do they look like?", "Grey tabby, white socks")}
          {local && field("area", "Roughly where?", "A neighbourhood, not an address")}
          {field("about", "About them")}
          <p className="soft" style={{ maxWidth: "60ch" }}>
            {local
              ? "If they turn out to have a home, their owner can claim this page. Ratings and reviews stay."
              : "Someone else’s pet? Ask them to add it, so owners stay in charge of their own animals."}
          </p>
          <div><button className="button" disabled={pending}>{pending ? "Adding" : local ? "Add this local" : "Add my pet"}</button></div>
        </div>
      </div>
    </form>
  );
}
