import React, { useState } from "react";
import { money, api, API, paise, today, time, dateOnly, label } from "./api";
import {
  Button,
  Field,
  Modal,
  Table,
  Loading,
  ErrorBox,
  SearchBox,
  useLoad,
} from "./components/ui";
import { CatalogForm } from "./components/AdminForms";
import { canUsePage } from "./PageAccess";

const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0);
const match = (values, q) =>
  values.join(" ").toLowerCase().includes(q.trim().toLowerCase());
function Totals({ entries }) {
  return (
    <div className="desk-totals">
      {Object.entries(entries).map(([k, v]) => (
        <span key={k}>
          {k} <b>{v}</b>
        </span>
      ))}
    </div>
  );
}
// Keep the portal navigation usable if an unexpected purchase record cannot render.
export class Ledger extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return <PurchaseLedger {...this.props} />;
    return (
      <section className="panel desk">
        <h1>Purchases &amp; dealers</h1>
        <ErrorBox error="Unable to display purchases. Check the bill history before repeating an entry." />
        <Button
          variant="secondary"
          onClick={() => {
            this.setState({ failed: false });
            this.props.refresh();
          }}
        >
          Try again
        </Button>
      </section>
    );
  }
}

// Older APIs can send null when a bill has no remaining lines or payments.
const records = (value) =>
  Array.isArray(value)
    ? value.filter((row) => row && typeof row === "object")
    : [];
const billDate = (value) =>
  value && Number.isFinite(Date.parse(value)) ? dateOnly(value) : "—";

