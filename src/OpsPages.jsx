import { Ledger, Sales, Restock } from "./Commerce";
import { StockEntry } from "./StockEntry";
import { canUsePage as pageAllowed } from "./PageAccess";
import PieChart from "./components/PieChart";
import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  Clock,
  IndianRupee,
  Users,
  Activity,
  Plus,
  ArrowUpRight,
  Download,
  Check,
  Copy as CopyIcon,
  Package,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import { api, API, money, paise, today, dateOnly, time, label } from "./api";
import {
  CatalogImageField,
  readCatalogImage,
} from "./components/CatalogImageField";
import {
  Button,
  Field,
  Modal,
  PageHead,
  Table,
  Stat,
  Status,
  ErrorBox,
  Empty,
  Loading,
  useLoad,
  PatientPicker,
} from "./components/ui";
function Select({
  label: caption,
  name,
  items,
  blank = "Choose…",
  value,
  onChange,
  required = true,
}) {
  return (
    <Field label={caption}>
      <select name={name} required={required} value={value} onChange={onChange}>
        <option value="">{blank}</option>
        {items.map((i) => (
          <option key={i.id ?? i} value={i.id ?? i}>
            {i.name ?? label(i)}
          </option>
        ))}
      </select>
    </Field>
  );
}
function Confirm({ title, children, onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{children}</p>
      <div className="form-actions">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button busy={busy} onClick={onConfirm}>
          Confirm
        </Button>
      </div>
    </Modal>
  );
}
export async function upload(file, purpose, patientId) {
  if (!file || file.size > 2097152)
    throw new Error("Upload a PDF, JPEG or PNG up to 2 MB.");
  const data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  return api("/documents", {
    method: "POST",
    body: { filename: file.name, purpose, data, patient_id: patientId || null },
  });
}
function useActions(refresh, notify) {
  const [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const run = async (fn, message = "Saved successfully") => {
    setErr("");
    setBusy(true);
    try {
      const r = await fn();
      refresh?.();
      notify?.(message);
      return r;
    } catch (e) {
      setErr(e.message);
      notify?.(e.message, "error");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { err, busy, run };
}
function Copy({ value }) {
  const [done, set] = useState(false);
  return (
    <button
      className="icon-btn"
      aria-label="Copy reference"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(String(value));
          set(true);
          setTimeout(() => set(false), 1500);
        } catch {}
      }}
    >
      {done ? <Check size={14} /> : <CopyIcon size={14} />}
    </button>
  );
}
export function QueueDesk({
  user,
  version,
  refresh,
  notify,
  openInvoice,
  navigate,
}) {
  const [day, setDay] = useState(today()),
    [confirm, setConfirm] = useState(null);
  const { data, error, loading, refreshing } = useLoad(
    "/queue?date=" + day,
    version,
  );
  const actions = useActions(refresh, notify);
  useEffect(() => {
    const t = setInterval(() => !document.hidden && refresh(), 15000);
    return () => clearInterval(t);
  }, []);
  const rows = data || [];
  return (
    <>
      <PageHead
        title="Live token desk"
        description="One daily counter for online and reception registrations. Tokens are issued after full payment."
        action={
          ["owner", "receptionist", "doctor", "physio"].includes(user.role) && (
            <Button
              variant="secondary"
              onClick={() => navigate("appointments")}
            >
              Appointments <ArrowUpRight size={16} />
            </Button>
          )
        }
      />
      <section className="queue-console" aria-label="Token queue">
        <div className="stat-grid four">
          <Stat
            title="Issued"
            value={rows.length}
            icon={Users}
            tone="featured"
          />
          <Stat
            title="Waiting"
            value={rows.filter((t) => t.status === "waiting").length}
            icon={Clock}
          />
          <Stat
            title="In care"
            value={
              rows.filter((t) => ["called", "serving"].includes(t.status))
                .length
            }
            icon={Activity}
          />
          <Stat
            title="Completed"
            value={rows.filter((t) => t.status === "done").length}
          />
        </div>
        <div className="panel">
          <div className="toolbar">
            <Field
              label="Queue date"
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
            <span className="queue-sync" role="status">
              {refreshing ? "Updating queue…" : "Auto-refresh · 15 sec · IST"}
            </span>
          </div>
          <ErrorBox error={error || actions.err} />
          {loading ? (
            <Loading />
          ) : (
            <Table
              rows={rows}
              columns={[
                {
                  title: "Token",
                  render: (t) => (
                    <strong className="queue-number">
                      {String(t.number).padStart(2, "0")}
                    </strong>
                  ),
                },
                {
                  title: "Patient",
                  render: (t) => (
                    <div>
                      {t.patient_name}
                      <small>{t.patient_no}</small>
                    </div>
                  ),
                },
                { title: "Scheduled", render: (t) => time(t.scheduled_at) },
                {
                  title: "Service / doctor",
                  render: (t) => (
                    <div>
                      {t.doctor_name || label(t.service)}
                      <small>{t.reason}</small>
                    </div>
                  ),
                },
                { title: "Status", render: (t) => <Status value={t.status} /> },
                {
                  title: "Actions",
                  render: (t) => (
                    <div className="row-actions">
                      {["waiting", "called", "skipped"].includes(t.status) && (
                        <Button
                          write
                          variant="small"
                          onClick={() =>
                            setConfirm({
                              id: t.id,
                              action:
                                t.status === "skipped"
                                  ? "recall"
                                  : t.status === "waiting"
                                    ? "call"
                                    : "skip",
                              number: t.number,
                            })
                          }
                        >
                          {t.status === "skipped"
                            ? "Recall"
                            : t.status === "waiting"
                              ? "Call token"
                              : "Skip"}
                        </Button>
                      )}
                      {t.status === "called" && !t.appointment_id && (
                        <Button
                          write
                          variant="small"
                          onClick={() =>
                            setConfirm({
                              id: t.id,
                              action: "complete",
                              number: t.number,
                            })
                          }
                        >
                          Complete
                        </Button>
                      )}
                      {["owner", "receptionist", "lab", "lab_manager"].includes(
                        user.role,
                      ) && (
                        <Button
                          variant="text"
                          onClick={() => openInvoice(t.invoice_id)}
                        >
                          Bill
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </div>
      </section>
      {confirm && (
        <Confirm
          title={`${label(confirm.action)} token ${confirm.number}?`}
          onClose={() => setConfirm(null)}
          busy={actions.busy}
          onConfirm={async () => {
            const ok = await actions.run(
              () =>
                api("/queue/" + confirm.id + "/action", {
                  method: "POST",
                  body: { action: confirm.action },
                }),
              "Queue updated",
            );
            if (ok) setConfirm(null);
          }}
        >
          The queue will update across the clinic and patient account.
        </Confirm>
      )}
    </>
  );
}
export function PaymentsReview({
  user,
  version,
  refresh,
  notify,
  openInvoice,
}) {
  const { data, error, loading } = useLoad("/payment-submissions", version);
  const [selected, setSelected] = useState(null),
    [note, setNote] = useState(""),
    [filter, setFilter] = useState("all");
  const a = useActions(refresh, notify);
  const submissions = data || [];
  const awaitingReview = submissions.filter(
    (submission) => submission.status === "pending",
  );
  return (
    <>
      <PageHead
        title="Payment verification"
        description="Match each UPI reference and amount against the clinic bank account before approval."
      />
      <div className="verification-desk">
        <aside className="review-filter" aria-label="Payment review filter">
          <strong>{awaitingReview.length}</strong>
          <span>Awaiting verification</span>
          <div className="tabs">
            <button
              className={filter === "all" ? "active" : ""}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All submissions
            </button>
            <button
              className={filter === "pending" ? "active" : ""}
              aria-pressed={filter === "pending"}
              onClick={() => setFilter("pending")}
            >
              Pending only
            </button>
          </div>
        </aside>
        <div className="panel">
          <ErrorBox error={error || a.err} />
          {loading ? (
            <Loading />
          ) : (
            <Table
              rows={filter === "pending" ? awaitingReview : submissions}
              columns={[
                { title: "Patient", key: "patient_name" },
                {
                  title: "Invoice",
                  render: (r) => (
                    <Button
                      variant="text"
                      onClick={() => openInvoice(r.invoice_id)}
                    >
                      {r.invoice_no}
                    </Button>
                  ),
                },
                { title: "Amount", render: (r) => money(r.amount_paise) },
                {
                  title: "Transaction",
                  render: (r) => (
                    <>
                      {r.reference}
                      <Copy value={r.reference} />
                    </>
                  ),
                },
                { title: "Submitted", render: (r) => dateOnly(r.created_at) },
                { title: "Status", render: (r) => <Status value={r.status} /> },
                {
                  title: "Review",
                  render: (r) =>
                    r.status === "pending" ? (
                      <div className="row-actions">
                        <Button
                          write
                          variant="small"
                          onClick={() => {
                            setSelected({ ...r, approved: true });
                            setNote("");
                          }}
                        >
                          Verify
                        </Button>
                        <Button
                          write
                          variant="text danger"
                          onClick={() => {
                            setSelected({ ...r, approved: false });
                            setNote("");
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      r.review_note
                    ),
                },
              ]}
            />
          )}
        </div>
      </div>
      {selected && (
        <Modal
          title={
            selected.approved
              ? "Confirm settled payment"
              : "Reject payment reference"
          }
          onClose={() => setSelected(null)}
        >
          <p>
            {selected.patient_name} · {money(selected.amount_paise)} ·{" "}
            {selected.reference}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await a.run(
                () =>
                  api("/payment-submissions/" + selected.id + "/review", {
                    method: "POST",
                    body: { approved: selected.approved, note },
                  }),
                "Payment review recorded",
              );
              if (ok) setSelected(null);
            }}
          >
            <Field
              label="Verification / rejection note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              minLength={3}
              required
            />
            {selected.approved && (
              <label className="checkbox">
                <input type="checkbox" required />I checked the clinic account
                and confirm this payment was received.
              </label>
            )}
            <ErrorBox error={a.err} />
            <Button busy={a.busy}>
              {selected.approved
                ? "Confirm payment & issue eligible token"
                : "Reject submission"}
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function DoctorCRM({
  user,
  catalog,
  version,
  refresh,
  notify,
  navigate,
}) {
  const [day, setDay] = useState(today()),
    [did, setDid] = useState(String(catalog.doctors[0]?.id || "")),
    [form, setForm] = useState(false),
    [patient, setPatient] = useState(null);
  const { data, error, loading } = useLoad(
    "/doctor/crm?date=" +
      day +
      (user.role === "owner" ? "&doctor_id=" + did : ""),
    version,
  );
  const a = useActions(refresh, notify);
  return (
    <>
      <PageHead
        title="My practice"
        description="Today’s care, collected revenue, referrals and schedule."
        action={
          <Button write onClick={() => setForm(true)}>
            Record referral <Plus size={16} />
          </Button>
        }
      />
      <div className="toolbar">
        <Field
          label="Date"
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
        {user.role === "owner" && (
          <Select
            label="Doctor"
            items={catalog.doctors}
            value={did}
            onChange={(e) => setDid(e.target.value)}
          />
        )}
      </div>
      <ErrorBox error={error || a.err} />
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="stat-grid four">
              <Stat
                title="Scheduled patients"
                value={data.stats.appointments}
                icon={Users}
                tone="featured"
              />
              <Stat
                title="Patients seen"
                value={data.stats.completed}
                icon={Activity}
              />
              <Stat
                title="Collected revenue"
                value={money(data.stats.received_paise)}
                icon={IndianRupee}
              />
              <Stat title="Referrals made" value={data.stats.referrals} />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>My schedule · {dateOnly(day)}</h3>
                <Button variant="text" onClick={() => navigate("appointments")}>
                  Open consultations
                </Button>
              </div>
              <Table
                rows={data.schedule}
                columns={[
                  {
                    title: "Time",
                    render: (r) => time(r.starts_at) + "–" + time(r.ends_at),
                  },
                  {
                    title: "Patient",
                    render: (r) => r.patient_name || "Available",
                  },
                  { title: "Token", render: (r) => r.token_number || "—" },
                  { title: "Purpose", key: "reason" },
                  {
                    title: "Status",
                    render: (r) => (
                      <Status
                        value={
                          r.status || (r.available ? "available" : "blocked")
                        }
                      />
                    ),
                  },
                ]}
              />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>Consultation fee</h3>
                <strong>{money(data.doctor?.consultation_fee_paise)}</strong>
              </div>
              {(data.doctor?.can_edit_fee || user.role === "owner") && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    a.run(
                      () =>
                        api("/doctors/" + data.doctor.id + "/fee", {
                          method: "PATCH",
                          body: { consultation_fee_paise: paise(f.get("fee")) },
                        }),
                      "Fee updated for new bookings",
                    );
                  }}
                >
                  <div className="inline-form">
                    <Field
                      label="New fee (₹)"
                      name="fee"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      defaultValue={
                        Number(data.doctor?.consultation_fee_paise || 0) / 100
                      }
                    />
                    <Button write busy={a.busy}>
                      Update fee
                    </Button>
                  </div>
                  <p className="muted">
                    Previously issued bills keep their saved prices.
                  </p>
                </form>
              )}
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>Referrals</h3>
              </div>
              <Table
                rows={data.referrals}
                columns={[
                  { title: "Patient", key: "patient_name" },
                  { title: "Service", key: "service" },
                  { title: "Destination", key: "destination" },
                  { title: "Notes", key: "notes" },
                ]}
              />
            </div>
          </>
        )
      )}
      {form && (
        <Modal
          title="Record a clinical referral"
          onClose={() => setForm(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!patient) return;
              const f = new FormData(e.currentTarget);
              const ok = await a.run(
                () =>
                  api("/referrals", {
                    method: "POST",
                    body: {
                      patient_id: Number(patient.id),
                      service: f.get("service"),
                      destination: f.get("destination"),
                      notes: f.get("notes"),
                    },
                  }),
                "Referral recorded",
              );
              if (ok) setForm(false);
            }}
          >
            <PatientPicker value={patient} onChange={setPatient} />
            <Select
              label="Service"
              name="service"
              items={["consultation", "lab", "pharmacy", "physio", "external"]}
            />
            <Field
              label="Destination / clinician"
              name="destination"
              required
            />
            <Field label="Referral notes">
              <textarea name="notes" />
            </Field>
            <ErrorBox error={a.err} />
            <Button busy={a.busy} disabled={!patient}>
              Save referral
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function AlertsPage({ version, refresh, notify, user }) {
  const [tab, setTab] = useState("active");
  const { data, error, loading } = useLoad(
    tab === "active" ? "/alerts" : "/alerts/definitions",
    version,
  );
  return (
    <>
      <PageHead
        title="Clinic alerts"
        description="Events and operational reminders from your connected clinic."
      />
      <div className="tabs">
        <button
          className={tab === "active" ? "active" : ""}
          onClick={() => setTab("active")}
        >
          Active alerts
        </button>
        <button
          className={tab === "definitions" ? "active" : ""}
          onClick={() => setTab("definitions")}
        >
          Message catalog
        </button>
      </div>
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        <div className="alert-grid">
          {(data || []).map((r, i) => (
            <article
              className={"alert-card alert-" + r.severity}
              key={r.id || r.code}
            >
              <div className="row-between">
                <span className="status">
                  {label(r.category)} · {label(r.severity)}
                </span>
                {r.created_at && (
                  <small>
                    {dateOnly(r.created_at)} {time(r.created_at)}
                  </small>
                )}
              </div>
              <h3>{r.title}</h3>
              <p>{r.detail || r.message}</p>
              {r.created_at && !r.read_at && (
                <Button
                  write
                  variant="text"
                  onClick={async () => {
                    try {
                      await api("/alerts/" + r.id + "/read", {
                        method: "POST",
                      });
                      refresh();
                      notify("Alert marked as read");
                    } catch (e) {
                      notify(e.message, "error");
                    }
                  }}
                >
                  Mark read <Check size={14} />
                </Button>
              )}
              {r.read_at && <small>Read</small>}
              {tab === "definitions" && <code>{r.code}</code>}
            </article>
          ))}
          {!data?.length && (
            <Empty
              title="No alerts"
              text="New clinic events and due reminders appear here."
            />
          )}
        </div>
      )}
    </>
  );
}
export function Purchases(props) {
  return <Ledger {...props} Form={PurchaseForm} />;
}
export function PurchaseForm(props) {
  return <StockEntry {...props} upload={upload} />;
}
export function PharmacyOrders({
  catalog,
  version,
  refresh,
  notify,
  openInvoice,
}) {
  const { data, error, loading } = useLoad("/pharmacy/orders", version),
    [selected, setSelected] = useState(null),
    [count, change] = useState(1),
    [q, search] = useState(""),
    [status, filter] = useState("");
  const a = useActions(refresh, notify);
  const next = (o) =>
    ({
      requested: ["accept", "reject"],
      accepted: ["packing"],
      packing:
        o.delivery_mode === "delivery"
          ? ["out_for_delivery"]
          : ["ready_for_pickup"],
      out_for_delivery: ["delivered"],
      ready_for_pickup: ["collected"],
    })[o.status] || [];
  return (
    <>
      <PageHead
        title="Pharmacy orders & delivery"
        description="Review prescriptions, allocate unexpired stock, collect payment, then dispatch."
      />
      <div className="desk-tools">
        <input
          type="search"
          style={{ maxWidth: 360 }}
          value={q}
          onChange={(e) => search(e.target.value)}
          placeholder="Order, patient, phone or medicine"
        />
        <select
          aria-label="Order status"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All orders</option>
          {[...new Set((data || []).map((o) => o.status))].map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </div>
      <ErrorBox error={error || a.err} />
      {loading ? (
        <Loading />
      ) : (
        <div className="ops-order-grid">
          {(data || [])
            .filter(
              (o) =>
                (!status || status === o.status) &&
                [o.id, o.patient_name, o.phone, ...o.items.map((i) => i.name)]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()),
            )
            .map((o) => (
              <article className="panel order-panel" key={o.id}>
                <div className="row-between">
                  <span className="eyebrow">ORDER #{o.id}</span>
                  <Status value={o.status} />
                </div>
                <h3>{o.patient_name}</h3>
                <p>
                  {o.phone} · {label(o.delivery_mode)}
                </p>
                {o.delivery_address && (
                  <p className="info-box">{o.delivery_address}</p>
                )}
                <Table
                  empty="Prescription request · select medicines during review"
                  rows={o.items}
                  columns={[
                    { title: "Medicine", key: "name" },
                    { title: "Qty", key: "quantity" },
                    { title: "Stock", key: "sellable_stock" },
                  ]}
                />
                {o.referral_note && <p>Referred by: {o.referral_note}</p>}
                {o.prescription_document_id && (
                  <a
                    className="text-link"
                    href={API + "/documents/" + o.prescription_document_id}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open prescription ↗
                  </a>
                )}
                {o.invoice_id && (
                  <Button
                    variant="text"
                    onClick={() => openInvoice(o.invoice_id)}
                  >
                    Invoice · {money(o.total_paise)} · {money(o.balance_paise)}{" "}
                    due
                  </Button>
                )}
                <div className="form-actions">
                  {next(o).map((action) => (
                    <Button
                      write
                      variant={action === "reject" ? "text danger" : "small"}
                      key={action}
                      onClick={() => {
                        change(1);
                        setSelected({ ...o, action });
                      }}
                    >
                      {label(action)}
                    </Button>
                  ))}
                </div>
                {o.events?.length > 0 && (
                  <details>
                    <summary>Order history</summary>
                    {o.events.map((e, n) => (
                      <p key={n}>
                        {label(e.status)} · {e.by} · {dateOnly(e.at)}{" "}
                        {time(e.at)}
                      </p>
                    ))}
                  </details>
                )}
                {o.tracking_reference && (
                  <p>Tracking: {o.tracking_reference}</p>
                )}
              </article>
            ))}
          {!data?.length && (
            <Empty
              title="No pharmacy orders yet"
              text="Patient checkout requests appear here."
            />
          )}
        </div>
      )}
      {selected && (
        <Modal
          title={label(selected.action) + " order #" + selected.id}
          onClose={() => setSelected(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const ok = await a.run(
                () =>
                  api("/pharmacy/orders/" + selected.id + "/action", {
                    method: "POST",
                    body: {
                      action: selected.action,
                      fill:
                        selected.action === "accept" && !selected.items.length
                          ? f
                              .getAll("medicine")
                              .map((x, n) => ({
                                item_id: Number(x),
                                quantity: Number(f.getAll("qty")[n]),
                              }))
                          : undefined,
                      note: f.get("note"),
                      prescription_verified: f.get("verified") === "on",
                      tracking_reference: f.get("tracking") || "",
                    },
                  }),
                "Order updated",
              );
              if (ok) setSelected(null);
            }}
          >
            <p>
              {selected.patient_name} · {label(selected.delivery_mode)}
            </p>
            {selected.action === "accept" && !selected.items.length && (
              <>
                <p>
                  Enter the medicines and quantities verified against the
                  uploaded prescription.
                </p>
                {Array.from({ length: count }, (_, i) => (
                  <div className="form-grid" key={i}>
                    <Field label="Medicine">
                      <select required name="medicine">
                        <option value="">Choose medicine</option>
                        {catalog.items
                          .filter(
                            (m) =>
                              m.active &&
                              m.kind === "medicine" &&
                              (selected.delivery_mode !== "delivery" ||
                                m.home_delivery),
                          )
                          .map((m) => (
                            <option value={m.id} key={m.id}>
                              {m.name} · {m.pack || m.unit} · {m.sku}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field
                      type="number"
                      name="qty"
                      label="Quantity"
                      min="1"
                      max="100"
                      defaultValue={1}
                      required
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="secondary small"
                  onClick={() => change(count + 1)}
                >
                  Add medicine
                </Button>
                {count > 1 && (
                  <Button
                    type="button"
                    variant="text"
                    onClick={() => change(count - 1)}
                  >
                    Remove last
                  </Button>
                )}
              </>
            )}
            {selected.action === "accept" &&
              selected.prescription_document_id && (
                <label className="checkbox">
                  <input name="verified" type="checkbox" required />I reviewed
                  the uploaded prescription, patient and medicine quantities,
                  and confirm it is valid.
                </label>
              )}
            <Field
              label="Review / action note"
              name="note"
              minLength={3}
              required
            />
            <Field
              label="Delivery tracking reference (optional)"
              name="tracking"
            />
            <ErrorBox error={a.err} />
            <Button busy={a.busy}>
              Confirm {label(selected.action).toLowerCase()}
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function LabExchange({
  canWrite,
  version,
  refresh,
  notify,
  openInvoice,
  navigate,
}) {
  const { data, error, loading } = useLoad("/lab-orders", version),
    [selected, setSelected] = useState(null),
    [events, setEvents] = useState([]);
  const a = useActions(refresh, notify);
  async function open(o) {
    setSelected(o);
    try {
      setEvents(await api("/lab-orders/" + o.id + "/sample-events"));
    } catch (e) {
      notify(e.message, "error");
    }
  }
  return (
    <>
      <PageHead
        title="Laboratory exchange & collections"
        description="Track partner referrals, sample handovers and home collections."
        action={
          <Button onClick={() => navigate("lab")}>
            Create lab order <Plus size={16} />
          </Button>
        }
      />
      <div className="panel">
        <ErrorBox error={error || a.err} />
        {loading ? (
          <Loading />
        ) : (
          <Table
            rows={data || []}
            columns={[
              {
                title: "Sample",
                render: (o) => (
                  <div>
                    <strong>{o.sample_code}</strong>
                    <small>{o.patient_name}</small>
                  </div>
                ),
              },
              {
                title: "Lab partner",
                render: (o) => o.partner_name || "Internal clinic",
              },
              { title: "Direction", render: (o) => label(o.direction) },
              {
                title: "Collection",
                render: (o) => (
                  <div>
                    {label(o.collection_mode)}
                    <small>{o.collection_address}</small>
                  </div>
                ),
              },
              {
                title: "Reference / transport",
                render: (o) => (
                  <div>
                    {o.partner_reference}
                    <small>{o.transport_note}</small>
                  </div>
                ),
              },
              { title: "Status", render: (o) => <Status value={o.status} /> },
              {
                title: "Payment",
                render: (o) =>
                  o.invoice_id && (
                    <Button
                      variant="text"
                      onClick={() => openInvoice(o.invoice_id)}
                    >
                      {Number(o.balance_paise) > 0
                        ? money(o.balance_paise) + " due"
                        : "Paid"}
                    </Button>
                  ),
              },
              {
                title: "Tracking",
                render: (o) => (
                  <Button variant="small" onClick={() => open(o)}>
                    Sample ledger
                  </Button>
                ),
              },
            ]}
          />
        )}
      </div>
      {selected && (
        <Modal
          title={"Sample ledger · " + selected.sample_code}
          onClose={() => setSelected(null)}
          wide
        >
          {selected.report_document_id && (
            <p>
              <a
                href={API + "/documents/" + selected.report_document_id}
                target="_blank"
                rel="noreferrer"
              >
                Download partner report
              </a>
            </p>
          )}
          {canWrite && selected.status !== "released" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const file = e.currentTarget.elements.report.files[0];
                const result = await a.run(async () => {
                  const doc = await upload(
                    file,
                    "lab_attachment",
                    Number(selected.patient_id),
                  );
                  await api("/lab-orders/" + selected.id + "/report-document", {
                    method: "POST",
                    body: { document_id: Number(doc.id) },
                  });
                  return doc;
                }, "Report attached for review. Payment and independent review still required.");
                if (result) {
                  setSelected({ ...selected, report_document_id: result.id });
                  setEvents(
                    await api("/lab-orders/" + selected.id + "/sample-events"),
                  );
                }
              }}
            >
              <Field label="Partner report (PDF, JPEG or PNG)">
                <input
                  type="file"
                  name="report"
                  required
                  accept="application/pdf,image/png,image/jpeg"
                />
              </Field>
              <Button busy={a.busy}>Attach for review</Button>
            </form>
          )}
          <Table
            rows={events}
            columns={[
              { title: "Event", key: "event" },
              { title: "Notes", key: "notes" },
              { title: "By", key: "actor" },
              {
                title: "When",
                render: (e) =>
                  dateOnly(e.created_at) + " " + time(e.created_at),
              },
            ]}
          />
          {canWrite && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const ok = await a.run(
                  () =>
                    api("/lab-orders/" + selected.id + "/sample-events", {
                      method: "POST",
                      body: { event: f.get("event"), notes: f.get("notes") },
                    }),
                  "Sample event recorded",
                );
                if (ok)
                  setEvents(
                    await api("/lab-orders/" + selected.id + "/sample-events"),
                  );
              }}
            >
              <Select
                label="Handover event"
                name="event"
                items={[
                  "received",
                  "dispatched",
                  "rejected",
                  "recollection_requested",
                  "partner_report_received",
                ]}
              />
              <Field label="Tracking / temperature / transport / handover notes">
                <textarea name="notes" minLength={3} required />
              </Field>
              <ErrorBox error={a.err} />
              <Button busy={a.busy}>Add to sample ledger</Button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
export function RefreshmentProductForm({ record, onClose, onSaved }) {
  return (
    <OpsCatalogEditor
      editor={{ type: "refreshments", record }}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function RefreshmentInventory({ version, refresh, notify }) {
  const [period, setPeriod] = useState(() => {
    const to = today();
    return { from: to.slice(0, 8) + "01", to };
  });
  const [editor, setEditor] = useState(null);
  const { data, error, loading } = useLoad(
    "/refreshments/overview?" + new URLSearchParams(period),
    version,
  );
  return (
    <>
      <PageHead
        title="Refreshment inventory"
        action={
          <Button onClick={() => setEditor({})}>
            <Plus size={16} /> Add product
          </Button>
        }
      />
      <form
        className="refreshment-report-period"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          setPeriod({ from: fields.get("from"), to: fields.get("to") });
        }}
      >
        <Field
          label="Sales from (IST)"
          name="from"
          type="date"
          defaultValue={period.from}
          required
        />
        <Field
          label="Sales through (IST)"
          name="to"
          type="date"
          defaultValue={period.to}
          required
        />
        <Button variant="secondary">Apply dates</Button>
      </form>
      <ErrorBox error={error} />
      {loading && <Loading />}
      {data && (
        <>
          <div className="stat-grid refreshment-report-stats">
            <Stat
              title="Stock on hand"
              value={data.stock_on_hand}
              detail="Units across active products"
            />
            <Stat
              title="Units sold"
              value={data.units_sold}
              detail={data.sale_count + " recorded sales"}
            />
            <Stat
              title="Gross sales"
              value={money(data.gross_sales_paise)}
              detail="Recorded sales value"
            />
            <Stat
              title="Net collections"
              value={money(data.collected_paise - data.refunded_paise)}
              detail={money(data.refunded_paise) + " refunded"}
            />
          </div>
          <section
            className="panel refreshment-stock-panel"
            aria-label="Product inventory"
          >
            <Restock
              products={data.products}
              version={version}
              refresh={refresh}
              notify={notify}
            />
            <Table
              rows={data.products}
              empty="No refreshment products"
              columns={[
                {
                  title: "Product",
                  render: (row) => (
                    <div className="refreshment-stock-name">
                      {row.image_url && (
                        <img
                          src={row.image_url}
                          alt={row.name}
                          loading="lazy"
                        />
                      )}
                      <div>
                        <strong>{row.name}</strong>
                        {!row.active && <small>Archived</small>}
                      </div>
                    </div>
                  ),
                },
                { title: "Price", render: (row) => money(row.price_paise) },
                { title: "In stock", key: "stock" },
                { title: "Units sold", key: "units_sold" },
                {
                  title: "Edit",
                  render: (row) => (
                    <Button
                      variant="secondary small"
                      aria-label={"Edit " + row.name}
                      onClick={() => setEditor({ record: row })}
                    >
                      Edit
                    </Button>
                  ),
                },
              ]}
            />
          </section>
        </>
      )}
      {editor && (
        <RefreshmentProductForm
          record={editor.record}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            refresh();
            notify(message);
          }}
        />
      )}
    </>
  );
}

export function Refreshments(props) {
  const [sales, show] = useState(false);
  const owner = props.user.role === "owner";
  return (
    <>
      {pageAllowed(props.user, "billing", "read") && (
        <div className="tabs desk-tabs">
          <button
            className={!sales ? "active" : ""}
            onClick={() => show(false)}
          >
            {owner ? "Products & stock" : "Counter"}
          </button>
          <button className={sales ? "active" : ""} onClick={() => show(true)}>
            Sales history
          </button>
        </div>
      )}
      <div hidden={sales}>
        {owner ? (
          <RefreshmentInventory {...props} />
        ) : (
          <RefreshmentCounter {...props} />
        )}
      </div>
      {sales && <Sales {...props} kind="refreshment" />}
    </>
  );
}
function RefreshmentCounter({
  canWrite,
  version,
  refresh,
  notify,
  openInvoice,
}) {
  const { data, error, loading } = useLoad("/refreshments", version);
  const [cart, setCart] = useState({});
  const [cash, cashIn] = useState(""),
    [last, receipt] = useState(null),
    [group, category] = useState("");
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const checkout = useRef(null);
  const a = useActions(refresh, notify);
  const products = Array.isArray(data) ? data : [];
  const visible = products.filter(
    (item) =>
      (!group || group === item.category) &&
      [item.name, item.barcode, item.category]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const selected = products.filter((item) => Number(cart[item.id]) > 0);
  const units = selected.reduce((sum, item) => sum + cart[item.id], 0);
  const total = selected.reduce(
    (sum, item) => sum + Number(item.price_paise) * cart[item.id],
    0,
  );
  const stockChanged =
    Object.values(cart).filter((qty) => qty > 0).length !== selected.length ||
    selected.some((item) => cart[item.id] > Number(item.stock));
  const changeQuantity = (item, quantity) => {
    if (!canWrite) return;
    const desired = Number(quantity);
    const amount = Math.min(
      Math.max(0, Number.isFinite(desired) ? Math.trunc(desired) : 0),
      Math.max(0, Number(item.stock)),
      100,
    );
    if (desired > Number(item.stock)) {
      notify?.(
        `Only ${item.stock} units of ${item.name} are available.`,
        "error",
      );
    }
    setCart((current) => ({ ...current, [item.id]: amount }));
  };
  const addItem = (item) => {
    if (!canWrite) return;
    if (Number(item.stock) < 1) {
      notify?.(`${item.name} is out of stock.`, "error");
      return;
    }
    if (Number(cart[item.id] || 0) >= Number(item.stock)) {
      notify?.(`Maximum available stock reached for ${item.name}.`, "error");
      return;
    }
    changeQuantity(item, Number(cart[item.id] || 0) + 1);
    setMessage(`${item.name} added to the bill`);
  };
  const addDropped = (event) => {
    event.preventDefault();
    setDragging(false);
    const id = event.dataTransfer.getData("text/plain");
    const item = products.find((entry) => String(entry.id) === id);
    if (item) addItem(item);
  };
  const resetBill = () => {
    cashIn("");
    setCart({});
    setMethod("cash");
    setReference("");
    setMessage("");
  };
  return (
    <>
      <PageHead
        title="Refreshment counter"
        action={
          last && (
            <Button
              variant="secondary small"
              onClick={() => openInvoice(last.id)}
            >
              Last bill · {money(last.total_paise)}
            </Button>
          )
        }
      />
      <ErrorBox error={error} />
      <div className="refreshment-layout refreshment-pos">
        <section
          className="refreshment-shelf"
          aria-label="Available refreshments"
        >
          <div className="pos-shelf-header">
            <select
              aria-label="Product category"
              value={group}
              onChange={(e) => category(e.target.value)}
            >
              <option value="">All products</option>
              {[
                ...new Set(products.map((i) => i.category).filter(Boolean)),
              ].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <span className="pos-count">{visible.length} products</span>
          </div>
          <label className="pos-product-search">
            <span className="sr-only">Search refreshments</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or scan barcode"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const match = products.find(
                    (p) => p.barcode && p.barcode === query.trim(),
                  );
                  if (match) {
                    addItem(match);
                    setQuery("");
                  }
                }
              }}
            />
          </label>
          {loading && <Loading />}
          <div className="refreshment-grid">
            {visible.map((item) => (
              <article
                className={
                  "panel refreshment-product pos-product " +
                  (Number(item.stock) < 1 ? "pos-sold-out" : "")
                }
                key={item.id}
                draggable={canWrite && Number(item.stock) > 0}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", String(item.id));
                  event.dataTransfer.effectAllowed = "copy";
                }}
              >
                <div className="refreshment-photo">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} loading="lazy" />
                  ) : (
                    <Package size={28} />
                  )}
                </div>
                <div className="refreshment-product-body">
                  <h3>{item.name}</h3>
                  <div className="refreshment-product-meta">
                    <strong>{money(item.price_paise)}</strong>
                    <small>
                      {Number(item.stock) > 0
                        ? `${item.stock} available`
                        : "Out of stock"}
                    </small>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      className="pos-add-btn"
                      disabled={
                        Number(item.stock) < 1 ||
                        cart[item.id] >= Math.min(100, item.stock)
                      }
                      onClick={() => addItem(item)}
                    >
                      <Plus size={15} /> Add to bill
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!loading && !visible.length && (
            <Empty
              title={
                products.length
                  ? "No matching refreshments"
                  : "No refreshments available"
              }
              text={
                products.length
                  ? "Try searching for another item."
                  : "Ask the administrator to add items and stock."
              }
            />
          )}
        </section>
        {canWrite && (
          <form
            className={
              "panel refreshment-checkout pos-bill " +
              (dragging ? "pos-drop-active" : "")
            }
            aria-label="Current bill"
            ref={checkout}
            tabIndex={-1}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setDragging(false);
            }}
            onDrop={addDropped}
            onSubmit={(event) => {
              event.preventDefault();
              if (!selected.length || stockChanged || a.busy) return;
              if (total > 0 && method === "upi" && !reference.trim()) {
                notify?.(
                  "Enter the received UPI transaction reference before checkout.",
                  "error",
                );
                return;
              }
              setConfirm({
                total,
                sale: {
                  items: selected.map((item) => ({
                    id: item.id,
                    quantity: cart[item.id],
                  })),
                  method: total ? method : "cash",
                  reference: total && method === "upi" ? reference.trim() : "",
                  idempotency_key: crypto.randomUUID(),
                  expected_total_paise: total,
                },
              });
            }}
          >
            <div className="refreshment-sale-heading">
              <h2>Current bill</h2>
              <strong>{money(total)}</strong>
            </div>
            <p className="refreshment-sale-count">
              {units
                ? `${units} item${units === 1 ? "" : "s"} in this bill`
                : "Ready for your next customer"}
            </p>
            {message && (
              <p className="pos-inline-success" role="status">
                {message}
              </p>
            )}
            {selected.length ? (
              <ul className="refreshment-sale-lines pos-lines">
                {selected.map((item) => (
                  <li key={item.id}>
                    <div className="pos-line-main">
                      <strong>{item.name}</strong>
                      <small>{money(item.price_paise)} each</small>
                    </div>
                    <div className="pos-stepper">
                      <button
                        type="button"
                        aria-label={`Remove one ${item.name}`}
                        onClick={() => changeQuantity(item, cart[item.id] - 1)}
                      >
                        −
                      </button>
                      <input
                        aria-label={`${item.name} quantity`}
                        type="number"
                        min="0"
                        max={Math.min(100, item.stock)}
                        value={cart[item.id]}
                        onChange={(e) => changeQuantity(item, e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={`Add one ${item.name}`}
                        disabled={cart[item.id] >= Math.min(100, item.stock)}
                        onClick={() => addItem(item)}
                      >
                        +
                      </button>
                    </div>
                    <strong className="pos-line-total">
                      {money(Number(item.price_paise) * cart[item.id])}
                    </strong>
                    <button
                      className="pos-remove"
                      type="button"
                      aria-label={`Remove ${item.name} from bill`}
                      onClick={() => changeQuantity(item, 0)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="pos-drop-hint">
                <Package size={30} />
                <strong>Drop products here</strong>
                <span>Drag items from the left or use Add to bill</span>
              </div>
            )}
            {stockChanged && (
              <ErrorBox error="Inventory has changed. Adjust your bill before checkout." />
            )}
            {selected.length > 0 && (
              <div className="pos-payment">
                <div className="pos-total-row pos-grand-total">
                  <span>Amount payable</span>
                  <strong>{money(total)}</strong>
                </div>
                <span className="pos-payment-label">
                  Payment received through
                </span>
                <div
                  className="pos-methods"
                  role="group"
                  aria-label="Payment method"
                >
                  <button
                    type="button"
                    className={method === "cash" ? "active" : ""}
                    aria-pressed={method === "cash"}
                    onClick={() => {
                      setMethod("cash");
                      setReference("");
                    }}
                  >
                    Cash
                  </button>
                  <button
                    type="button"
                    className={method === "upi" ? "active" : ""}
                    aria-pressed={method === "upi"}
                    onClick={() => setMethod("upi")}
                  >
                    UPI
                  </button>
                </div>
                {method === "cash" && (
                  <label className="pos-reference">
                    Cash received (optional)
                    <input
                      type="number"
                      step=".01"
                      min={total / 100}
                      value={cash}
                      onChange={(e) => cashIn(e.target.value)}
                      placeholder="Exact amount"
                    />
                    {cash && (
                      <span>
                        Change {money(Math.max(0, paise(cash) - total))}
                      </span>
                    )}
                  </label>
                )}
                {method === "upi" && (
                  <label className="pos-reference">
                    UPI payment reference
                    <input
                      value={reference}
                      maxLength={100}
                      required
                      placeholder="Enter successful UPI transaction ID"
                      onChange={(e) => setReference(e.target.value)}
                    />
                  </label>
                )}
                <p className="pos-payment-note">
                  Verify that the payment was received before proceeding.
                  Checkout records the sale and updates stock through the
                  server.
                </p>
              </div>
            )}
            <div className="refreshment-sale-actions pos-actions">
              <Button
                disabled={!selected.length || stockChanged || a.busy}
                busy={a.busy}
              >
                Proceed to checkout
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!units || a.busy}
                onClick={resetBill}
              >
                Clear bill
              </Button>
            </div>
          </form>
        )}
      </div>
      {canWrite && units > 0 && !confirm && (
        <Button
          className="refreshment-mobile-review"
          type="button"
          onClick={() => {
            checkout.current?.scrollIntoView({ block: "center" });
            checkout.current?.focus({ preventScroll: true });
          }}
        >
          Bill · {money(total)}
        </Button>
      )}
      {confirm && (
        <Confirm
          title={
            confirm.total
              ? `Confirm received payment of ${money(confirm.total)}?`
              : "Confirm complimentary sale?"
          }
          busy={a.busy}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            const result = await a.run(async () => {
              try {
                return await api("/refreshments/sales", {
                  method: "POST",
                  body: confirm.sale,
                });
              } catch (error) {
                if (error.status === 409) {
                  setConfirm(null);
                  refresh();
                }
                throw error;
              }
            }, "Sale saved successfully. Stock updated. Ready for the next customer.");
            if (result?.id) {
              resetBill();
              setConfirm(null);
              receipt(result);
              setQuery("");
            } else if (result) {
              notify?.(
                "The server did not return a sale ID. Please verify the sale before trying again.",
                "error",
              );
              setConfirm(null);
            }
          }}
        >
          Confirm the payment has been received. The server will save this
          transaction and deduct inventory; the bill will clear after a
          successful response.
        </Confirm>
      )}
    </>
  );
}
export function Insights({ version, refresh, notify }) {
  const [from, setFrom] = useState(today().slice(0, 8) + "01"),
    [to, setTo] = useState(today()),
    [expense, setExpense] = useState(false);
  const { data, error, loading } = useLoad(
    `/ops/analytics?from=${from}&to=${to}`,
    version,
  );
  const exp = useLoad("/ops/expenses", version);
  const a = useActions(refresh, notify);
  const received = (data?.sales || []).reduce(
    (s, x) => s + Number(x.received_paise),
    0,
  );
  const max = Math.max(
    1,
    ...(data?.trend || []).map((r) => Number(r.received_paise)),
  );
  return (
    <>
      <PageHead
        title="Clinic performance"
        description="Cash received, supplier payments, operating expenses and outstanding balances."
        action={
          <Button write onClick={() => setExpense(true)}>
            <Plus size={16} />
            Record expense
          </Button>
        }
      />
      <div className="toolbar">
        <Field
          label="From (IST)"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Field
          label="To (IST)"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <ErrorBox error={error || a.err} />
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="stat-grid four">
              <Stat
                title="Net collections"
                value={money(received)}
                detail="Payments minus refunds in range"
                tone="featured"
                icon={IndianRupee}
              />
              <Stat
                title="Operating expenses"
                value={money(data.expenses_paise)}
                detail="Recorded miscellaneous expenses"
              />
              <Stat
                title="Supplier payments"
                value={money(data.supplier_paid_paise)}
                detail="Purchase payments in range"
              />
              <Stat
                title="Net cash movement"
                value={money(
                  received - data.expenses_paise - data.supplier_paid_paise,
                )}
                detail="Collections less expenses and supplier payments; not accounting profit"
              />
            </div>
            <div className="ops-two-column">
              <div className="panel">
                <div className="panel-heading">
                  <h3>Daily collections</h3>
                  <span className="muted">INR</span>
                </div>
                {data.trend.length ? (
                  <div
                    className="revenue-chart"
                    role="img"
                    aria-label="Daily net collected payments"
                  >
                    {data.trend.map((t) => (
                      <div key={t.day} className="chart-column">
                        <span>{money(t.received_paise)}</span>
                        <div
                          style={{
                            height: Math.max(
                              2,
                              (Number(t.received_paise) / max) * 155,
                            ),
                          }}
                        />
                        <small>{String(t.day).slice(5)}</small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty
                    title="No collections in this range"
                    text="The chart appears when payments are recorded."
                  />
                )}
              </div>
              <div className="panel">
                <div className="panel-heading">
                  <h3>Service collections</h3>
                </div>
                <PieChart
                  title="Gross collections by service"
                  items={data.sales.map((row) => ({
                    label: label(row.kind),
                    value: Number(row.collected_paise),
                  }))}
                  format={money}
                  note="Received payments before refunds."
                />
                <Table
                  rows={data.sales}
                  columns={[
                    { title: "Service", render: (r) => label(r.kind) },
                    { title: "Transactions", key: "transactions" },
                    {
                      title: "Net received",
                      render: (r) => money(r.received_paise),
                    },
                  ]}
                />
              </div>
            </div>
            <div className="stat-grid three">
              <Stat
                title="Patient balances"
                value={money(data.receivable_paise)}
                detail="All outstanding invoices"
              />
              <Stat
                title="Supplier balances"
                value={money(data.supplier_outstanding_paise)}
                detail="All unpaid purchase bills"
              />
              <Stat
                title="Stock at cost"
                value={money(data.stock_cost_paise)}
                detail="Includes expired stock awaiting disposal"
              />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>Doctor performance</h3>
              </div>
              <Table
                rows={data.doctors}
                columns={[
                  { title: "Doctor", key: "name" },
                  { title: "Completed visits", key: "completed" },
                  { title: "Referrals", key: "referrals" },
                  {
                    title: "Attributed collections",
                    render: (r) => money(r.received_paise),
                  },
                ]}
              />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>Doctor pharmacy buyers</h3>
              </div>
              <Table
                rows={data.buyers}
                columns={[
                  { title: "Doctor buyer", key: "name" },
                  { title: "Bills", key: "invoices" },
                  {
                    title: "Discounts",
                    render: (r) => money(r.discount_paise),
                  },
                  { title: "Billed", render: (r) => money(r.billed_paise) },
                ]}
              />
            </div>
            <div className="panel">
              <div className="panel-heading">
                <h3>Expense ledger</h3>
              </div>
              <Table
                rows={exp.data || []}
                columns={[
                  { title: "Date", render: (r) => dateOnly(r.expense_date) },
                  { title: "Category", key: "category" },
                  { title: "Description", key: "description" },
                  { title: "Amount", render: (r) => money(r.amount_paise) },
                  { title: "Reference", key: "reference" },
                ]}
              />
            </div>
          </>
        )
      )}
      {expense && (
        <ExpenseForm
          onClose={() => setExpense(false)}
          onSaved={(message) => {
            refresh();
            notify(message);
          }}
        />
      )}
    </>
  );
}
export function ExpenseForm({ onClose, onSaved }) {
  const a = useActions();
  return (
    <Modal title="Record clinic expense" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ok = await a.run(
            () =>
              api("/ops/expenses", {
                method: "POST",
                body: {
                  category: f.get("category"),
                  description: f.get("description"),
                  amount_paise: paise(f.get("amount")),
                  expense_date: f.get("date"),
                  reference: f.get("reference"),
                },
              }),
            "Expense recorded",
          );
          if (ok) {
            onSaved("Expense recorded");
            onClose();
          }
        }}
      >
        <Field label="Category" name="category" required />
        <Field label="Description" name="description" required />
        <Field
          label="Amount (₹)"
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          required
        />
        <Field
          label="Expense date"
          name="date"
          type="date"
          defaultValue={today()}
          required
        />
        <Field label="Reference" name="reference" />
        <ErrorBox error={a.err} />
        <Button busy={a.busy}>Save expense</Button>
      </form>
    </Modal>
  );
}
const setupFields = {
  partners: [
    ["name", "Lab name"],
    ["contact_name", "Contact name"],
    ["phone", "Phone"],
    ["email", "Email"],
    ["address", "Address"],
    ["registration_no", "Registration number"],
    ["active", "Active", "checkbox"],
  ],
  refreshments: [
    ["name", "Product name"],
    ["price_paise", "Price (₹)", "money"],
    ["stock", "Stock quantity", "number"],
    ["barcode", "Barcode"],
    ["category", "Category"],
    ["reorder_level", "Reorder at", "number"],
    ["image_url", "Image URL (HTTPS, optional)"],
    ["active", "Active", "checkbox"],
  ],
};
export function OperationsSetup({ catalog, version, refresh, notify }) {
  const [tab, setTab] = useState("settings"),
    [editor, setEditor] = useState(null);
  const info = useLoad("/ops/catalog", version),
    settings = useLoad("/ops/settings", version),
    notifications = useLoad("/ops/notifications", version);
  const a = useActions(refresh, notify);
  return (
    <>
      <PageHead
        title="Operations setup"
        description="Shared payment settings, partner laboratories, refreshments and patient notifications."
      />
      <div className="tabs">
        {[
          ["settings", "Payments & queue"],
          ["partners", "Lab partners"],
          ["refreshments", "Refreshments"],
          ["collections", "Collection windows"],
          ["prices", "Partner prices"],
          ["notifications", "WhatsApp log"],
        ].map(([key, title]) => (
          <button
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
            key={key}
          >
            {title}
          </button>
        ))}
      </div>
      <ErrorBox
        error={a.err || info.error || settings.error || notifications.error}
      />
      {tab === "settings" && settings.data && (
        <div className="panel settings-panel">
          <form
            key={version}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await a.run(
                () =>
                  api("/ops/settings", {
                    method: "PATCH",
                    body: {
                      upi_id: f.get("upi_id"),
                      upi_payee: f.get("upi_payee"),
                      about_text: f.get("about_text"),
                      reminder_ahead: Number(f.get("reminder_ahead")),
                      average_visit_minutes: Number(
                        f.get("average_visit_minutes"),
                      ),
                      doctor_discount_bps: paise(f.get("discount")),
                    },
                  }),
                "Shared settings updated",
              );
            }}
          >
            <div className="form-grid">
              <Field
                label="Clinic UPI ID"
                name="upi_id"
                defaultValue={settings.data.upi_id}
              />
              <Field
                label="UPI payee name"
                name="upi_payee"
                defaultValue={settings.data.upi_payee}
              />
              <Field
                label="Remind when patients ahead ≤"
                name="reminder_ahead"
                type="number"
                min="1"
                max="20"
                required
                defaultValue={settings.data.reminder_ahead}
              />
              <Field
                label="Fallback consultation duration (minutes)"
                name="average_visit_minutes"
                type="number"
                min="1"
                max="120"
                required
                defaultValue={settings.data.average_visit_minutes}
              />
              <Field
                label="Verified doctor buyer discount (%)"
                name="discount"
                type="number"
                step="0.01"
                min="0"
                max="50"
                required
                defaultValue={Number(settings.data.doctor_discount_bps) / 100}
              />
            </div>
            <Field label="About the clinic">
              <textarea
                name="about_text"
                rows={6}
                defaultValue={settings.data.about_text}
              />
            </Field>
            <p className="muted">
              QR codes are generated from your UPI ID. Patient-submitted
              references always require staff verification.
            </p>
            <Button busy={a.busy}>Save shared settings</Button>
          </form>
        </div>
      )}
      {["partners", "refreshments"].includes(tab) && (
        <div className="panel">
          <div className="panel-heading">
            <h3>{label(tab)}</h3>
            <Button onClick={() => setEditor({ type: tab, record: null })}>
              <Plus size={15} />
              Add {tab === "partners" ? "partner" : "product"}
            </Button>
          </div>
          <Table
            rows={info.data?.[tab] || []}
            columns={
              tab === "partners"
                ? [
                    { title: "Name", key: "name" },
                    { title: "Contact", key: "contact_name" },
                    { title: "Phone", key: "phone" },
                    { title: "Registration", key: "registration_no" },
                    {
                      title: "Active",
                      render: (r) => (r.active ? "Yes" : "No"),
                    },
                    {
                      title: "",
                      render: (r) => (
                        <Button
                          variant="text"
                          onClick={() => setEditor({ type: tab, record: r })}
                        >
                          Edit
                        </Button>
                      ),
                    },
                  ]
                : [
                    { title: "Product", key: "name" },
                    { title: "Price", render: (r) => money(r.price_paise) },
                    { title: "Stock", key: "stock" },
                    {
                      title: "Active",
                      render: (r) => (r.active ? "Yes" : "No"),
                    },
                    {
                      title: "",
                      render: (r) => (
                        <Button
                          variant="text"
                          onClick={() => setEditor({ type: tab, record: r })}
                        >
                          Edit
                        </Button>
                      ),
                    },
                  ]
            }
          />
        </div>
      )}
      {tab === "collections" && (
        <div className="panel">
          <h3>Publish a home collection window</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await a.run(
                () =>
                  api("/ops/collection-slots", {
                    method: "POST",
                    body: {
                      starts_at:
                        f.get("date") + "T" + f.get("start") + ":00+05:30",
                      ends_at: f.get("date") + "T" + f.get("end") + ":00+05:30",
                      capacity: Number(f.get("capacity")),
                    },
                  }),
                "Collection availability published",
              );
            }}
          >
            <div className="form-grid">
              <Field
                label="Date (IST)"
                name="date"
                type="date"
                min={today()}
                required
              />
              <Field
                label="Capacity"
                name="capacity"
                type="number"
                min="1"
                max="100"
                required
              />
              <Field label="Starts (IST)" name="start" type="time" required />
              <Field label="Ends (IST)" name="end" type="time" required />
            </div>
            <Button busy={a.busy}>Add collection window</Button>
          </form>
          <Table
            rows={info.data?.collection_slots || []}
            columns={[
              { title: "Date", render: (r) => dateOnly(r.starts_at) },
              {
                title: "Time",
                render: (r) => time(r.starts_at) + "–" + time(r.ends_at),
              },
              { title: "Capacity", key: "capacity" },
            ]}
          />
        </div>
      )}
      {tab === "prices" && (
        <div className="panel">
          <h3>Partner test pricing</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await a.run(
                () =>
                  api("/ops/partner-prices", {
                    method: "POST",
                    body: {
                      partner_id: Number(f.get("partner")),
                      test_id: Number(f.get("test")),
                      price_paise: paise(f.get("price")),
                    },
                  }),
                "Partner price saved",
              );
            }}
          >
            <div className="form-grid">
              <Select
                label="Partner laboratory"
                name="partner"
                items={info.data?.partners || []}
              />
              <Select label="Test" name="test" items={catalog.tests} />
              <Field
                label="Agreed inbound price (₹)"
                name="price"
                type="number"
                step="0.01"
                min="0"
                required
              />
            </div>
            <Button busy={a.busy}>Save price</Button>
          </form>
          <Table
            rows={info.data?.partner_prices || []}
            rowKey="test_id"
            columns={[
              { title: "Partner", key: "partner_name" },
              { title: "Test", key: "test_name" },
              { title: "Agreed price", render: (r) => money(r.price_paise) },
            ]}
          />
        </div>
      )}
      {tab === "notifications" && (
        <div className="panel">
          <div className="info-box">
            {notifications.data?.configured
              ? "WhatsApp credentials configured. Review individual delivery status below."
              : "WhatsApp credentials have not been configured. Messages are not being sent."}
          </div>
          <Table
            rows={notifications.data?.rows || []}
            columns={[
              { title: "Patient", key: "patient_name" },
              { title: "Update", render: (r) => label(r.event) },
              { title: "Status", render: (r) => <Status value={r.status} /> },
              { title: "Attempts", key: "attempts" },
              { title: "Provider code", key: "error_code" },
              {
                title: "Queued",
                render: (r) =>
                  dateOnly(r.created_at) + " " + time(r.created_at),
              },
              {
                title: "Action",
                render: (r) =>
                  ["failed", "blocked"].includes(r.status) && (
                    <Button
                      variant="text"
                      onClick={() =>
                        a.run(
                          () =>
                            api("/ops/notifications/" + r.id + "/retry", {
                              method: "POST",
                            }),
                          "Notification queued for retry",
                        )
                      }
                    >
                      Retry
                    </Button>
                  ),
              },
            ]}
          />
        </div>
      )}
      {editor && (
        <OpsCatalogEditor
          editor={editor}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            refresh();
            notify(message);
          }}
        />
      )}
    </>
  );
}
function OpsCatalogEditor({ editor, onClose, onSaved }) {
  const a = useActions();
  const isProduct = editor.type === "refreshments";
  return (
    <Modal
      title={
        isProduct
          ? editor.record
            ? "Edit product"
            : "Add product"
          : editor.record
            ? "Edit lab partner"
            : "Add lab partner"
      }
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (a.busy) return;
          const f = new FormData(e.currentTarget),
            body = {};
          for (const [k, , kind] of setupFields[editor.type])
            body[k] =
              kind === "checkbox"
                ? f.get(k) === "on"
                : kind === "money"
                  ? paise(f.get(k))
                  : kind === "number"
                    ? Number(f.get(k))
                    : f.get(k) || "";
          const ok = await a.run(async () => {
            if (isProduct && editor.record)
              body.expected_stock = Number(editor.record.stock);
            const imageData = await readCatalogImage(f);
            if (imageData !== undefined) body.image_data = imageData;
            if (
              isProduct &&
              (!editor.record || editor.record.image_url) &&
              !imageData &&
              !body.image_url
            )
              throw new Error("Add a product image before saving.");
            return api(
              "/ops/catalog/" +
                editor.type +
                (editor.record ? "/" + editor.record.id : ""),
              { method: editor.record ? "PUT" : "POST", body },
            );
          }, "Catalog updated");
          if (ok) {
            onSaved(isProduct ? "Product saved" : "Lab partner saved");
            onClose();
          }
        }}
      >
        {setupFields[editor.type].map(([key, title, kind]) =>
          key === "image_url" ? (
            <CatalogImageField
              key={key}
              initialUrl={editor.record?.image_url}
              busy={a.busy}
              required={
                isProduct &&
                (!editor.record || Boolean(editor.record.image_url))
              }
            />
          ) : kind === "checkbox" ? (
            <label key={key} className="checkbox">
              <input
                type="checkbox"
                name={key}
                defaultChecked={editor.record?.[key] ?? true}
              />
              {title}
            </label>
          ) : (
            <Field
              key={key}
              label={title}
              name={key}
              type={["money", "number"].includes(kind) ? "number" : "text"}
              min="0"
              step={kind === "money" ? "0.01" : "1"}
              required={["name", "phone", "stock", "price_paise"].includes(key)}
              defaultValue={
                kind === "money"
                  ? Number(editor.record?.[key] || 0) / 100
                  : (editor.record?.[key] ?? (key === "reorder_level" ? 5 : ""))
              }
            />
          ),
        )}
        <ErrorBox error={a.err} />
        <Button busy={a.busy}>Save</Button>
      </form>
    </Modal>
  );
}
