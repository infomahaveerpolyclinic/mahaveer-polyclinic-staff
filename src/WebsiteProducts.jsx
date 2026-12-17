import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  Download,
  ImageIcon,
  Plus,
  Search,
  ArrowUpRight,
  Pencil,
} from "lucide-react";
import {
  Button,
  PageHead,
  Modal,
  Field,
  Empty,
  ErrorBox,
  useLoad,
  Loading,
} from "./components/ui";
import { money } from "./api";
import {
  preview,
  save,
  norm,
  downloadProducts,
  validatePhoto,
} from "./productImport";
import "./products.css";

function Photo({ file, url }) {
  const [src, set] = useState("");
  useEffect(() => {
    if (!file) {
      set("");
      return;
    }
    const object = URL.createObjectURL(file);
    set(object);
    return () => URL.revokeObjectURL(object);
  }, [file]);
  const [failed, fail] = useState("");
  const path = src || url;
  return (
    <span className="wp-photo">
      {path && path !== failed ? (
        <img loading="lazy" src={path} alt="" onError={() => fail(path)} />
      ) : (
        <ImageIcon size={19} />
      )}
    </span>
  );
}
const state = (i) =>
  !i.web_published
    ? "Hidden"
    : !Number(i.next_price)
      ? "Awaiting stock"
      : i.available_stock > 0
        ? "Live"
        : "Sold out";
const price = (i) =>
  Number(i.next_price)
    ? money(
        Number(i.next_price) + Math.round((i.next_price * i.next_tax) / 10000),
      )
    : "—";