function PurchaseLedger({ user, catalog, version, refresh, notify, Form }) {
  const [q, search] = useState(""),
    [dealer, setDealer] = useState(""),
    [mode, setMode] = useState(""),
    [form, setForm] = useState(""),
    [pay, setPay] = useState(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const { data, error, loading } = useLoad(
    "/purchases" + (dealer ? "?dealer=" + dealer : ""),
    version,
  );
  const suppliers = records(catalog?.suppliers);
  const supplier = suppliers.find((x) => String(x.id) === dealer);
  const loadError =
    error ||
    (!loading && !Array.isArray(data)
      ? "Purchase history could not be loaded."
      : "");
  const bills = React.useMemo(
    () =>
      records(data).map((bill) => ({
        ...bill,
        lines: records(bill.lines),
        payments: records(bill.payments),
      })),
    [data],
  );
  const rows = bills.filter(
    (b) =>
      (!mode ||
        (mode === "due" && b.balance_paise > 0) ||
        (mode === "paid" && +b.balance_paise === 0) ||
        (mode === "overdue" && b.balance_paise > 0 && b.due_date < today())) &&
      match(
        [
          b.supplier_name,
          b.bill_number,
          b.received_by,
          ...b.lines.flatMap((l) => [
            l.name,
            l.batch_no,
            l.sku,
            l.hsn_code,
            l.barcode,
            l.manufacturer,
          ]),
          ...b.payments.map((p) => p.reference),
        ],
        q,
      ),
  );
  const create = ["owner", "pharmacy", "inventory"].includes(user.role);
  async function settle(e) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      await api("/purchases/" + pay.id + "/payments", {
        method: "POST",
        body: {
          amount_paise: paise(f.get("amount")),
          method: f.get("method"),
          reference: f.get("ref"),
          idempotency_key: pay.key,
        },
      });
      setPay(null);
      refresh();
      notify("Dealer payment recorded.");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="page-head">
        <h1>Purchases & dealers</h1>
        {create && (
          <div className="desk-tools">
            <Button
              write
              variant="secondary"
              onClick={() => setForm("suppliers")}
            >
              + New dealer
            </Button>
            <Button write onClick={() => setForm("stock")}>
              Receive stock
            </Button>
          </div>
        )}
      </header>
      <section className="panel desk">
        <div className="desk-tools">
          <SearchBox
            compact
            value={q}
            onChange={search}
            placeholder="Bill, batch, product or reference"
          />
          <select
            aria-label="Dealer history"
            value={dealer}
            onChange={(e) => setDealer(e.target.value)}
          >
            <option value="">All dealers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Payment status"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="">All bills</option>
            <option value="due">Unpaid or partial</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        {supplier && (
          <div className="dealer-info">
            <strong>{supplier.name}</strong> ·{" "}
            {[
              supplier.owner_name && "Owner " + supplier.owner_name,
              supplier.contact_name,
              supplier.phone,
              supplier.email,
              supplier.address,
              supplier.gstin && "GSTIN " + supplier.gstin,
              supplier.licence_no && "Licence " + supplier.licence_no,
              supplier.credit_days + " days credit",
              supplier.notes,
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            {user.role === "owner" && (
              <Button variant="text" onClick={() => setForm("edit")}>
                Edit dealer
              </Button>
            )}
          </div>
        )}
        {loadError ? (
          <div className="desk-tools">
            <ErrorBox error={loadError} />
            <Button variant="secondary" onClick={() => refresh()}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <Loading />
        ) : (
          <>
            <Totals
              entries={{
                Bills: rows.length,
                Purchases: money(sum(rows, "total_paise")),
                Paid: money(sum(rows, "paid_paise")),
                Outstanding: money(sum(rows, "balance_paise")),
              }}
            />
            <Table
              rows={rows}
              columns={[
                {
                  title: "Dealer / invoice",
                  render: (b) => (
                    <>
                      <strong>{b.supplier_name}</strong>
                      <small>
                        {b.bill_number} · {billDate(b.bill_date)}
                      </small>
                      <a
                        className="text-link"
                        href={API + "/documents/" + b.document_id}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View bill
                      </a>
                    </>
                  ),
                },
                {
                  title: "Stock & payments",
                  render: (b) => (
                    <details className="ledger-detail">
                      <summary>
                        {b.lines.length
                          ? b.lines.length +
                            (b.lines.length === 1 ? " line" : " lines")
                          : "No item details"}{" "}
                        · {b.payments.length}{" "}
                        {b.payments.length === 1 ? "payment" : "payments"}
                      </summary>
                      <p>Received by {b.received_by}</p>
                      {!b.lines.length && (
                        <p>
                          Item details are unavailable. Use View bill to check
                          the original document.
                        </p>
                      )}
                      {b.lines.map((l) => (
                        <p key={l.id}>
                          <b>
                            {l.name} · {l.sku} · {l.batch_no}
                          </b>
                          <small>
                            {l.manufacturer} · {l.pack} · HSN{" "}
                            {l.hsn_code || "—"} · Exp {billDate(l.expires_on)}
                          </small>
                          {l.quantity} × {money(l.cost_price_paise)} +{" "}
                          {l.free_quantity} free
                          <br />
                          Discount {l.discount_bps / 100}% (
                          {money(l.discount_paise)}) · GST {l.gst_bps / 100}% (
                          {money(l.gst_paise)})<br />
                          Line total {money(l.total_paise)} · SRate{" "}
                          {money(l.selling_price_paise)}
                        </p>
                      ))}
                      {b.payments.map((p) => (
                        <p key={p.id}>
                          {billDate(p.created_at)} · {p.recorded_by} ·{" "}
                          {String(p.method || "—").toUpperCase()} {p.reference}{" "}
                          · {money(p.amount_paise)}
                        </p>
                      ))}
                    </details>
                  ),
                },
                {
                  title: "Due",
                  render: (b) => (
                    <span
                      className={
                        b.due_date < today() && +b.balance_paise > 0
                          ? "text-warning"
                          : ""
                      }
                    >
                      {billDate(b.due_date)}
                    </span>
                  ),
                },
                { title: "Total", render: (b) => money(b.total_paise) },
                { title: "Paid", render: (b) => money(b.paid_paise) },
                {
                  title: "Balance",
                  render: (b) => <b>{money(b.balance_paise)}</b>,
                },
                {
                  title: "",
                  render: (b) =>
                    ["owner", "pharmacy", "accountant"].includes(user.role) &&
                    b.balance_paise > 0 && (
                      <Button
                        write
                        variant="small secondary"
                        onClick={() => {
                          setErr("");
                          setPay({ ...b, key: crypto.randomUUID() });
                        }}
                      >
                        Record payment
                      </Button>
                    ),
                },
              ]}
            />
          </>
        )}
      </section>
      {form === "stock" && (
        <Form
          catalog={catalog}
          onClose={() => setForm("")}
          onSaved={(s) => {
            setDealer("");
            setMode("");
            search("");
            refresh();
            notify(s);
          }}
        />
      )}
      {form && form !== "stock" && (
        <CatalogForm
          purchase={form !== "edit"}
          type="suppliers"
          record={form === "edit" ? supplier : null}
          catalog={catalog}
          onClose={() => setForm("")}
          onSaved={(s, r) => {
            refresh();
            notify("Dealer saved.");
            setDealer(String(r.id));
          }}
        />
      )}
      {pay && (
        <Modal
          title={"Record payment · " + pay.bill_number}
          onClose={() => setPay(null)}
        >
          <form onSubmit={settle}>
            <p>
              {pay.supplier_name} · Balance {money(pay.balance_paise)}
            </p>
            <Field
              label="Amount received by dealer (₹)"
              name="amount"
              type="number"
              min=".01"
              step=".01"
              max={pay.balance_paise / 100}
              defaultValue={pay.balance_paise / 100}
              required
            />
            <Field label="Payment method">
              <select name="method">
                {["cash", "bank", "upi", "card"].map((m) => (
                  <option key={m} value={m}>
                    {m.toUpperCase()}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Reference (required except for cash)"
              name="ref"
              maxLength="100"
            />
            <label className="checkbox">
              <input type="checkbox" required />I confirm the payment was
              completed.
            </label>
            <ErrorBox error={err} />
            <Button busy={busy}>Record payment</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Sales({ kind, user, version, openInvoice }) {
  const [q, set] = useState(""),
    [from, start] = useState(today().slice(0, 8) + "01"),
    [to, end] = useState(today()),
    [status, filter] = useState("");
  const [summary, showSummary] = useState(false);
  const allowed = canUsePage(user, "billing", "read");
  const { data, loading, error } = useLoad(
    allowed && from && to
      ? "/commerce/sales/" + kind + "?" + new URLSearchParams({ from, to })
      : null,
    version,
  );
  if (!allowed) return null;
  const rows = (data || []).filter(
    (i) =>
      (!status || i.payment_status === status) &&
      match(
        [
          i.invoice_no,
          i.patient_name,
          i.patient_no,
          i.billed_by,
          i.delivery_mode,
          ...i.lines.flatMap((l) => [
            l.description,
            l.sku,
            l.barcode,
            l.dealer,
            l.bill_number,
            l.hsn_code,
          ]),
          ...i.payments.map((p) => p.method + " " + p.reference),
        ],
        q,
      ),
  );
  const totals = new Map();
  for (const r of rows)
    for (const l of r.lines) {
      const key = l.sku || l.description;
      const old = totals.get(key) || {
        id: key,
        name: l.sku ? l.description.split(" · ")[0] : l.description,
        sku: l.sku,
        units: 0,
        billed: 0,
        bills: new Set(),
      };
      old.units += Number(l.quantity);
      old.billed += Number(l.line_total_paise);
      old.bills.add(r.id);
      totals.set(key, old);
    }
  return (
    <section className="panel desk">
      <div className="desk-tools">
        <SearchBox
          compact
          value={q}
          onChange={set}
          placeholder="Invoice, patient, product or cashier"
        />
        <Field
          label="From"
          type="date"
          value={from}
          onChange={(e) => start(e.target.value)}
        />
        <Field
          label="Through"
          type="date"
          value={to}
          onChange={(e) => end(e.target.value)}
        />
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All payments</option>
          {["paid", "partial", "unpaid"].map((x) => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
      </div>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        <>
          <Totals
            entries={{
              Invoices: rows.length,
              Units: rows.reduce((s, i) => s + sum(i.lines, "quantity"), 0),
              Billed: money(sum(rows, "total_paise")),
              "Net paid": money(sum(rows, "paid_paise")),
              Due: money(sum(rows, "balance_paise")),
            }}
          />
          <div className="desk-tools">
            <Button
              variant="secondary small"
              onClick={() => showSummary(!summary)}
            >
              {summary
                ? "Show invoices"
                : kind === "lab"
                  ? "Totals by test or package"
                  : "Totals by product"}
            </Button>
            <small>
              Invoices issued in this period · payments reflect the current
              balance
            </small>
          </div>
          {summary ? (
            <Table
              rows={[...totals.values()].sort((a, b) => b.billed - a.billed)}
              columns={[
                {
                  title: "Item",
                  render: (r) => (
                    <>
                      {r.name}
                      <small>{r.sku}</small>
                    </>
                  ),
                },
                { title: "Invoices", render: (r) => r.bills.size },
                { title: "Units", key: "units" },
                { title: "Billed incl. tax", render: (r) => money(r.billed) },
              ]}
            />
          ) : (
            <Table
              rows={rows}
              columns={[
                {
                  title: "Invoice",
                  render: (i) => (
                    <>
                      <Button variant="text" onClick={() => openInvoice(i.id)}>
                        {i.invoice_no}
                      </Button>
                      <small>
                        {dateOnly(i.created_at)} · {time(i.created_at)}
                      </small>
                    </>
                  ),
                },
                {
                  title: "Customer",
                  render: (i) => (
                    <>
                      {i.patient_name || "Walk-in"}
                      <small>
                        {i.patient_no}{" "}
                        {i.order_id
                          ? "Online #" +
                            i.order_id +
                            " · " +
                            label(i.delivery_mode)
                          : "Counter"}
                      </small>
                    </>
                  ),
                },
                {
                  title: "Items",
                  render: (i) => (
                    <details className="ledger-detail">
                      <summary>
                        {i.lines[0].description}
                        {i.lines.length > 1 ? " + " + (i.lines.length - 1) : ""}
                      </summary>
                      {i.lines.map((l) => (
                        <p key={l.id}>
                          {l.quantity} × {l.description} ·{" "}
                          {money(l.line_total_paise)}
                          <small>
                            {[l.sku, l.dealer, l.bill_number]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </p>
                      ))}
                      <small>
                        Discount {money(i.discount_paise)} · Tax{" "}
                        {money(i.tax_paise)}
                      </small>
                    </details>
                  ),
                },
                { title: "Billed by", key: "billed_by" },
                {
                  title: "Payment",
                  render: (i) => (
                    <>
                      {label(i.payment_status)}
                      {i.payments.map((p, n) => (
                        <small key={n}>
                          {p.kind === "refund" ? "Refund " : ""}
                          {p.method.toUpperCase()} · {money(p.amount)}{" "}
                          {p.reference}
                        </small>
                      ))}
                    </>
                  ),
                },
                {
                  title: "Total",
                  render: (i) => (
                    <>
                      {money(i.total_paise)}
                      <small>Due {money(i.balance_paise)}</small>
                    </>
                  ),
                },
              ]}
            />
          )}
        </>
      )}
    </section>
  );
}
export function Restock({ products, version, refresh, notify }) {
  const { data, error } = useLoad("/refreshments/receipts", version);
  const [key, change] = useState(null),
    [err, show] = useState(""),
    [busy, setBusy] = useState(false),
    [list, toggle] = useState(false);
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api("/refreshments/receipts", {
        method: "POST",
        body: {
          request_key: key,
          refreshment_id: +f.id,
          cost_paise: paise(f.cost),
          reference: f.reference,
          received: +f.qty,
        },
      });
      refresh();
      change(null);
      notify("Stock received.");
    } catch (e) {
      show(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="desk-tools">
        <Button
          variant="secondary small"
          onClick={() => {
            change(crypto.randomUUID());
            show("");
          }}
        >
          Receive stock
        </Button>
        <Button variant="text" onClick={() => toggle(!list)}>
          {list ? "Hide receipts" : "Stock receipts"}
        </Button>
        <span>
          {
            products.filter((r) => r.active && r.stock <= r.reorder_level)
              .length
          }{" "}
          products at reorder level
        </span>
      </div>
      {list && (
        <>
          <ErrorBox error={error} />
          <Table
            rows={data || []}
            columns={[
              { title: "Received", render: (r) => dateOnly(r.created_at) },
              { title: "Product", key: "name" },
              { title: "Quantity", key: "received" },
              { title: "Cost per unit", render: (r) => money(r.cost_paise) },
              { title: "Dealer / reference", key: "reference" },
              { title: "Staff", key: "operator" },
            ]}
          />
        </>
      )}
      {key && (
        <Modal title="Receive refreshments" onClose={() => change(null)}>
          <form onSubmit={save}>
            <Field label="Product">
              <select name="id" required>
                <option value="">Select product</option>
                {products
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.stock} left
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              label="Units received"
              name="qty"
              type="number"
              min="1"
              required
            />
            <Field
              label="Cost per unit (₹)"
              name="cost"
              type="number"
              min="0"
              step=".01"
              required
            />
            <Field label="Dealer / bill reference" name="reference" required />
            <ErrorBox error={err} />
            <Button busy={busy}>Receive stock</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
