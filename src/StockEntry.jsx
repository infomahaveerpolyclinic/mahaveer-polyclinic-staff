import React, { useMemo, useState } from "react";
import { FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { api, money, today, paise } from "./api";
import { Modal, Button, Field, ErrorBox } from "./components/ui";
import { CatalogForm } from "./components/AdminForms";
import { template, readStock, fields } from "./stockExcel";
const norm = (x) =>
  String(x || "")
    .trim()
    .toLowerCase();
const blank = () => ({ code: "", qty: "1", free: "0", discount: "0" });
function productData(i) {
  return {
    code: i.sku,
    name: i.name,
    pack: i.pack || i.unit,
    barcode: i.barcode,
    hsn_code: i.hsn_code,
    manufacturer: i.manufacturer,
    category: i.category,
    rx: i.prescription_required ? "Yes" : "No",
    gst: i.tax_bps / 100,
    sale: i.selling_price_paise / 100,
    mrp: i.mrp_paise ? i.mrp_paise / 100 : "",
    image_url: "",
  };
}
function review(r, lookup, seen) {
  const item = lookup.get(norm(r.code || r.barcode));
  const errors = [];
  if (!norm(r.code || r.barcode)) errors.push("Enter a code");
  if (!item && !(r.code && r.name && r.pack && /^(yes|no)$/i.test(r.rx || "")))
    errors.push("New product needs code, name, pack and Rx");
  if (r.rx && !/^(yes|no)$/i.test(r.rx)) errors.push("Use Yes or No for Rx");
  if (
    item &&
    r.code &&
    r.barcode &&
    item.barcode &&
    norm(r.barcode) !== norm(item.barcode)
  )
    errors.push("Barcode mismatch");
  if (item && r.name && norm(item.name) !== norm(r.name))
    errors.push("Name mismatch");
  if (!norm(r.batch_no)) errors.push("Missing batch");
  const key = (item?.id || norm(r.code)) + "::" + norm(r.batch_no);
  if (r.batch_no && seen.has(key)) errors.push("Repeated batch");
  seen.add(key);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(r.expires_on || "") ||
    r.expires_on < today() ||
    Number.isNaN(Date.parse(r.expires_on)) ||
    new Date(r.expires_on).toISOString().slice(0, 10) !== r.expires_on
  )
    errors.push("Check expiry");
  if (
    !/^\d+$/.test(r.qty) ||
    +r.qty < 1 ||
    +r.qty > 100000 ||
    !/^\d+$/.test(r.free || "0") ||
    +r.free > 100000
  )
    errors.push("Check quantities");
  for (const k of ["cost", "sale", "discount", "gst", "mrp"]) {
    const val = String(r[k] ?? "").trim();
    if (!val && ["mrp", "discount"].includes(k)) continue;
    if (
      !/^\d+(\.\d{1,2})?$/.test(val) ||
      +val > (["gst", "discount"].includes(k) ? 100 : 1000000)
    )
      errors.push("Check " + k);
  }
  if (item?.kind !== "consumable" && +r.sale === 0)
    errors.push("Enter a positive SRate");
  const base = paise(r.cost) * Number(r.qty);
  const off = Math.round((base * paise(r.discount)) / 10000);
  const tax = Math.round(((base - off) * paise(r.gst)) / 10000);
  const amount = base - off + tax;
  const retail =
    paise(r.sale) + Math.round((paise(r.sale) * paise(r.gst)) / 10000);
  if (+r.mrp && retail > paise(r.mrp)) errors.push("Above MRP");
  const payload = {
    item_id: item?.id,
    sku: item?.sku || r.code,
    name: r.name,
    pack: r.pack,
    hsn_code: r.hsn_code,
    barcode: r.barcode,
    manufacturer: r.manufacturer,
    category: r.category,
    prescription_required: r.rx ? norm(r.rx) === "yes" : undefined,
    image_url: !item && r.image_url ? r.image_url : undefined,
    batch_no: r.batch_no,
    expires_on: r.expires_on,
    quantity: +r.qty,
    free_quantity: Number(r.free || 0),
    cost_price_paise: paise(r.cost),
    selling_price_paise: paise(r.sale),
    discount_bps: paise(r.discount),
    gst_bps: paise(r.gst),
    mrp_paise: r.mrp ? paise(r.mrp) : undefined,
  };
  return { item, errors, amount, off, tax, payload, retail };
}
export function StockEntry({ catalog, onClose, onSaved, upload }) {
  const [rows, setRows] = useState([blank()]),
    [extra, setExtra] = useState({ items: [], suppliers: [] }),
    [editor, edit] = useState(""),
    [dealer, setDealer] = useState(""),
    [billDate, setDate] = useState(today()),
    [due, setDue] = useState(today()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [source, setSource] = useState(""),
    [checked, check] = useState(false);
  const suppliers = [...catalog.suppliers, ...extra.suppliers];
  const items = useMemo(
    () => [...catalog.items.filter((i) => i.active), ...extra.items],
    [catalog.items, extra],
  );
  const lookup = useMemo(
    () =>
      new Map(
        items.flatMap((i) =>
          [i.sku, i.barcode].filter(Boolean).map((key) => [norm(key), i]),
        ),
      ),
    [items],
  );
  const seen = new Set(),
    lines = rows.map((r) => review(r, lookup, seen)),
    sum = (k) =>
      lines.reduce((s, l) => s + (Number.isFinite(l[k]) ? l[k] : 0), 0);
  const problems = lines.filter((l) => l.errors.length).length;
  function changeDealer(value, date = billDate) {
    setDealer(value);
    const d = suppliers.find((s) => String(s.id) === value);
    if (date)
      setDue(
        new Date(Date.parse(date) + (d?.credit_days || 0) * 86400000)
          .toISOString()
          .slice(0, 10),
      );
  }
  function change(n, key, val) {
    setRows((prev) =>
      prev.map((r, i) => {
        if (n !== i) return r;
        if (key === "code") {
          const found = lookup.get(norm(val));
          if (found) return { ...r, ...productData(found), code: val };
          if (lookup.has(norm(r.code))) return { ...blank(), code: val };
        }
        return { ...r, [key]: val };
      }),
    );
    setError("");
  }
  async function load(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const raw = await readStock(file);
      const imported = raw.map((entry) => {
        const found = lookup.get(norm(entry.code || entry.barcode));
        return {
          ...blank(),
          ...(found ? productData(found) : {}),
          ...entry,
          qty: entry.qty ?? "",
          cost: entry.cost ?? "",
          sale: entry.sale ?? "",
        };
      });
      if (
        rows.some((r) => r.code || r.batch_no) &&
        !window.confirm("Replace the current stock rows with this workbook?")
      )
        return;
      setRows(imported);
      setSource(file.name);
      check(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    check(true);
    if (busy) return;
    const f = new FormData(e.currentTarget);
    if (problems || sum("amount") <= 0)
      return setError(
        "Correct the highlighted rows and check the invoice total.",
      );
    setBusy(true);
    setError("");
    try {
      const doc = await upload(f.get("document"), "supplier_bill");
      await api("/purchases", {
        method: "POST",
        body: {
          supplier_id: Number(dealer),
          bill_number: f.get("bill"),
          bill_date: billDate,
          due_date: due,
          document_id: doc.id,
          expected_total_paise: sum("amount"),
          lines: lines.map((l) => l.payload),
        },
      });
      onSaved("Stock received and dealer ledger updated.");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Modal title="Receive stock" wide onClose={() => !busy && onClose()}>
        <form onSubmit={save} className="receive-grid">
          <div className="desk-tools">
            <Button
              type="button"
              variant="secondary small"
              onClick={() => edit("suppliers")}
            >
              <Plus size={15} />
              New dealer
            </Button>
            <Button
              type="button"
              variant="secondary small"
              onClick={() => edit("items")}
            >
              <Plus size={15} />
              New product
            </Button>
            <button
              type="button"
              className="btn secondary small"
              onClick={template}
            >
              Download Excel template
            </button>
            <label className="btn secondary small file-picker">
              <FileSpreadsheet size={16} />
              Import Excel
              <input
                type="file"
                accept=".xlsx"
                disabled={busy}
                onChange={(e) => {
                  load(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="receipt-header">
            <Field label="Dealer">
              <select
                required
                value={dealer}
                onChange={(e) => changeDealer(e.target.value)}
              >
                <option value="">Select dealer</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Bill number" name="bill" required maxLength="200" />
            <Field
              label="Bill date"
              type="date"
              required
              max={today()}
              value={billDate}
              onChange={(e) => {
                setDate(e.target.value);
                changeDealer(dealer, e.target.value);
              }}
            />
            <Field
              label="Due date"
              type="date"
              min={billDate}
              required
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
            <Field
              label="Invoice · PDF, JPG or PNG up to 2 MB"
              type="file"
              name="document"
              accept="application/pdf,image/png,image/jpeg"
              required
            />
          </div>
          <p className="desk-note">
            {source ? source + " · " : ""}Enter rows or import up to 250 lines.
            Photos are optional here. Publish new medicines in Website products.
            Use dates YYYY-MM-DD or MM/YYYY in Excel. PGRate and SRate exclude
            GST. MRP includes GST. Enter percentages as numbers, e.g. 5 for 5%.
          </p>
          <datalist id="stock-picker">
            {items.map((i) => (
              <option key={i.id} value={i.sku}>
                {i.name} · {i.barcode} · {i.pack || i.unit}
              </option>
            ))}
          </datalist>
          <div className="grid-navigation">
            {[
              ["Product", 0],
              ["Quantity & rates", 5],
              ["GST & MRP", 11],
              ["Codes & company", 15],
              ["Rx & image", 18],
            ].map(([text, index]) => (
              <button
                type="button"
                key={index}
                onClick={(e) => {
                  const grid = e.currentTarget.parentElement.nextElementSibling;
                  grid.scrollLeft = index
                    ? grid.querySelectorAll("th")[index].getBoundingClientRect()
                        .left -
                      grid.getBoundingClientRect().left +
                      grid.scrollLeft -
                      125
                    : 0;
                }}
              >
                {text}
              </button>
            ))}
          </div>
          <div className="stock-scroll">
            <table className="stock-grid">
              <thead>
                <tr>
                  <th>#</th>
                  {fields.slice(0, 11).map(([k, h]) => (
                    <th key={k}>{h}</th>
                  ))}
                  <th>Value ₹</th>
                  {fields.slice(11).map(([k, h]) => (
                    <th key={k}>{h}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, n) => {
                  const line = lines[n];
                  return (
                    <React.Fragment key={n}>
                      <tr
                        className={
                          checked && line.errors.length ? "problem" : ""
                        }
                      >
                        <td>{n + 1}</td>
                        {fields.map(([key, h, width], idx) => (
                          <React.Fragment key={key}>
                            {idx === 11 && (
                              <td
                                className="rupees"
                                title={"Retail incl. GST " + money(line.retail)}
                              >
                                {money(line.amount)}
                              </td>
                            )}
                            <td>
                              <input
                                aria-label={h + " " + (n + 1)}
                                style={{
                                  width: Math.max(68, width * 7.6) + "px",
                                }}
                                list={
                                  key === "code" ? "stock-picker" : undefined
                                }
                                type={key === "expires_on" ? "date" : "text"}
                                inputMode={
                                  [
                                    "qty",
                                    "free",
                                    "discount",
                                    "gst",
                                    "sale",
                                    "cost",
                                    "mrp",
                                  ].includes(key)
                                    ? "decimal"
                                    : undefined
                                }
                                value={r[key] ?? ""}
                                placeholder={
                                  key === "code"
                                    ? "SKU / barcode"
                                    : key === "rx"
                                      ? "Yes or No"
                                      : ""
                                }
                                onChange={(e) => change(n, key, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    e.target
                                      .closest("td")
                                      .nextElementSibling?.querySelector(
                                        "input",
                                      )
                                      ?.focus();
                                  }
                                }}
                              />
                            </td>
                          </React.Fragment>
                        ))}
                        <td>
                          <button
                            type="button"
                            aria-label={"Remove row " + (n + 1)}
                            onClick={() =>
                              setRows(
                                rows.length > 1
                                  ? rows.filter((_, i) => i !== n)
                                  : [blank()],
                              )
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                      {(checked || r.code) && line.errors.length > 0 && (
                        <tr>
                          <td colSpan="21">
                            <span className="row-error">
                              Row {n + 1} · {line.errors.join(" · ")}
                            </span>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="desk-tools">
            <Button
              type="button"
              variant="secondary small"
              disabled={rows.length >= 250}
              onClick={() => setRows([...rows, blank()])}
            >
              + Add row
            </Button>
            <span>
              {rows.length} {rows.length === 1 ? "line" : "lines"} ·{" "}
              {rows.reduce((s, r) => s + (+r.qty || 0) + (+r.free || 0), 0)}{" "}
              units including free stock
            </span>
          </div>
          <div className="desk-totals">
            <span>
              Discount <b>{money(sum("off"))}</b>
            </span>
            <span>
              GST <b>{money(sum("tax"))}</b>
            </span>
            <span>
              Invoice total <b>{money(sum("amount"))}</b>
            </span>
          </div>
          <ErrorBox error={error} />
          <div className="form-actions">
            <Button
              variant="secondary"
              type="button"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button busy={busy}>Save bill & receive stock</Button>
          </div>
        </form>
      </Modal>
      {editor && (
        <CatalogForm
          type={editor}
          purchase
          catalog={catalog}
          onClose={() => edit("")}
          onSaved={(_, o) => {
            setExtra((prev) => ({ ...prev, [editor]: [...prev[editor], o] }));
            if (editor === "suppliers") {
              setDealer(String(o.id));
              if (billDate)
                setDue(
                  new Date(Date.parse(billDate) + o.credit_days * 86400000)
                    .toISOString()
                    .slice(0, 10),
                );
            } else {
              setRows((prev) =>
                prev.map((r, i) =>
                  norm(r.code) === norm(o.sku) ||
                  (!r.code && i === prev.length - 1)
                    ? { ...r, ...productData(o) }
                    : r,
                ),
              );
            }
          }}
        />
      )}
    </>
  );
}
