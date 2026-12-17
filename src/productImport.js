import { unzipSync } from "fflate";
import { readStock, template } from "./stockExcel";
import { api } from "./api";
const columns = [
  ["code", "SKU", 18],
  ["image", "Image Name", 27],
  ["name", "Product Name", 31],
  ["pack", "Pack", 18],
  ["rx", "Rx (Yes/No)", 16],
  ["category", "Category", 19],
  ["health_group", "Health Group", 24],
  ["manufacturer", "Manufacturer", 22],
  ["generic_name", "Generic Name", 22],
  ["description", "Description", 40],
  ["delivery", "Home Delivery (Yes/No)", 24],
  ["publish", "Publish (Yes/No)", 20],
];
const dict = Object.fromEntries(
  columns.map(([key, label]) => [
    label.toLowerCase().replace(/[^a-z0-9]/g, ""),
    key,
  ]),
);
Object.assign(dict, {
  code: "code",
  image: "image",
  imagefilename: "image",
  drugname: "name",
  name: "name",
  rx: "rx",
  homedelivery: "delivery",
  publish: "publish",
  healthcondition: "health_group",
});
export function downloadProducts() {
  template({ columns, filename: "Mahaveer_Website_Products.xlsx" });
}
export const norm = (v) =>
  String(v ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase();
const base = (n) => n.split(/[\\/]/).pop().trim();
const stem = (n) => n.replace(/\.(jpe?g|png|webp)$/i, "");
const types = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const MB = 1024 * 1024;
async function unpack(zip) {
  if (!zip) return new Map();
  if (!/\.zip$/i.test(zip.name) || zip.size > 60 * MB)
    throw Error("Choose an image ZIP up to 60 MB.");
  const seen = new Set();
  let size = 0;
  const images = unzipSync(new Uint8Array(await zip.arrayBuffer()), {
    filter(f) {
      const name = norm(base(f.name));
      if (
        !name ||
        name.startsWith(".") ||
        f.name.includes("__MACOSX") ||
        stem(name) === name
      )
        return false;
      if (f.name.split(/[\\/]/).includes("..") || /^[\\/]/.test(f.name))
        throw Error("Invalid file path in ZIP.");
      if (seen.has(name))
        throw Error(
          "Duplicate photo name in ZIP — " + name + ". Rename one photo.",
        );
      seen.add(name);
      size += f.originalSize;
      if (f.originalSize > 3 * MB) throw Error(name + " is larger than 3 MB.");
      if (size > 90 * MB || seen.size > 500)
        throw Error(
          "Split this ZIP into smaller files (90 MB unpacked, 500 photos).",
        );
      return true;
    },
  });
  const map = new Map();
  for (const [path, bytes] of Object.entries(images)) {
    const name = base(path);
    map.set(
      norm(name),
      new File([bytes], name, { type: types[norm(name).split(".").pop()] }),
    );
  }
  return map;
}
export async function validatePhoto(file) {
  if (
    !file ||
    !Object.values(types).includes(file.type) ||
    file.size > 3 * MB ||
    !file.size
  )
    throw Error("Choose a JPG, PNG or WebP image up to 3 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 30000000)
      throw Error();
  } catch {
    throw Error(
      file.name + " cannot be read. Use an image under 30 megapixels.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
function boolean(v, field) {
  if (!v) return undefined;
  if (["yes", "1", "true", "y"].includes(norm(v))) return true;
  if (["no", "0", "false", "n"].includes(norm(v))) return false;
  throw Error("Use Yes or No for " + field + ".");
}
export async function preview(book, zip, items) {
  const rows = await readStock(book, dict),
    files = await unpack(zip);
  const entries = [],
    used = new Set(),
    bySku = new Map(items.map((i) => [norm(i.sku), i]));
  for (const row of rows) {
    const key = norm(row.code),
      item = bySku.get(key),
      out = { row: row.row, sku: row.code, item };
    entries.push(out);
    try {
      if (!key) throw Error("Missing SKU.");
      if (rows.filter((r) => norm(r.code) === key).length > 1)
        throw Error("Duplicate SKU.");
      if (items.some((i) => norm(i.barcode) === key && i.id !== item?.id))
        throw Error("Enter the SKU instead of a barcode.");
      if (item && (!item.active || item.internal || item.kind !== "medicine"))
        throw Error("Choose an active medicine.");
      const rx = boolean(row.rx, "Rx"),
        delivery = boolean(row.delivery, "delivery"),
        publish = boolean(row.publish, "Publish") ?? true;
      if (!item && (!row.name || !row.pack || rx === undefined))
        throw Error("New SKU needs Product Name, Pack and Rx.");
      if (
        item &&
        ((row.name && norm(row.name) !== norm(item.name)) ||
          (row.pack && norm(row.pack) !== norm(item.pack || item.unit)) ||
          (rx !== undefined && rx !== item.prescription_required))
      )
        throw Error("Name, pack or Rx differs from inventory.");
      const data = { sku: row.code, web_published: publish };
      if (item) data.revision = item.revision;
      else
        Object.assign(data, {
          name: row.name,
          pack: row.pack,
          prescription_required: rx,
        });
      for (const k of [
        "category",
        "health_group",
        "manufacturer",
        "generic_name",
        "description",
      ])
        if (row[k]) data[k] = row[k];
      if (delivery !== undefined) data.home_delivery = delivery;
      out.name = item?.name || row.name;
      if (row.image) {
        const name = norm(base(row.image)),
          matches =
            stem(name) === name
              ? [...files.keys()].filter((n) => stem(n) === name)
              : [name];
        if (matches.length > 1)
          throw Error("Multiple photos match. Include the extension.");
        const file = files.get(matches[0]);
        if (!file) throw Error("Missing image — " + row.image);
        if (!used.has(file)) {
          await validatePhoto(file);
          used.add(file);
        }
        out.file = file;
      } else if (!item?.image_url && publish)
        throw Error("Add an image name and ZIP to publish.");
      out.data = data;
    } catch (e) {
      out.error = e.message;
    }
  }
  return { entries, unused: files.size - used.size };
}
const post = (path, body) =>
  api("/store-products/" + path, { method: "POST", body });
async function upload(file) {
  const data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(Error("Cannot read " + file.name));
    r.readAsDataURL(file);
  });
  return (await post("image", { image_data: data })).image_url;
}
export async function save(entries, progress) {
  const cache = new Map(),
    rows = [];
  for (const entry of entries) {
    const row = { ...entry.data };
    if (entry.file) {
      progress("Uploading " + (rows.length + 1) + " / " + entries.length);
      if (!cache.has(entry.file))
        cache.set(entry.file, await upload(entry.file));
      row.image_url = cache.get(entry.file);
    }
    rows.push(row);
  }
  progress("Saving products…");
  return post("save", { rows });
}
