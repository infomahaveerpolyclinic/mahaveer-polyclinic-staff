import React, { useEffect, useRef, useState } from "react";
import { Button, Field } from "./ui";

const fileTypes = ["image/jpeg", "image/png", "image/webp"];
const maximumBytes = 3 * 1024 * 1024;

export function readCatalogImage(form) {
  const file = form.get("image_file");
  if (!file || !file.size) return undefined;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The image could not be read. Select it again."));
    reader.readAsDataURL(file);
  });
}

export function CatalogImageField({ initialUrl = "", busy, required = false }) {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function clearSelection() {
    input.current.value = "";
    input.current.setCustomValidity("");
    setFile(null);
    setError("");
  }

  function selectImage(event) {
    const selected = event.target.files[0];
    let message = "";
    if (selected && !fileTypes.includes(selected.type)) message = "Choose a JPG, PNG, or WebP image.";
    else if (selected && (!selected.size || selected.size > maximumBytes)) message = "Choose a non-empty image up to 3 MB.";
    event.target.setCustomValidity(message);
    setError(message);
    setFile(message ? null : selected || null);
  }

  const image = preview || initialUrl;
  return (
    <fieldset className="catalog-image">
      <legend>Catalog image{required ? " (required)" : ""}</legend>
      <div className="catalog-image-inputs">
        <Field label={required ? "Choose image" : "Choose image (optional)"}>
          <input
            ref={input}
            type="file"
            name="image_file"
            accept={fileTypes.join(",")}
            aria-describedby="catalog-image-hint"
            disabled={busy}
            onChange={selectImage}
          />
        </Field>
        {(file || error) && (
          <Button type="button" variant="secondary small" onClick={clearSelection} disabled={busy}>
            Clear file
          </Button>
        )}
      </div>
      <small id="catalog-image-hint">JPG, PNG, or WebP up to 3 MB. Uploads when you save.</small>
      {error && <p className="error" role="alert">{error}</p>}
      <Field
        label="Or enter an HTTPS image URL"
        type="url"
        name="image_url"
        disabled={busy || Boolean(file)}
        defaultValue={initialUrl}
      />
      {image && <img className="catalog-image-preview" src={image} alt="Catalog image preview" referrerPolicy="no-referrer" />}
    </fieldset>
  );
}