const hints = [
  "Diabetes care",
  "Heart care",
  "Digestive health",
  "Pain relief",
  "Liver care",
  "Oral care",
  "Respiratory care",
  "Personal care",
  "Elder care",
  "Cold & immunity",
];
function Single({ items, initial, busy, submit, close }) {
  const [code, setCode] = useState(initial?.sku || ""),
    [file, setFile] = useState(),
    [error, setError] = useState("");
  const item = items.find((i) => norm(i.sku) === norm(code)),
    blocked =
      item && (!item.active || item.internal || item.kind !== "medicine");
  async function handle(e) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const data = {
      sku: code.trim(),
      web_published: f.has("publish"),
      home_delivery: f.has("delivery"),
    };
    if (!data.sku) return setError("Enter a unique product code.");
    if (item) data.revision = item.revision;
    else
      Object.assign(data, {
        name: f.get("name").trim(),
        pack: f.get("pack").trim(),
        prescription_required: f.get("rx") === "Yes",
      });
    for (const k of [
      "category",
      "manufacturer",
      "health_group",
      "description",
      "generic_name",
    ])
      data[k] = f.get(k).trim();
    if (file) {
      try {
        await validatePhoto(file);
      } catch (e) {
        return setError(e.message);
      }
    }
    if (!file && data.web_published && !item?.image_url)
      return setError("Choose a photo before publishing.");
    await submit([{ data, file }]);
  }
  return (
    <form className="wp-editor" onSubmit={handle}>
      <fieldset disabled={!!busy}>
        <div className="wp-pair">
          <Field
            label="SKU / stock code"
            required
            list="wp-skus"
            value={code}
            maxLength={200}
            readOnly={!!initial}
            placeholder="Find stock or enter a new code"
            onChange={(e) => {
              setCode(e.target.value);
              setFile(null);
              setError("");
            }}
          />
          <datalist id="wp-skus">
            {items
              .filter((i) => i.active && !i.internal && i.kind === "medicine")
              .map((i) => (
                <option key={i.id} value={i.sku}>
                  {i.name}
                </option>
              ))}
          </datalist>
          <div className="wp-hint">
            {blocked
              ? "This code is unavailable."
              : item
                ? item.available_stock +
                  " available · " +
                  item.reserved_stock +
                  " held · " +
                  price(item)
                : "New SKUs start with zero stock. Receive a batch in Inventory to set the selling price."}
          </div>
        </div>
        <div className="wp-pair" key={item?.id || "new"}>
          <Field
            label="Product name"
            required
            name="name"
            readOnly={!!item}
            defaultValue={item?.name}
            maxLength={200}
          />
          <Field
            label="Pack"
            required
            name="pack"
            readOnly={!!item}
            defaultValue={item?.pack || item?.unit}
            placeholder="Strip of 10"
            maxLength={160}
          />
          <Field label="Prescription required">
            <select
              required
              name="rx"
              disabled={!!item}
              defaultValue={
                item ? (item.prescription_required ? "Yes" : "No") : ""
              }
            >
              <option disabled value="">
                Choose
              </option>
              <option>Yes</option>
              <option>No</option>
            </select>
          </Field>
          <Field
            label="Manufacturer"
            name="manufacturer"
            defaultValue={item?.manufacturer}
            maxLength={160}
          />
          <Field
            label="Category"
            name="category"
            defaultValue={item?.category}
            list="wp-cats"
            maxLength={160}
          />
          <Field
            label="Health group"
            name="health_group"
            list="wp-groups"
            placeholder="Choose or type a group"
            defaultValue={item?.health_group}
            maxLength={160}
          />
          <datalist id="wp-groups">
            {[...new Set([...items.map((i) => i.health_group), ...hints])]
              .filter(Boolean)
              .map((i) => (
                <option key={i}>{i}</option>
              ))}
          </datalist>
          <datalist id="wp-cats">
            {[...new Set(items.map((i) => i.category))]
              .filter(Boolean)
              .map((i) => (
                <option key={i}>{i}</option>
              ))}
          </datalist>
          <Field
            label="Generic name"
            name="generic_name"
            defaultValue={item?.generic_name}
            maxLength={200}
          />
          <Field label="Description">
            <textarea
              name="description"
              rows={2}
              defaultValue={item?.description}
              maxLength={2000}
            />
          </Field>
          <div className="wp-flex">
            <Photo file={file} url={item?.image_url} />
            <Field
              label="Product photo · up to 3 MB"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files[0])}
            />
          </div>
          <div className="wp-checks">
            <label>
              <input
                type="checkbox"
                name="delivery"
                defaultChecked={item?.home_delivery}
              />{" "}
              Home delivery
            </label>
            <label>
              <input
                type="checkbox"
                name="publish"
                defaultChecked={item?.web_published ?? true}
              />{" "}
              Publish on website
            </label>
          </div>
        </div>
      </fieldset>
      <ErrorBox error={error} />
      <div className="form-actions">
        <Button
          variant="secondary"
          type="button"
          onClick={close}
          disabled={!!busy}
        >
          Cancel
        </Button>
        <Button type="submit" busy={!!busy} disabled={blocked}>
          {busy || "Save product"}
        </Button>
      </div>
    </form>
  );
}
function Bulk({ items, busy, submit, close }) {
  const [book, setBook] = useState(),
    [zip, setZip] = useState(),
    [checking, check] = useState(false),
    [result, setResult] = useState(),
    [error, setError] = useState("");
  const entries = result?.entries || [],
    errors = entries.filter((i) => i.error).length;
  async function review() {
    setError("");
    check(true);
    try {
      setResult(await preview(book, zip, items));
    } catch (e) {
      setError(e.message);
    } finally {
      check(false);
    }
  }
  return (
    <section className="wp-editor">
      <div className="wp-guide">
        <div>
          <strong>Match photos by filename</strong>
          <p>
            Enter the inventory SKU and Image Name, for example{" "}
            <b>box-01.jpg</b>. A unique name without its extension also works.
          </p>
        </div>
        <Button variant="secondary" onClick={downloadProducts}>
          <Download size={15} /> Download template
        </Button>
      </div>
      <p>
        For a new SKU, fill Product Name, Pack and Rx. Blank Publish means Yes.
        Other blank fields keep the saved values. This upload leaves quantities
        and batch prices unchanged.
      </p>
      <div className="wp-pair">
        <Field
          label="1. Excel workbook · up to 250 rows"
          type="file"
          accept=".xlsx"
          disabled={!!busy || checking}
          onChange={(e) => {
            setBook(e.target.files[0]);
            setResult(null);
            setError("");
          }}
        />
        <Field
          label="2. Image ZIP · JPG, PNG or WebP"
          type="file"
          accept=".zip"
          disabled={!!busy || checking}
          onChange={(e) => {
            setZip(e.target.files[0]);
            setResult(null);
            setError("");
          }}
        />
      </div>
      <ErrorBox error={error} />
      {result && (
        <>
          <p aria-live="polite">
            <strong>{entries.length} rows</strong> ·{" "}
            {entries.filter((i) => i.file).length} matched · {errors} errors ·{" "}
            {result.unused} unused photos
          </p>
          <div className="wp-preview">
            {entries.map((i, n) => (
              <div className="wp-review" key={n}>
                <small>Row {i.row}</small>
                <Photo file={i.file} url={i.item?.image_url} />
                <span>
                  <strong>{i.name || i.sku || "Missing SKU"}</strong>
                  <small>
                    {i.sku} {i.file ? " · " + i.file.name : ""}
                  </small>
                </span>
                {i.error ? (
                  <span className="wp-issue">{i.error}</span>
                ) : (
                  <span>
                    {i.data.web_published
                      ? i.item?.next_price
                        ? "Publish"
                        : "Awaiting stock"
                      : "Hide"}
                    <small>{i.item ? "Update" : "New product"}</small>
                  </span>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <div className="form-actions">
        <Button variant="secondary" disabled={!!busy} onClick={close}>
          Cancel
        </Button>
        {!result ? (
          <Button busy={checking} disabled={!book} onClick={review}>
            Preview products
          </Button>
        ) : (
          <Button
            disabled={!!errors}
            busy={!!busy}
            onClick={() => submit(entries)}
          >
            {busy || "Save " + entries.length + " products"}
          </Button>
        )}
      </div>
    </section>
  );
}
function ProductDialog({ dialog, close, done }) {
  const [busy, progress] = useState(""),
    [error, setError] = useState("");
  async function submit(entries) {
    if (busy) return;
    progress("Saving…");
    setError("");
    try {
      const result = await save(entries, progress);
      done(result.saved);
    } catch (e) {
      setError(e.message);
      progress("");
    }
  }
  function dismiss(e) {
    if (!busy) close();
    else e?.preventDefault();
  }
  const Form = dialog.bulk ? Bulk : Single;
  return (
    <Modal
      wide
      title={
        dialog.bulk
          ? "Excel & image ZIP"
          : dialog.initial
            ? "Edit website product"
            : "Single product"
      }
      onClose={dismiss}
      subtitle="Website products"
    >
      <Form
        items={dialog.items}
        initial={dialog.initial}
        busy={busy}
        submit={submit}
        close={dismiss}
      />
      <ErrorBox error={error} />
    </Modal>
  );
}
export function WebsiteProducts({
  version,
  refresh,
  notify,
  navigate,
  canWrite,
}) {
  const { data, loading, error } = useLoad("/store-products", version);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [dialog, open] = useState();
  const items = (data || []).filter(
    (i) => i.active && i.kind === "medicine" && !i.internal,
  );
  const rows = items.filter(
    (i) =>
      (!filter || filter === state(i)) &&
      norm(
        [
          i.name,
          i.sku,
          i.barcode,
          i.generic_name,
          i.category,
          i.manufacturer,
          i.health_group,
        ].join(" "),
      ).includes(norm(query)),
  );
  const edit = (initial, bulk = false) => open({ items: data, initial, bulk });
  return (
    <div className="wp-page">
      <PageHead
        title="Website products"
        description="Manage patient-facing photos, categories and visibility. Receive or adjust stock in Inventory."
        action={
          canWrite && (
            <div className="wp-actions">
              <Button
                disabled={!data}
                variant="secondary"
                onClick={() => edit(null, true)}
              >
                <FileSpreadsheet size={16} />
                Excel & image ZIP
              </Button>
              <Button disabled={!data} onClick={() => edit()}>
                <Plus size={16} />
                Single product
              </Button>
            </div>
          )
        }
      />
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        <div className="wp-panel">
          <div className="wp-toolbar">
            <label>
              <Search size={17} />
              <input
                type="search"
                aria-label="Search products"
                placeholder="Name, SKU, barcode or brand"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Visibility"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {["Live", "Hidden", "Sold out", "Awaiting stock"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <span>
              {rows.length} of {items.length}
            </span>
            <button className="wp-link" onClick={() => navigate("inventory")}>
              Inventory <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="wp-line wp-head">
            <span>Product / SKU</span>
            <span>Health group</span>
            <span>Available / held</span>
            <span>Price incl. GST</span>
            <span>Website</span>
            <span></span>
          </div>
          {rows.map((i) => (
            <div className="wp-line" key={i.id}>
              <div className="wp-flex">
                <Photo url={i.image_url} />
                <div>
                  <strong>{i.name}</strong>
                  <small>
                    {i.sku} · {i.pack || i.unit}
                  </small>
                </div>
              </div>
              <span>{i.health_group || i.category || "—"}</span>
              <span>
                <b>{i.available_stock}</b> available
                <small>{i.reserved_stock} held</small>
              </span>
              <span>{price(i)}</span>
              <span className={state(i) === "Live" ? "wp-live" : ""}>
                {state(i)}
                {!i.image_url && <small>No photo</small>}
              </span>
              <span>
                {canWrite && (
                  <button
                    className="wp-link"
                    aria-label={"Edit " + i.name}
                    onClick={() => edit(i)}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </span>
            </div>
          ))}
          {!rows.length && (
            <Empty
              title={items.length ? "No matching products" : "No medicines yet"}
              text={
                items.length
                  ? "Try another name or status."
                  : "Receive a batch in Inventory, or create a website product and add stock later."
              }
            />
          )}
        </div>
      )}
      {dialog && (
        <ProductDialog
          dialog={dialog}
          close={() => open(null)}
          done={(n) => {
            open(null);
            refresh();
            notify(n === 1 ? "Product saved" : n + " products saved");
          }}
        />
      )}
    </div>
  );
}
