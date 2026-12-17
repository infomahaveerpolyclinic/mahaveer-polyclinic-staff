import { zipSync, unzipSync, strFromU8, strToU8 } from "fflate";
export const fields = [
  ["code", "Code", 18],
  ["name", "Drug Name", 32],
  ["pack", "Pack", 16],
  ["batch_no", "Batch", 16],
  ["expires_on", "Exp. Date", 17],
  ["qty", "Qty", 10],
  ["free", "Free", 10],
  ["cost", "PGRate", 14],
  ["discount", "Discount %", 15],
  ["sale", "SRate", 14],
  ["gst", "GST %", 12],
  ["mrp", "MRP", 14],
  ["hsn_code", "HSN", 16],
  ["barcode", "Barcode", 22],
  ["manufacturer", "Company", 24],
  ["category", "Category", 20],
  ["rx", "Rx (Yes/No)", 16],
  ["image_url", "Image URL", 45],
];
const xml = (x) =>
  strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + x);
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const relationships = (links) =>
  xml(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      links
        .map(
          ([type, target], i) =>
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="' +
            rel +
            "/" +
            type +
            '" Target="' +
            target +
            '"/>',
        )
        .join("") +
      "</Relationships>",
  );
export function template(options) {
  const columns = options?.columns || fields;
  const sheet =
    '<worksheet xmlns="' +
    ns +
    '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>' +
    columns
      .map(
        ([key, , width], i) =>
          '<col min="' +
          (i + 1) +
          '" max="' +
          (i + 1) +
          '" width="' +
          width +
          '" customWidth="1" style="' +
          (["code", "batch_no", "barcode", "hsn_code", "expires_on"].includes(
            key,
          )
            ? 2
            : 0) +
          '"/>',
      )
      .join("") +
    '</cols><sheetData><row r="1" ht="24" customHeight="1">' +
    columns
      .map(
        ([, name], i) =>
          '<c r="' +
          String.fromCharCode(65 + i) +
          '1" s="1" t="inlineStr"><is><t>' +
          name +
          "</t></is></c>",
      )
      .join("") +
    "</row></sheetData></worksheet>";
  const file = zipSync({
    "[Content_Types].xml": xml(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    ),
    "_rels/.rels": relationships([["officeDocument", "xl/workbook.xml"]]),
    "xl/workbook.xml": xml(
      '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="' +
        (options?.columns ? "Products" : "Stock") +
        '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": relationships([
      ["worksheet", "worksheets/sheet1.xml"],
      ["styles", "styles.xml"],
    ]),
    "xl/styles.xml": xml(
      '<styleSheet xmlns="' +
        ns +
        '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF175E55"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    ),
    "xl/worksheets/sheet1.xml": xml(sheet),
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([file], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.download = options?.filename || "Mahaveer_Stock.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
function expiry(x) {
  if (/^\d{5}(\.0+)?$/.test(x))
    return new Date((+x - 25569) * 86400000).toISOString().slice(0, 10);
  const m = /^(\d{1,2})[/-](\d{4})$/.exec(x);
  if (m && +m[1] >= 1 && +m[1] <= 12)
    return new Date(Date.UTC(+m[2], +m[1], 0)).toISOString().slice(0, 10);
  const d = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(x);
  return d ? [d[3], d[2].padStart(2, "0"), d[1].padStart(2, "0")].join("-") : x;
}
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
const dict = Object.fromEntries(
  fields.map(([key, label]) => [norm(label), key]),
);
Object.assign(dict, {
  sku: "code",
  drug: "name",
  medicine: "name",
  batchno: "batch_no",
  expiry: "expires_on",
  expirydate: "expires_on",
  quantity: "qty",
  purchaserate: "cost",
  prate: "cost",
  sellingrate: "sale",
  hsncode: "hsn_code",
  manufacturer: "manufacturer",
  rx: "rx",
});
export async function readStock(file, products) {
  const lookup = products || dict;
  if (
    !file ||
    !file.name.toLowerCase().endsWith(".xlsx") ||
    file.size > 2097152
  )
    throw Error("Choose an Excel .xlsx file up to 2 MB.");
  let size = 0;
  const data = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if (
        ![
          "xl/sharedStrings.xml",
          "xl/worksheets/sheet1.xml",
          "xl/workbook.xml",
        ].includes(f.name)
      )
        return false;
      size += f.originalSize;
      if (size > 6000000)
        throw Error("Workbook is too large. Split it into smaller files.");
      return true;
    },
  });
  function parse(key) {
    const src = strFromU8(data[key] || new Uint8Array());
    if (!src || /<!DOCTYPE/i.test(src))
      throw Error("Use the downloaded stock workbook.");
    const doc = new DOMParser().parseFromString(src, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid Excel XML.");
    return doc;
  }
  if (
    ["1", "true"].includes(
      parse("xl/workbook.xml")
        .querySelector("workbookPr")
        ?.getAttribute("date1904"),
    )
  )
    throw Error("Please use the standard Excel 1900 date system.");
  const sheet = parse("xl/worksheets/sheet1.xml");
  const strings = data["xl/sharedStrings.xml"]
    ? Array.from(
        parse("xl/sharedStrings.xml").querySelectorAll("si"),
        (x) => x.textContent,
      )
    : [];
  const headers = {},
    rows = [];
  let first = true;
  for (const row of sheet.querySelectorAll("row")) {
    const entry = {};
    for (const cell of row.querySelectorAll("c")) {
      const col = cell.getAttribute("r")?.replace(/\d/g, ""),
        type = cell.getAttribute("t");
      let v = cell.querySelector("v")?.textContent || "";
      v = String(
        type === "s"
          ? (strings[+v] ?? "")
          : type === "inlineStr"
            ? cell.querySelector("is")?.textContent || ""
            : v,
      ).trim();
      if (first) {
        const key = Object.hasOwn(lookup, norm(v)) ? lookup[norm(v)] : null;
        if (key) {
          if (Object.values(headers).includes(key))
            throw Error("Repeated column: " + v);
          headers[col] = key;
        }
        continue;
      }
      const key = headers[col];
      if (!key) continue;
      if (cell.querySelector("f") || type === "e")
        throw Error("Use plain values in " + cell.getAttribute("r") + ".");
      if (v) entry[key] = key === "expires_on" ? expiry(v) : v;
    }
    if (first) {
      if (products) {
        if (
          !Object.values(headers).includes("code") ||
          !Object.values(headers).includes("image")
        )
          throw Error("Use Website products workbook with SKU and Image Name.");
      } else if (
        !["batch_no", "expires_on", "qty", "sale", "cost"].every((key) =>
          Object.values(headers).includes(key),
        ) ||
        !Object.values(headers).some((k) => ["code", "barcode"].includes(k))
      )
        throw Error(
          "Missing headers. Use the template with code or barcode, batch, expiry, Qty, PGRate and SRate.",
        );
      first = false;
    } else if (Object.keys(entry).length) {
      if (products) entry.row = row.getAttribute("r") || rows.length + 2;
      rows.push(entry);
    }
  }
  if (!rows.length || rows.length > 250)
    throw Error("Include 1 to 250 rows on the first sheet.");
  return rows;
}
