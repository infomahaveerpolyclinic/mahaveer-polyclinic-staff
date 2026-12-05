import React, { useState } from "react";
import { ImageIcon } from "lucide-react";

export function CatalogThumbnail({ src, name, className = "" }) {
  const [failed, setFailed] = useState("");
  const show = src && failed !== src;
  return (
    <span className={"catalog-thumbnail " + className}>
      {show ? <img src={src} alt={name ? name + " photo" : ""} loading="lazy"
        referrerPolicy="no-referrer" onError={() => setFailed(src)} /> : <ImageIcon size={18} aria-hidden="true" />}
    </span>
  );
}
