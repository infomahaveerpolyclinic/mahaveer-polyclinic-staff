import React, { useState, useEffect, useRef } from "react";
import {
  Pencil,
  Trash2,
  FlaskConical,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { api, money, paise, dateOnly, time, label } from "./api";
import {
  Button,
  Field,
  Modal,
  Empty,
  ErrorBox,
  Loading,
  useLoad,
} from "./components/ui";
import { readCatalogImage } from "./components/CatalogImageField";
import { canUsePage } from "./PageAccess";
import "./labInventory.css";

const base = "/lab-inventory";
const isPack = (t) => Boolean(t.component_ids?.length);
const locationName = (t) =>
  t.home_collection ? "Home & clinic" : "Clinic only";
const state = (t) =>
  !t.active
    ? "Paused"
    : t.private_listing
      ? "Internal"
      : !t.parts_ready
        ? "Check links"
        : "Available";
const identity = (t) =>
  [t.name, t.code, t.category, t.sample_type, t.audience]
    .join(" ")
    .toLowerCase();
const pageSize = 15;
export function hasLabInventory(user) {
  return (
    ["owner", "lab_manager", "lab"].includes(user.role) &&
    canUsePage(user, "lab", "read")
  );
}
function download(rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^\s*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const entries = [
    [
      "Code",
      "Test or checkup",
      "Type",
      "Category",
      "Sample",
      "Collection",
      "Hours",
      "Price INR",
      "List INR",
      "Website",
      "Included tests",
    ],
    ...rows.map((t) => [
      t.code,
      t.name,
      isPack(t) ? "Checkup" : "Test",
      t.category,
      t.sample_type,
      locationName(t),
      t.turnaround_hours,
      (t.price_paise / 100).toFixed(2),
      t.list_price_paise ? (t.list_price_paise / 100).toFixed(2) : "",
      state(t),
      t.component_ids.length,
    ]),
  ];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      ["\uFEFF" + entries.map((r) => r.map(cell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8;" },
    ),
  );
  link.download = "Mahaveer_Lab_Inventory.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function Picture({ url }) {
  const [broken, failed] = useState(false);
  return (
    <span className="li-picture">
      {url && !broken ? (
        <img
          loading="lazy"
          referrerPolicy="no-referrer"
          src={url}
          onError={() => failed(true)}
          alt=""
        />
      ) : (
        <FlaskConical size={21} />
      )}
    </span>
  );
}
function photoRules(file) {
  if (!file?.size) return;
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 3145728
  )
    throw Error("Choose a JPG, PNG or WebP up to 3 MB.");
}
function PhotoField({ row }) {
  const [file, choose] = useState(null),
    [url, change] = useState(
      row?.image_url?.startsWith("https://") ? row.image_url : "",
    ),
    [preview, show] = useState("");
  const original = row?.image_url || "";
  const upload = useRef(null);
  const [badFile, markInvalid] = useState(false);
  useEffect(() => {
    if (!file) {
      show("");
      return;
    }
    const src = URL.createObjectURL(file);
    show(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  const src = preview || (/^https:\/\//.test(url) ? url : original);
  return (
    <div className="li-photo li-full">
      <Picture key={src} url={src} />
      <div>
        <label className="li-file">
          Test image{!row ? " *" : ""}
          <input
            name="image_file"
            ref={upload}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.currentTarget.files[0];
              markInvalid(false);
              e.currentTarget.setCustomValidity("");
              try {
                photoRules(f);
                choose(f);
              } catch (ex) {
                choose(null);
                markInvalid(true);
                e.currentTarget.setCustomValidity(ex.message);
                e.currentTarget.reportValidity();
              }
            }}
          />
        </label>
        <small>
          {(file || badFile) && (
            <button
              type="button"
              className="li-clear-file"
              onClick={() => {
                upload.current.value = "";
                upload.current.setCustomValidity("");
                choose(null);
                markInvalid(false);
              }}
            >
              Clear selected file
            </button>
          )}
          JPG, PNG or WebP up to 3 MB
          {row?.image_url ? " · Current image kept unless replaced" : ""}
        </small>
      </div>
      <Field
        name="image_url"
        type="url"
        label="Or use an image link"
        value={url}
        placeholder="https://"
        onChange={(e) => change(e.target.value)}
        disabled={!!file}
      />
    </div>
  );
}
function TestEditor({ row, items, close, done }) {
  const [busy, wait] = useState(false),
    [error, report] = useState(""),
    [pack, setPack] = useState(isPack(row || {})),
    [parts, select] = useState(row?.component_ids || []),
    [filter, search] = useState("");
  const locked = row?.used_in_orders;
  const choices = items.filter(
    (t) => t.id !== row?.id && !isPack(t) && (t.active || parts.includes(t.id)),
  );
  const matching = choices.filter((t) =>
    identity(t).includes(filter.trim().toLowerCase()),
  );
  const selected = choices.filter((t) => parts.includes(t.id));
  const [active, toggle] = useState(row?.active ?? true);
  const [home, setHome] = useState(row?.home_collection ?? false);
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    report("");
    const val = (name) => String(form.get(name) || "").trim();
    const payload = Object.fromEntries(
      [
        "code",
        "name",
        "category",
        "sample_type",
        "preparation",
        "reference_note",
        "audience",
      ].map((k) => [k, val(k)]),
    );
    payload.component_ids = pack ? parts : [];
    payload.home_collection = home;
    payload.active = active;
    payload.price_paise = paise(val("price_paise"));
    payload.list_price_paise = paise(val("list_price_paise"));
    payload.turnaround_hours = Number(val("turnaround_hours"));
    if (row) payload.revision = row.revision;
    try {
      if (pack && (parts.length < 2 || parts.length > 40))
        throw Error("Choose 2 to 40 tests for a checkup.");
      if (pack && active && selected.some((t) => !t.active))
        throw Error("A selected test is paused. Remove it or resume it first.");
      if (pack && active && home && selected.some((t) => !t.home_collection))
        throw Error(
          "For home collection, each selected test must support home visits.",
        );
      if (
        payload.list_price_paise &&
        payload.list_price_paise < payload.price_paise
      )
        throw Error("The list price must be at least the booking price.");
      const file = form.get("image_file");
      photoRules(file);
      wait(true);
      if (file?.size) payload.image_data = await readCatalogImage(form);
      else if (val("image_url")) payload.image_url = val("image_url");
      else if (!row) throw Error("Add a test image or HTTPS link.");
      const result = await api(base + (row ? "/" + row.id : ""), {
        method: row ? "PUT" : "POST",
        body: payload,
      });
      done(result.name + (row ? " updated." : " added."), !row);
    } catch (ex) {
      report(ex.message);
      wait(false);
    }
  }
  return (
    <Modal
      title={row ? "Edit listing" : "Add test or checkup"}
      subtitle="LAB INVENTORY"
      onClose={(e) => (busy ? e?.preventDefault() : close())}
      wide
    >
      <form className="li-editor" onSubmit={save}>
        <fieldset disabled={busy} className="li-fields">
          <div className="li-full li-type">
            <div className="li-segment">
              {[false, true].map((flag) => (
                <button
                  type="button"
                  key={String(flag)}
                  disabled={locked || Boolean(row?.part_of.length && flag)}
                  aria-pressed={pack === flag}
                  onClick={() => setPack(flag)}
                >
                  {flag ? "Checkup" : "Single test"}
                </button>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                name="active"
                checked={active}
                onChange={(e) => toggle(e.target.checked)}
              />{" "}
              Available for booking
            </label>
          </div>
          {locked && (
            <small className="li-full">
              Existing orders use the code, name, sample, components and
              reference note. These fields stay fixed to preserve the reports.
            </small>
          )}
          <Field
            label={pack ? "Checkup name" : "Test name"}
            name="name"
            required
            defaultValue={row?.name}
            maxLength={200}
            readOnly={locked}
          />
          <Field
            label="Code"
            name="code"
            required
            defaultValue={row?.code}
            maxLength={200}
            readOnly={locked}
          />
          <Field
            label="Category"
            name="category"
            required
            list="lab-category-options"
            defaultValue={row?.category}
            maxLength={200}
          />
          <datalist id="lab-category-options">
            {[...new Set(items.map((t) => t.category))].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Field
            label="Sample type"
            name="sample_type"
            required
            defaultValue={row?.sample_type}
            readOnly={locked}
            maxLength={200}
          />
          <Field
            label="Turnaround (hours)"
            name="turnaround_hours"
            type="number"
            required
            min="1"
            max="1000"
            defaultValue={row?.turnaround_hours ?? 24}
          />
          <Field
            label="Group (optional)"
            name="audience"
            defaultValue={row?.audience}
            maxLength={100}
          />
          <Field
            label="Booking price (₹)"
            type="number"
            name="price_paise"
            required
            min="0"
            max="1000000"
            step="0.01"
            defaultValue={row ? row.price_paise / 100 : ""}
          />
          <Field
            label="List price (₹, optional)"
            type="number"
            name="list_price_paise"
            min="0"
            max="1000000"
            step="0.01"
            defaultValue={
              row?.list_price_paise ? row.list_price_paise / 100 : ""
            }
          />
          <label className="li-full li-check">
            <input
              type="checkbox"
              name="home_collection"
              checked={home}
              onChange={(e) => setHome(e.target.checked)}
            />{" "}
            Offer home sample collection
          </label>
          {pack && (
            <section className="li-full li-parts">
              <strong>Included tests · {parts.length} selected</strong>
              <small>
                Separate booking total{" "}
                {money(selected.reduce((v, t) => v + Number(t.price_paise), 0))}
              </small>
              <input
                type="search"
                aria-label="Find individual tests"
                placeholder="Search by name or code"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
              <div>
                {matching.map((t) => (
                  <label key={t.id}>
                    <input
                      type="checkbox"
                      name="part"
                      value={t.id}
                      disabled={locked}
                      checked={parts.includes(t.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...parts, t.id]
                            : parts.filter((id) => id !== t.id),
                        )
                      }
                    />
                    {t.name} · {t.code}
                    <small>{!t.active ? "Paused" : locationName(t)}</small>
                  </label>
                ))}
                {choices.length > 0 && !matching.length && (
                  <small>
                    No matching tests. Try a different name or code.
                  </small>
                )}
                {!choices.length && (
                  <small>Add individual tests before creating a checkup.</small>
                )}
              </div>
            </section>
          )}
          <Field label="Patient preparation">
            <textarea
              name="preparation"
              maxLength={8000}
              rows={2}
              defaultValue={row?.preparation}
            />
          </Field>
          <Field label="Lab reference note">
            <textarea
              name="reference_note"
              maxLength={8000}
              rows={2}
              defaultValue={row?.reference_note}
              readOnly={locked}
            />
          </Field>
          <PhotoField row={row} />
        </fieldset>
        <div className="li-save">
          <ErrorBox error={error} />
          <div className="li-end">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </Button>
            <Button type="submit" busy={busy}>
              {row ? "Save changes" : pack ? "Add checkup" : "Add test"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
function Detail({ row, items, close, edit }) {
  const { data, loading, error } = useLoad(base + "/" + row.id + "/history");
  return (
    <Modal title={row.name} subtitle={row.code} onClose={close}>
      <div className="li-detail">
        <div className="li-detail-head">
          <Picture url={row.image_url} />
          <div>
            <strong>
              {money(row.price_paise)} · {state(row)}
            </strong>
            <p>
              {row.category} · {row.sample_type}
            </p>
            <p>
              {locationName(row)} · {row.turnaround_hours}h
            </p>
          </div>
        </div>
        {isPack(row) && (
          <p>
            <b>Included tests</b>
            <br />
            {row.component_ids
              .map(
                (id) => items.find((t) => t.id === id)?.name || "Missing test",
              )
              .join(", ")}
          </p>
        )}
        {!!row.part_of.length && (
          <p>
            <b>In checkups</b>
            <br />
            {row.part_of.join(", ")}
          </p>
        )}
        {row.preparation && (
          <p>
            <b>Patient preparation</b>
            <br />
            {row.preparation}
          </p>
        )}
        {row.reference_note && (
          <p>
            <b>Reference note</b>
            <br />
            {row.reference_note}
          </p>
        )}
        <h3>Recent changes</h3>
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : data?.length ? (
          data.map((e) => (
            <div key={e.id} className="li-change">
              <strong>
                {label(e.action)}
                {e.price_paise != null ? " · " + money(e.price_paise) : ""}
              </strong>
              <small>
                {e.actor || "Clinic"} · {dateOnly(e.created_at)} ·{" "}
                {time(e.created_at)}
              </small>
              {e.action === "update" && e.fields?.length > 0 && (
                <small>
                  {e.fields
                    .map((k) => label(k.replace("_paise", "")))
                    .join(", ")}
                </small>
              )}
            </div>
          ))
        ) : (
          <small>No recorded changes yet.</small>
        )}
        {edit && (
          <div className="li-end">
            <Button onClick={edit}>Edit listing</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
function Confirm({ action, row, done, close }) {
  const [busy, wait] = useState(false),
    [err, report] = useState("");
  const remove = action === "delete",
    pause = row.active;
  const verb = remove ? "Delete" : pause ? "Pause" : "Resume";
  const reason =
    (remove &&
      (row.used_in_orders
        ? "Existing orders use this listing. Their history must be retained."
        : row.has_rates
          ? "This listing has partner prices. Remove those links first."
          : row.part_of.length
            ? "Remove it from these checkups first — " + row.part_of.join(", ")
            : "")) ||
    (!remove && pause && row.active_parents.length
      ? "First pause or edit these checkups — " + row.active_parents.join(", ")
      : "");
  async function confirm(deleting) {
    if (busy) return;
    wait(true);
    report("");
    try {
      await api(base + "/" + row.id, {
        method: deleting ? "DELETE" : "PATCH",
        body: { revision: row.revision, active: !row.active },
      });
      done(
        row.name + (deleting ? " deleted." : pause ? " paused." : " resumed."),
      );
    } catch (e) {
      report(e.message);
      wait(false);
    }
  }
  return (
    <Modal
      title={reason ? "Linked listing" : verb + " this listing?"}
      subtitle="LAB INVENTORY"
      onClose={(e) => (busy ? e?.preventDefault() : close())}
    >
      <div className="li-detail">
        <strong>
          {row.name} · {row.code}
        </strong>
        <p>
          {reason ||
            (remove
              ? "This will permanently remove the listing and cannot be undone."
              : pause
                ? "It will disappear from new bookings and the patient website. Existing orders and bills stay unchanged."
                : "It will be available for new bookings again.")}
        </p>
        <ErrorBox error={err} />
        <div className="li-end">
          <Button variant="secondary" disabled={busy} onClick={close}>
            {reason ? "Close" : "Cancel"}
          </Button>
          {!reason ? (
            <Button
              busy={busy}
              className={remove ? "li-danger" : ""}
              onClick={() => confirm(remove)}
            >
              {verb} listing
            </Button>
          ) : remove && row.active && !row.active_parents.length ? (
            <Button busy={busy} onClick={() => confirm(false)}>
              Pause instead
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
export function LabInventory({ user, version, refresh, notify, view, show }) {
  const { data, loading, error } = useLoad(base, version);
  const [query, setQuery] = useState(""),
    [group, setGroup] = useState(""),
    [status, setStatus] = useState(""),
    [mode, setMode] = useState(""),
    [page, turn] = useState(0);
  const writable = canUsePage(user, "lab", "write");
  const items = data || [],
    groups = [...new Set(items.map((t) => t.category))].sort();
  function reset() {
    setQuery("");
    setGroup("");
    setStatus("");
    setMode("");
    turn(0);
  }
  function done(message, created = false) {
    show(null);
    if (created) reset();
    refresh();
    notify(message);
  }
  function close() {
    show(null);
  }
  const hits = items.filter(
    (t) =>
      identity(t).includes(query.trim().toLowerCase()) &&
      (!group || group === t.category) &&
      (!status || state(t) === status) &&
      (!mode ||
        {
          home: t.home_collection,
          clinic: !t.home_collection,
          tests: !isPack(t),
          checkups: isPack(t),
        }[mode]),
  );
  const last = Math.max(0, Math.ceil(hits.length / pageSize) - 1),
    at = Math.min(page, last);
  const visible = hits.slice(at * pageSize, (at + 1) * pageSize);
  const filtered = Boolean(query || group || status || mode);
  if (loading) return <Loading />;
  if (error && !data)
    return (
      <div>
        <ErrorBox error={error} />
        <Button variant="secondary" onClick={refresh}>
          Retry inventory
        </Button>
      </div>
    );
  return (
    <section className="li-stock" aria-label="Lab inventory">
      {error && (
        <ErrorBox
          error={
            "Could not refresh the inventory. Showing the last loaded list. " +
            error
          }
        />
      )}
      <div className="li-tools">
        <div className="li-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search lab inventory"
            value={query}
            placeholder="Test, code, sample or category"
            onChange={(e) => {
              setQuery(e.target.value);
              turn(0);
            }}
          />
        </div>
        <select
          aria-label="Category"
          value={group}
          onChange={(e) => {
            setGroup(e.target.value);
            turn(0);
          }}
        >
          <option value="">All categories</option>
          {groups.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Availability"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            turn(0);
          }}
        >
          <option value="">All statuses</option>
          {["Available", "Paused", "Internal", "Check links"]
            .filter((s) => items.some((i) => state(i) === s) || status === s)
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
        <select
          aria-label="Listing type or collection"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            turn(0);
          }}
        >
          <option value="">Type & collection</option>
          <option value="tests">Single tests</option>
          <option value="checkups">Checkups</option>
          <option value="home">Home collection</option>
          <option value="clinic">Clinic only</option>
        </select>
        <button
          className="li-quiet"
          onClick={refresh}
          title="Refresh inventory"
          aria-label="Refresh inventory"
        >
          <RefreshCw size={16} />
        </button>
        <button
          className="li-quiet"
          disabled={!hits.length}
          onClick={() => download(hits)}
        >
          <Download size={16} /> CSV
        </button>
      </div>
      <div className="li-summary">
        <span aria-live="polite">
          <b>
            {filtered ? hits.length + " of " : ""}
            {items.length}
          </b>{" "}
          listings &nbsp;·&nbsp;{" "}
          {items.filter((t) => state(t) === "Available").length} available on
          website &nbsp;·&nbsp; {items.filter((t) => !t.active).length} paused
        </span>
        {filtered && (
          <button onClick={reset}>
            <X size={14} /> Clear filters
          </button>
        )}
      </div>
      {!hits.length ? (
        <Empty
          title={filtered ? "No matching tests" : "Your lab inventory is empty"}
          text={
            filtered
              ? "Try another code or clear your filters."
              : writable
                ? "Add a test to start accepting bookings."
                : "No tests have been added yet."
          }
        />
      ) : (
        <div className="li-sheet">
          <div className="li-row li-columns" aria-hidden="true">
            <span>Test or checkup</span>
            <span>Sample & collection</span>
            <span>Report time</span>
            <span>Price</span>
            <span>Website</span>
            <span>{writable ? "Actions" : "Details"}</span>
          </div>
          {visible.map((t) => (
            <article className="li-row" key={t.id}>
              <button
                className="li-product"
                onClick={() => show({ type: "details", row: t })}
              >
                <Picture key={t.image_url} url={t.image_url} />
                <span>
                  <strong>{t.name}</strong>
                  <small>
                    {t.code} · {t.category}
                    {isPack(t) ? " · " + t.component_ids.length + " tests" : ""}
                  </small>
                </span>
              </button>
              <div className="li-sample">
                {t.sample_type}
                <small>{locationName(t)}</small>
              </div>
              <span className="li-time">{t.turnaround_hours}h</span>
              <span className="li-price">
                {money(t.price_paise)}
                {t.list_price_paise > t.price_paise && (
                  <del>{money(t.list_price_paise)}</del>
                )}
              </span>
              <div className="li-state">
                {writable ? (
                  <button
                    className="li-toggle"
                    role="switch"
                    aria-label={(t.active ? "Pause " : "Resume ") + t.name}
                    aria-checked={t.active}
                    onClick={() => show({ type: "switch", row: t })}
                  >
                    <i />
                  </button>
                ) : null}
                {state(t)}
              </div>
              <div className="li-actions">
                {writable ? (
                  <>
                    <button
                      title="Edit"
                      aria-label={"Edit " + t.name}
                      onClick={() => show({ type: "edit", row: t })}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      title="Delete"
                      aria-label={"Delete " + t.name}
                      className="li-delete"
                      onClick={() => show({ type: "delete", row: t })}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                ) : (
                  <button
                    aria-label={"View " + t.name}
                    onClick={() => show({ type: "details", row: t })}
                  >
                    <ArrowUpRight size={16} />
                  </button>
                )}
              </div>
            </article>
          ))}
          <div className="li-foot">
            <small>
              {at * pageSize + 1}–{at * pageSize + visible.length} of{" "}
              {hits.length}
            </small>
            {last > 0 && (
              <div>
                <button
                  aria-label="Previous page"
                  disabled={at === 0}
                  onClick={() => turn(at - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                {at + 1} / {last + 1}
                <button
                  aria-label="Next page"
                  disabled={at === last}
                  onClick={() => turn(at + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {view?.type === "details" && (
        <Detail
          row={view.row}
          items={items}
          close={close}
          edit={writable ? () => show({ ...view, type: "edit" }) : null}
        />
      )}
      {writable && view?.type === "edit" && (
        <TestEditor row={view.row} items={items} done={done} close={close} />
      )}
      {writable && ["switch", "delete"].includes(view?.type) && (
        <Confirm action={view.type} row={view.row} close={close} done={done} />
      )}
    </section>
  );
}
