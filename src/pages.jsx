import { LabInventory, hasLabInventory } from "./LabInventory";
import { Sales } from "./Commerce";
import { canUsePage } from "./PageAccess";
import PieChart from "./components/PieChart";
import { CatalogThumbnail } from "./components/CatalogThumbnail";
import { PurchaseForm } from "./OpsPages";
import React, { useState, useEffect } from "react";
import {
  CalendarDays,
  Users,
  IndianRupee,
  FlaskConical,
  Package,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Download,
  Clock,
  Activity,
  ShieldCheck,
  RefreshCw,
  ChevronRight,
  Check,
  Search,
  Stethoscope,
} from "lucide-react";
import { api, money, dateOnly, time, today, label, download } from "./api";
import {
  Button,
  Field,
  Status,
  Empty,
  Loading,
  ErrorBox,
  SearchBox,
  PageHead,
  Table,
  useLoad,
  Stat,
  Details,
  Modal,
} from "./components/ui";
import { CatalogForm, UserForm } from "./components/AdminForms";
import {
  PatientForm,
  PatientRecord,
  ResolveAppointment,
} from "./components/PatientForms";
import {
  NewAppointment,
  AvailabilityForm,
} from "./components/AppointmentForms";
import {
  Encounter,
  LabOrderForm,
  LabDetail,
  RehabForm,
} from "./components/ClinicalForms";
import {
  PharmacySale,
  InvoiceDetail,
  AdjustStock,
} from "./components/FinanceForms";
export function Dashboard({ user, version, navigate, owner }) {
  const { data, error, loading } = useLoad("/dashboard", version);
  const { data: analytics } = useLoad(
    owner ? "/admin/analytics" : null,
    version,
  );
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const clinical = ["doctor", "physio"].includes(user.role);
  return (
    <>
      <PageHead
        eyebrow={owner ? "OWNER OVERVIEW" : "YOUR WORKSPACE"}
        title={owner ? "Clinic overview" : `Hello, ${user.name.split(",")[0]}.`}
        description={new Date().toLocaleDateString("en-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        })}
        action={
          <Button
            onClick={() =>
              navigate(
                owner
                  ? "reports"
                  : [
                        "pharmacy",
                        "inventory",
                        "lab",
                        "lab_manager",
                        "accountant",
                      ].includes(user.role)
                    ? {
                        pharmacy: "pharmacy",
                        inventory: "inventory",
                        lab: "lab",
                        lab_manager: "lab",
                        accountant: "billing",
                      }[user.role]
                    : "appointments",
              )
            }
          >
            <ArrowUpRight size={17} />
            {owner
              ? "View reports"
              : [
                    "pharmacy",
                    "inventory",
                    "lab",
                    "lab_manager",
                    "accountant",
                  ].includes(user.role)
                ? "Open worklist"
                : "Open appointments"}
          </Button>
        }
      />
      <div className="stat-grid">
        {data.appointments && (
          <Stat
            title="Today’s appointments"
            value={data.appointments.length}
            detail={`${data.queue || 0} patients in the queue`}
            icon={CalendarDays}
            tone="featured"
          />
        )}
        {data.patient_count !== undefined && (
          <Stat
            title="Registered patients"
            value={data.patient_count}
            detail="All clinic patient records"
            icon={Users}
          />
        )}
        {data.revenue !== undefined && (
          <Stat
            title="Today’s collections"
            value={money(data.revenue)}
            detail="Received payments less refunds"
            icon={IndianRupee}
            tone={data.appointments ? "" : "featured"}
          />
        )}
        {data.requests !== undefined && (
          <Stat
            title="Awaiting confirmation"
            value={data.requests}
            detail="Online appointment requests"
            icon={Clock}
          />
        )}
        {data.lab_pending !== undefined && !data.requests && (
          <Stat
            title="Lab orders in progress"
            value={data.lab_pending}
            detail="Awaiting report release"
            icon={FlaskConical}
          />
        )}
        {data.low_stock && !data.patient_count && (
          <Stat
            title="Stock items to review"
            value={data.low_stock.length}
            detail="At or below reorder level"
            icon={Package}
          />
        )}
        {data.outstanding !== undefined && !owner && (
          <Stat
            title="Outstanding payments"
            value={money(data.outstanding)}
            detail="Department invoice balances"
            icon={IndianRupee}
          />
        )}
      </div>
      {owner && analytics && (
        <div className="dashboard-grid">
          <section className="panel">
            <div className="panel-head">
              <div>
                <span className="eyebrow">CLINIC PERFORMANCE</span>
                <h3>Collections over time</h3>
              </div>
              <span className="muted">Last 30 days</span>
            </div>
            <div className="chart-total">
              {money(
                (analytics.revenue || []).reduce(
                  (s, r) => s + Number(r.revenue_paise),
                  0,
                ),
              )}
              <small>net collected</small>
            </div>
            <RevenueChart points={analytics.trend || []} />
          </section>
          <section className="panel department-panel">
            <div className="panel-head">
              <h3>Collections by department</h3>
              <Activity size={19} />
            </div>
            {["consultation", "lab", "pharmacy", "physio"].map((kind, i) => {
              const v = Number(
                  analytics.revenue?.find((r) => r.kind === kind)
                    ?.revenue_paise || 0,
                ),
                total =
                  analytics.revenue?.reduce(
                    (s, r) => s + Math.max(Number(r.revenue_paise), 0),
                    0,
                  ) || 1;
              return (
                <div className="department-row" key={kind}>
                  <div>
                    <span className={"department-icon tone-" + i}>
                      {React.createElement(
                        [Stethoscope, FlaskConical, Package, Activity][i],
                        { size: 18 },
                      )}
                    </span>
                    <strong>{label(kind)}</strong>
                    <b>{money(v)}</b>
                  </div>
                  <div className="progress">
                    <span
                      style={{
                        width: (Math.max(0, v) / total) * 100 + "%",
                        background: [
                          "#3a537c",
                          "#96a4d7",
                          "#f5b69e",
                          "#637db4",
                        ][i],
                      }}
                    />
                  </div>
                </div>
              );
            })}
            <button className="link-button" onClick={() => navigate("reports")}>
              Explore financial reports <ArrowRight size={16} />
            </button>
          </section>
        </div>
      )}
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">
                {clinical ? "YOUR CONSULTATIONS" : "TODAY AT MAHAVEER"}
              </span>
              <h3>
                {data.appointments
                  ? "Appointment schedule"
                  : "Your next actions"}
              </h3>
            </div>
            {data.appointments && (
              <Button variant="text" onClick={() => navigate("appointments")}>
                View all <ArrowRight size={15} />
              </Button>
            )}
          </div>
          {data.appointments ? (
            <Table
              rows={data.appointments.slice(0, 7)}
              columns={[
                {
                  title: "Patient",
                  render: (r) => (
                    <div className="cell-person">
                      <span className="avatar">{r.patient_name[0]}</span>
                      <div>
                        <strong>{r.patient_name}</strong>
                        <small>{r.appointment_no}</small>
                      </div>
                    </div>
                  ),
                },
                { title: "Time", render: (r) => time(r.starts_at) },
                { title: "Clinician", key: "doctor_name" },
                { title: "Status", render: (r) => <Status value={r.status} /> },
              ]}
            />
          ) : (
            <div className="quick-actions">
              {(user.role === "pharmacy"
                ? [
                    ["pharmacy", "Open prescriptions"],
                    ["inventory", "Review inventory"],
                    ["billing", "Collect payments"],
                  ]
                : ["lab", "lab_manager"].includes(user.role)
                  ? [
                      ["lab", "Open lab worklist"],
                      ["billing", "Lab invoices"],
                    ]
                  : user.role === "inventory"
                    ? [["inventory", "Receive or adjust stock"]]
                    : [
                        ["billing", "Outstanding invoices"],
                        ["reports", "Collections report"],
                      ]
              ).map(([p, t]) => (
                <button onClick={() => navigate(p)} key={p}>
                  {t}
                  <ArrowUpRight size={19} />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="panel attention-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">KEEP CARE MOVING</span>
              <h3>Needs your attention</h3>
            </div>
            <span className="attention-dot" />
          </div>
          {data.requests > 0 && (
            <button
              onClick={() => navigate("appointments")}
              className="attention-item"
            >
              <span className="attention-icon">
                <CalendarDays size={20} />
              </span>
              <div>
                <strong>{data.requests} booking requests</strong>
                <p>Verify patient details and confirm visits.</p>
              </div>
              <ChevronRight size={17} />
            </button>
          )}
          {data.lab_pending > 0 && (
            <button onClick={() => navigate("lab")} className="attention-item">
              <span className="attention-icon yellow">
                <FlaskConical size={20} />
              </span>
              <div>
                <strong>{data.lab_pending} lab orders in progress</strong>
                <p>Track samples through report release.</p>
              </div>
              <ChevronRight size={17} />
            </button>
          )}
          {data.low_stock?.length > 0 && (
            <button
              onClick={() => navigate("inventory")}
              className="attention-item"
            >
              <span className="attention-icon orange">
                <Package size={20} />
              </span>
              <div>
                <strong>{data.low_stock.length} items low on stock</strong>
                <p>Review quantities and receive new batches.</p>
              </div>
              <ChevronRight size={17} />
            </button>
          )}
          {data.service_requests > 0 && (
            <button
              onClick={() => navigate("requests")}
              className="attention-item"
            >
              <span className="attention-icon">
                <PhoneIcon />
              </span>
              <div>
                <strong>{data.service_requests} patient enquiries</strong>
                <p>Follow up on website requests.</p>
              </div>
              <ChevronRight size={17} />
            </button>
          )}
          <div className="care-note">
            <ShieldCheck size={27} />
            <h4>One patient. One care history.</h4>
            <p>Search an existing patient before registering a new visit.</p>
          </div>
        </section>
      </div>
    </>
  );
}
function PhoneIcon() {
  return <Users size={20} />;
}
function RevenueChart({ points }) {
  const max = Math.max(1, ...points.map((p) => Number(p.amount_paise)));
  return (
    <div className="bar-chart" aria-label="Daily net collections">
      <div className="chart-grid-lines">
        <span />
        <span />
        <span />
      </div>
      {points.length ? (
        points.slice(-30).map((p, i) => (
          <div className="chart-column" key={String(p.day)}>
            <div
              title={dateOnly(p.day) + ": " + money(p.amount_paise)}
              style={{
                height:
                  Math.max(3, (Number(p.amount_paise) / max) * 150) + "px",
              }}
              className={i === points.length - 1 ? "last" : ""}
            />
            <span>
              {new Date(p.day).toLocaleDateString("en-IN", {
                day: "numeric",
                timeZone: "Asia/Kolkata",
              })}
            </span>
          </div>
        ))
      ) : (
        <Empty title="No collections in this period" />
      )}
    </div>
  );
}
export function Patients({
  user,
  catalog,
  version,
  notify,
  refresh,
  openInvoice,
}) {
  const [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [form, setForm] = useState(null),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error, loading } = useLoad(
    "/patients?q=" + encodeURIComponent(search) + "&page=" + page,
    version,
  );
  const saved = () => {
    refresh();
    notify("Patient details saved");
  };
  return (
    <>
      <PageHead
        title="Patients"
        description="Find a returning patient before creating a new record."
        action={
          ["owner", "receptionist"].includes(user.role) && (
            <Button write onClick={() => setForm({})}>
              <Plus size={17} /> Register patient
            </Button>
          )
        }
      />
      <div className="panel patient-search-workspace">
        <div className="patient-search-intro">
          <div>
            <span className="patient-search-eyebrow">PATIENT DIRECTORY</span>
            <h2>Find the right patient, faster.</h2>
            <p>
              Search records by patient name, phone number or patient ID.
              Results update as you type.
            </p>
          </div>
          <span className="patient-search-count">
            {data?.total || 0} matching records
          </span>
        </div>
        <div className="toolbar patient-search-toolbar">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Type a name, phone number, or patient ID…"
          />
          {q && (
            <button
              type="button"
              className="patient-search-clear"
              onClick={() => setQ("")}
            >
              Clear search
            </button>
          )}
        </div>
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : (
          <Table
            rows={data?.rows || []}
            columns={[
              {
                title: "Patient",
                render: (p) => (
                  <div className="cell-person">
                    <span className="avatar">{p.name[0]}</span>
                    <div>
                      <strong>{p.name}</strong>
                      <small>{p.patient_no}</small>
                    </div>
                  </div>
                ),
              },
              { title: "Phone", key: "phone" },
              {
                title: "Date of birth",
                render: (p) => dateOnly(p.date_of_birth),
              },
              { title: "Category", key: "category" },
              {
                title: "",
                render: (p) => (
                  <Button variant="text" onClick={() => setSelected(p.id)}>
                    Open history <ArrowUpRight size={16} />
                  </Button>
                ),
              },
            ]}
          />
        )}
        <div className="pagination">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>Page {page}</span>
          <Button
            variant="secondary"
            disabled={page * 30 >= (data?.total || 0)}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
      {form && (
        <PatientForm
          patient={form.id ? form : null}
          catalog={catalog}
          onClose={() => setForm(null)}
          onSaved={saved}
        />
      )}
      {selected && (
        <PatientRecord
          id={selected}
          user={user}
          onClose={() => setSelected(null)}
          onInvoice={openInvoice}
          onEdit={(p) => {
            setSelected(null);
            setForm(p);
          }}
        />
      )}
    </>
  );
}
export function Appointments({
  user,
  catalog,
  version,
  notify,
  refresh,
  openInvoice,
}) {
  const [day, setDay] = useState(today()),
    [status, setStatus] = useState(""),
    [form, setForm] = useState(false),
    [resolve, setResolve] = useState(null),
    [encounter, setEncounter] = useState(null),
    [busy, setBusy] = useState(null),
    [err, setErr] = useState("");
  const { data, error, loading } = useLoad(
    `/appointments?${day ? "date=" + day + "&" : ""}${status ? "status=" + status : ""}`,
    version,
  );
  const clinical = ["doctor", "physio"].includes(user.role),
    reception = ["owner", "receptionist"].includes(user.role);
  async function change(a, status) {
    setBusy(a.id);
    setErr("");
    try {
      await api("/appointments/" + a.id, { method: "PATCH", body: { status } });
      refresh();
      notify("Appointment updated");
      if (status === "in_consultation") setEncounter({ ...a, status });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  }
  async function bill(a) {
    try {
      const i = await api("/invoices/consultation", {
        method: "POST",
        body: { appointment_id: Number(a.id) },
      });
      refresh();
      openInvoice(i.id);
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <>
      <PageHead
        title={clinical ? "My consultations" : "Appointments"}
        description="Online requests and reception bookings, in one schedule."
        action={
          reception && (
            <Button write onClick={() => setForm(true)}>
              <Plus size={17} /> New appointment
            </Button>
          )
        }
      />
      <div className="panel">
        <div className="toolbar">
          <Field
            label="Date (IST)"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
          <Field label="Status">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                if (e.target.value === "requested") setDay("");
              }}
            >
              <option value="">All statuses</option>
              {[
                "requested",
                "confirmed",
                "arrived",
                "in_consultation",
                "completed",
                "cancelled",
                "no_show",
              ].map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </Field>
          <Button
            variant="text"
            onClick={() => {
              setDay("");
              setStatus("");
            }}
          >
            Show all dates
          </Button>
        </div>
        <ErrorBox error={error || err} />
        {loading ? (
          <Loading />
        ) : (
          <Table
            rows={data || []}
            columns={[
              {
                title: "Patient",
                render: (a) => (
                  <div>
                    <strong>{a.patient_name}</strong>
                    <small>
                      {a.patient_no || "Needs registration"} ·{" "}
                      {a.appointment_no}
                    </small>
                  </div>
                ),
              },
              {
                title: "Visit",
                render: (a) => (
                  <div>
                    {dateOnly(a.starts_at)}
                    <small>{time(a.starts_at)} IST</small>
                  </div>
                ),
              },
              { title: "Clinician", key: "doctor_name" },
              {
                title: "Source",
                render: (a) => (
                  <span className={"source " + a.source}>
                    {label(a.source)}
                  </span>
                ),
              },
              { title: "Status", render: (a) => <Status value={a.status} /> },
              {
                title: "Actions",
                render: (a) => (
                  <div className="row-actions">
                    {reception && a.status === "requested" && (
                      <Button write variant="small" onClick={() => bill(a)}>
                        Collect payment
                      </Button>
                    )}
                    {reception && a.status === "confirmed" && (
                      <Button
                        write
                        variant="small"
                        busy={busy === a.id}
                        onClick={() => change(a, "arrived")}
                      >
                        Check in
                      </Button>
                    )}
                    {clinical && a.status === "arrived" && (
                      <Button
                        write
                        variant="small"
                        onClick={() => change(a, "in_consultation")}
                      >
                        Start visit
                      </Button>
                    )}
                    {clinical && a.status === "in_consultation" && (
                      <Button
                        write
                        variant="small"
                        onClick={() => setEncounter(a)}
                      >
                        Consultation
                      </Button>
                    )}
                    {reception &&
                      a.patient_id &&
                      !["requested", "cancelled", "no_show"].includes(
                        a.status,
                      ) && (
                        <Button
                          variant="text"
                          onClick={() => openInvoice(a.invoice_id)}
                          disabled={!a.invoice_id}
                        >
                          View bill
                        </Button>
                      )}
                    {reception &&
                      ["requested", "confirmed", "arrived"].includes(
                        a.status,
                      ) && (
                        <Button
                          variant="text danger"
                          onClick={() => {
                            if (
                              confirm(
                                "Cancel this appointment? The slot will become available again.",
                              )
                            )
                              change(a, "cancelled");
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    {reception &&
                      a.status === "confirmed" &&
                      new Date(a.starts_at) < new Date() && (
                        <Button
                          write
                          variant="text"
                          onClick={() => change(a, "no_show")}
                        >
                          No show
                        </Button>
                      )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>
      {form && (
        <NewAppointment
          catalog={catalog}
          onClose={() => setForm(false)}
          onSaved={(a) => {
            refresh();
            notify("Appointment reserved. Record payment to issue the token.");
            if (a?.invoice_id) openInvoice(a.invoice_id);
          }}
        />
      )}
      {resolve && (
        <ResolveAppointment
          appointment={resolve}
          catalog={catalog}
          onClose={() => setResolve(null)}
          onSaved={refresh}
        />
      )}
      {encounter && (
        <Encounter
          appointment={encounter}
          catalog={catalog}
          onClose={() => setEncounter(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
    </>
  );
}
export function Doctors({ user, catalog, version, refresh, notify }) {
  const [selected, setSelected] = useState(null),
    [editor, setEditor] = useState(null),
    [add, setAdd] = useState(null),
    [error, setError] = useState("");
  const { data: staff } = useLoad(
    user.role === "owner" ? "/admin/users" : null,
    version,
  );
  const mine = ["doctor", "physio"].includes(user.role);
  const rows = catalog.doctors.filter(
    (d) => !mine || Number(d.user_id) === Number(user.id),
  );
  const { data: slots, loading } = useLoad(
    selected || rows[0]
      ? "/slots?doctor_id=" + (selected?.id || rows[0]?.id)
      : null,
    version,
  );
  const d = rows.find((row) => row.id === selected?.id) || rows[0];
  async function block(s) {
    try {
      await api("/slots/" + s.id, {
        method: "PATCH",
        body: { available: !s.available },
      });
      refresh();
      notify("Availability updated");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <PageHead
        title={mine ? "My availability" : "Doctors & availability"}
        description="Doctor profiles, qualifications and appointment schedules."
        action={
          user.role === "owner" && (
            <Button onClick={() => setEditor({})}>
              <Plus size={16} /> Add doctor
            </Button>
          )
        }
      />
      <div className="doctor-directory">
        {rows.map((d) => (
          <button
            className={
              "doctor-mini " +
              (Number(selected?.id || rows[0]?.id) === Number(d.id)
                ? "selected"
                : "")
            }
            key={d.id}
            onClick={() => setSelected(d)}
          >
            {d.image_url ? (
              <CatalogThumbnail
                src={d.image_url}
                name={d.name}
                className="doctor-thumbnail"
              />
            ) : (
              <span className="avatar large">
                {d.name.replace("Dr. ", "")[0]}
              </span>
            )}
            <h3>{d.name}</h3>
            <p>{d.specialization}</p>
            <small>{d.qualification}</small>
            <div>{money(d.consultation_fee_paise)} / visit</div>
          </button>
        ))}
      </div>
      {d && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>{d.name}</h3>
              <p>
                {d.registration_no
                  ? `Registration: ${d.registration_no}`
                  : "Professional registration not added"}{" "}
                · {d.experience_years} years
              </p>
              {d.referred_by && <p>Introduced by {d.referred_by}</p>}
            </div>
            <div className="row-actions">
              {user.role === "owner" && (
                <Button variant="secondary small" onClick={() => setEditor(d)}>
                  Edit profile
                </Button>
              )}
              <Button write onClick={() => setAdd(d)}>
                <Plus size={17} /> Add availability
              </Button>
            </div>
          </div>
          <ErrorBox error={error} />
          {loading ? (
            <Loading />
          ) : (
            <Table
              rows={slots || []}
              columns={[
                { title: "Date", render: (s) => dateOnly(s.starts_at) },
                {
                  title: "Time (IST)",
                  render: (s) => time(s.starts_at) + " to " + time(s.ends_at),
                },
                {
                  title: "Status",
                  render: (s) => (
                    <Status
                      value={
                        s.appointment_id
                          ? "booked"
                          : s.available
                            ? "available"
                            : "blocked"
                      }
                    />
                  ),
                },
                {
                  title: "",
                  render: (s) =>
                    !s.appointment_id &&
                    new Date(s.starts_at) > new Date() && (
                      <Button write variant="text" onClick={() => block(s)}>
                        {s.available ? "Block slot" : "Reopen slot"}
                      </Button>
                    ),
                },
              ]}
            />
          )}
        </section>
      )}
      {editor && (
        <CatalogForm
          type="doctors"
          record={editor.id ? editor : null}
          catalog={catalog}
          users={staff || []}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            refresh();
            notify(message);
          }}
        />
      )}
      {add && (
        <AvailabilityForm
          doctor={add}
          onClose={() => setAdd(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
    </>
  );
}
export function Labs({ user, catalog, version, refresh, notify, openInvoice }) {
  const { data, error, loading } = useLoad("/lab-orders", version),
    [q, search] = useState(""),
    [mode, filter] = useState(""),
    [tab, switchTab] = useState("orders"),
    [inventoryPanel, setInventoryPanel] = useState(null),
    [status, setStatus] = useState(""),
    [newOrder, setNewOrder] = useState(false),
    [selected, setSelected] = useState(null);
  const canBill =
    canUsePage(user, "billing", "read") &&
    ["owner", "lab", "lab_manager"].includes(user.role);
  const inventoryAllowed = hasLabInventory(user);
  const inventoryOpen = tab === "inventory" && inventoryAllowed;
  function changeLabTab(next) {
    setInventoryPanel(null);
    switchTab(next);
  }
  const matches = (data || []).filter(
    (r) =>
      (!mode || r.collection_mode === mode) &&
      [
        r.patient_name,
        r.patient_no,
        r.phone,
        r.sample_code,
        ...r.items.map((t) => t.name + " " + t.package_name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <PageHead
        title="Laboratory"

        action={
          inventoryOpen ? (
            <Button
              write
              onClick={() => setInventoryPanel({ type: "edit", row: null })}
            >
              <Plus size={17} /> Add test or checkup
            </Button>
          ) : (
            <Button write onClick={() => setNewOrder(true)}>
              <Plus size={17} /> New lab order
            </Button>
          )
        }
      />
      {(canBill || inventoryAllowed) && (
        <div
          className="tabs desk-tabs li-tabs"
          role="group"
          aria-label="Laboratory sections"
        >
          {[
            ["orders", "Lab orders"],
            ...(inventoryAllowed ? [["inventory", "Lab inventory"]] : []),
            ...(canBill ? [["billing", "Billing history"]] : []),
          ].map(([key, name]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              aria-pressed={tab === key}
              onClick={() => changeLabTab(key)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {inventoryOpen ? (
        <LabInventory
          user={user}
          version={version}
          refresh={refresh}
          notify={notify}
          view={inventoryPanel}
          show={setInventoryPanel}
        />
      ) : tab === "billing" && canBill ? (
        <Sales
          user={user}
          version={version}
          openInvoice={openInvoice}
          kind="lab"
        />
      ) : (
        <>
          <div className="desk-tools">
            <SearchBox
              compact
              value={q}
              onChange={search}
              placeholder="Sample ID, patient, phone or test"
            />
            <select
              aria-label="Collection type"
              value={mode}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All collections</option>
              <option value="home">Home</option>
              <option value="clinic">Clinic</option>
            </select>
            <small>Latest 200 orders</small>
          </div>
          <div className="lab-counters">
            {[
              "ordered",
              "collected",
              "processing",
              "awaiting_review",
              "released",
            ].map((s) => (
              <button
                key={s}
                className={status === s ? "active" : ""}
                onClick={() => setStatus(status === s ? "" : s)}
              >
                <span>{matches.filter((r) => r.status === s).length}</span>
                {label(s)}
              </button>
            ))}
          </div>
          <div className="panel">
            <ErrorBox error={error} />
            {loading ? (
              <Loading />
            ) : (
              <Table
                rows={matches.filter((r) => !status || r.status === status)}
                columns={[
                  {
                    title: "Sample / order",
                    render: (r) => (
                      <div>
                        <strong>{r.sample_code}</strong>
                        <small>{dateOnly(r.created_at)}</small>
                      </div>
                    ),
                  },
                  {
                    title: "Patient",
                    render: (r) => (
                      <div>
                        {r.patient_name}
                        <small>{r.patient_no}</small>
                      </div>
                    ),
                  },
                  {
                    title: "Tests",
                    render: (r) => (
                      <>
                        {[
                          ...new Set(
                            r.items.map((i) => i.package_name || i.name),
                          ),
                        ].join(", ")}
                        <small>
                          {r.items.length} tests · {label(r.collection_mode)}{" "}
                          {r.collection_at &&
                            dateOnly(r.collection_at) +
                              " " +
                              time(r.collection_at)}
                        </small>
                      </>
                    ),
                  },
                  {
                    title: "Bill",
                    render: (r) =>
                      canBill && r.invoice_id ? (
                        <Button
                          variant="text"
                          onClick={() => openInvoice(r.invoice_id)}
                        >
                          {+r.balance_paise
                            ? money(r.balance_paise) + " due"
                            : "Paid"}
                        </Button>
                      ) : (
                        "—"
                      ),
                  },
                  {
                    title: "Referred by",
                    render: (r) =>
                      r.doctor_name ||
                      r.external_doctor ||
                      r.referrer_name ||
                      "Self / direct",
                  },
                  {
                    title: "Status",
                    render: (r) => <Status value={r.status} />,
                  },
                  {
                    title: "",
                    render: (r) => (
                      <Button variant="text" onClick={() => setSelected(r)}>
                        Open order <ArrowUpRight size={16} />
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </div>
        </>
      )}
      {newOrder && (
        <LabOrderForm
          catalog={catalog}
          onClose={() => setNewOrder(false)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
      {selected && (
        <LabDetail
          order={selected}
          user={user}
          onClose={() => setSelected(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
    </>
  );
}
export function Pharmacy({
  user,
  catalog,
  version,
  refresh,
  notify,
  openInvoice,
}) {
  const { data, error, loading } = useLoad("/prescriptions", version),
    [history, toggle] = useState(false),
    [sale, setSale] = useState(null),
    [q, setQ] = useState("");
  const results = (data || []).filter((record) =>
    [
      record.patient_name,
      record.doctor_name,
      record.patient_no,
      ...(record.items || []).map((item) => item.name),
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    ),
  );
  const canDispense = ["owner", "pharmacy"].includes(user.role);
  return (
    <>
      <PageHead
        title={canDispense ? "Pharmacy" : "Prescriptions"}
        description="Prescriptions, medicine quantities and the referring clinician."
        action={
          canDispense && (
            <Button write onClick={() => setSale({})}>
              <Plus size={17} /> New OTC sale
            </Button>
          )
        }
      />
      {canDispense && canUsePage(user, "billing", "read") && (
        <div className="tabs desk-tabs">
          <button
            className={!history ? "active" : ""}
            onClick={() => toggle(false)}
          >
            Prescriptions
          </button>
          <button
            className={history ? "active" : ""}
            onClick={() => toggle(true)}
          >
            Sales history
          </button>
        </div>
      )}
      {history ? (
        <Sales
          user={user}
          version={version}
          openInvoice={openInvoice}
          kind="pharmacy"
        />
      ) : (
        <div className="panel">
          <div className="toolbar catalog-toolbar">
            <SearchBox
              compact
              value={q}
              onChange={setQ}
              placeholder="Search patient, prescriber or medicine"
            />
            {!loading && (
              <small className="search-result-count">
                {results.length}{" "}
                {results.length === 1 ? "prescription" : "prescriptions"}
              </small>
            )}
          </div>
          <ErrorBox error={error} />
          {loading ? (
            <Loading />
          ) : (
            <div className="rx-list">
              {results.map((r) => (
                <article className="rx-card" key={r.id}>
                  <div className="row-between">
                    <div>
                      <span className="eyebrow">PRESCRIPTION #{r.id}</span>
                      <h3>{r.patient_name}</h3>
                      <p>
                        {r.patient_no} · {r.doctor_name} ·{" "}
                        {dateOnly(r.created_at)}
                      </p>
                    </div>
                    <Status
                      value={
                        r.items.every(
                          (i) =>
                            Number(i.quantity) === Number(i.dispensed_quantity),
                        )
                          ? "dispensed"
                          : "pending"
                      }
                    />
                  </div>
                  <Table
                    rows={r.items}
                    columns={[
                      { title: "Medicine", key: "name" },
                      { title: "Dosage", key: "dosage" },
                      { title: "Frequency", key: "frequency" },
                      { title: "Duration", key: "duration" },
                      { title: "Instructions", key: "instructions" },
                      {
                        title: "Dispensed / prescribed",
                        render: (i) =>
                          `${i.dispensed_quantity} / ${i.quantity}`,
                      },
                    ]}
                  />
                  <p>{r.notes}</p>
                  {canDispense &&
                    r.items.some(
                      (i) => Number(i.quantity) > Number(i.dispensed_quantity),
                    ) && (
                      <div className="form-actions">
                        <Button write onClick={() => setSale(r)}>
                          Dispense medicines <ArrowRight size={17} />
                        </Button>
                      </div>
                    )}
                </article>
              ))}
              {!results.length && (
                <Empty
                  title={
                    q.trim()
                      ? "No matching prescriptions"
                      : "No prescriptions yet"
                  }
                  text={
                    q.trim()
                      ? "Try a different patient, prescriber or medicine."
                      : "Prescriptions issued by clinicians will appear here."
                  }
                />
              )}
            </div>
          )}
        </div>
      )}
      {sale && (
        <PharmacySale
          owner={user.role === "owner"}
          catalog={catalog}
          prescription={sale.id ? sale : null}
          onClose={() => setSale(null)}
          onSaved={(i) => {
            refresh();
            notify("Medicines dispensed and invoice created");
            openInvoice(i.id);
          }}
        />
      )}
    </>
  );
}
export function Billing({ user, version, openInvoice }) {
  const [q, setQ] = useState(""),
    [search, setSearch] = useState(""),
    [kind, setKind] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 200);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error, loading } = useLoad(
    "/invoices?q=" + encodeURIComponent(search) + "&kind=" + kind,
    version,
  );
  const rows = data || [];
  return (
    <>
      <PageHead
        title="Billing & payments"
        description="View historical bills, collect outstanding amounts and print receipts."
      />
      <div className="stat-grid three">
        <Stat
          title="Invoices in this view"
          value={rows.length}
          detail="Up to 200 most recent matching records"
          icon={IndianRupee}
          tone="featured"
        />
        <Stat
          title="Billed amount"
          value={money(rows.reduce((s, i) => s + Number(i.total_paise), 0))}
          detail="Saved invoice totals"
        />
        <Stat
          title="Outstanding"
          value={money(rows.reduce((s, i) => s + Number(i.balance_paise), 0))}
          detail="Pending on these invoices"
        />
      </div>
      <section className="panel">
        <div className="toolbar">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Search invoice, patient name or patient ID"
          />
          {["owner", "receptionist", "accountant"].includes(user.role) && (
            <select
              aria-label="Department"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">All departments</option>
              {["consultation", "lab", "pharmacy", "physio"].map((x) => (
                <option key={x} value={x}>
                  {label(x)}
                </option>
              ))}
            </select>
          )}
        </div>
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : (
          <Table
            rows={rows}
            columns={[
              {
                title: "Invoice",
                render: (r) => (
                  <div>
                    <strong>{r.invoice_no}</strong>
                    <small>{dateOnly(r.created_at)}</small>
                  </div>
                ),
              },
              {
                title: "Patient",
                render: (r) => (
                  <div>
                    {r.patient_name}
                    <small>{r.patient_no}</small>
                  </div>
                ),
              },
              { title: "Department", render: (r) => label(r.kind) },
              {
                title: "Referring doctor",
                render: (r) => r.doctor_name || "Direct",
              },
              { title: "Total", render: (r) => money(r.total_paise) },
              { title: "Balance", render: (r) => money(r.balance_paise) },
              {
                title: "Status",
                render: (r) => <Status value={r.payment_status} />,
              },
              {
                title: "",
                render: (r) => (
                  <Button variant="text" onClick={() => openInvoice(r.id)}>
                    View bill
                  </Button>
                ),
              },
            ]}
          />
        )}
      </section>
    </>
  );
}
export function Inventory({ user, catalog, version, refresh, notify }) {
  const { data, error, loading } = useLoad("/inventory", version),
    [tab, setTab] = useState("Stock summary"),
    [stockFilter, filterStock] = useState(""),
    [q, setQ] = useState(""),
    [receive, setReceive] = useState(false),
    [adjust, setAdjust] = useState(null);
  const done = (s) => {
    refresh();
    notify(s);
  };
  const matchesSearch = (row) =>
    [
      row.name,
      row.sku,
      row.generic_name,
      row.batch_no,
      row.supplier_name,
      row.bill_number,
      row.hsn_code,
      row.rack,
      row.manufacturer,
      row.barcode,
      row.reason,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  const items = (data?.items || [])
    .filter(matchesSearch)
    .filter(
      (i) =>
        !stockFilter ||
        (stockFilter === "low" && i.available_stock <= i.reorder_level) ||
        (stockFilter === "soon" && i.expiring_stock > 0) ||
        (stockFilter === "expired" && i.expired_stock > 0),
    );
  const batches = (data?.batches || []).filter(matchesSearch);
  const [before, historyPage] = useState([]);
  const ledger = useLoad(
    tab === "Movement ledger"
      ? "/inventory?ledger=1&before=" +
          (before.at(-1) || "") +
          "&term=" +
          encodeURIComponent(q.trim().slice(0, 200))
      : null,
    version,
  );
  const movements = ledger.data?.rows || [];
  const resultCount = (
    tab === "Stock summary" ? items : tab === "Batches" ? batches : movements
  ).length;
  return (
    <>
      <PageHead
        title="Inventory"
        description="Available excludes expired and held packs. On hand includes every pack in the clinic."
        action={
          canUsePage(user, "purchases", "write") && (
            <Button write onClick={() => setReceive(true)}>
              <Plus size={17} /> Receive stock
            </Button>
          )
        }
      />
      <div className="stat-grid three">
        <Stat
          title="Inventory items"
          value={data?.items.length || 0}
          detail="Medicine and consumable catalog"
          icon={Package}
          tone="featured"
        />
        <Stat
          title="Low stock items"
          value={
            data?.items.filter(
              (i) => Number(i.available_stock) <= Number(i.reorder_level),
            ).length || 0
          }
          detail="At or below reorder threshold"
        />
        <Stat
          title="Units expiring within 60 days"
          value={
            data?.items.reduce((s, i) => s + Number(i.expiring_stock), 0) || 0
          }
          detail="Review soon-to-expire batches"
        />
      </div>
      <section className="panel">
        <div className="toolbar catalog-toolbar">
          <SearchBox
            compact
            value={q}
            onChange={(value) => {
              setQ(value);
              historyPage([]);
            }}
            placeholder="SKU, barcode, HSN, batch or company"
          />
          {tab === "Stock summary" ? (
            <select
              aria-label="Stock filter"
              value={stockFilter}
              onChange={(e) => filterStock(e.target.value)}
            >
              <option value="">All stock</option>
              <option value="low">Reorder</option>
              <option value="soon">Expires in 60 days</option>
              <option value="expired">Expired</option>
            </select>
          ) : tab === "Movement ledger" ? (
            <div className="wp-actions">
              <Button
                variant="secondary small"
                disabled={!before.length || ledger.loading}
                onClick={() => historyPage(before.slice(0, -1))}
              >
                Newer
              </Button>
              <small>Page {before.length + 1}</small>
              <Button
                variant="secondary small"
                disabled={!ledger.data?.more || ledger.loading}
                onClick={() => historyPage([...before, movements.at(-1).id])}
              >
                Older
              </Button>
            </div>
          ) : null}
          {!loading && (
            <small className="search-result-count">
              {resultCount} {resultCount === 1 ? "result" : "results"}
            </small>
          )}
        </div>
        <div className="tabs">
          {["Stock summary", "Batches", "Movement ledger"].map((t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => {
                setTab(t);
                historyPage([]);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : tab === "Stock summary" ? (
          <Table
            rows={items}
            columns={[
              {
                title: "Item",
                render: (i) => (
                  <div className="stock-item-cell">
                    <CatalogThumbnail src={i.image_url} name={i.name} />
                    <div>
                      <strong>{i.name}</strong>
                      <small>
                        {[
                          i.sku,
                          i.generic_name,
                          i.manufacturer,
                          i.pack,
                          i.rack && "Shelf " + i.rack,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  </div>
                ),
              },
              {
                title: "Available",
                render: (i) => (
                  <strong
                    className={
                      Number(i.available_stock) <= Number(i.reorder_level)
                        ? "text-warning"
                        : ""
                    }
                  >
                    {i.available_stock}
                  </strong>
                ),
              },
              {
                title: "Barcode / HSN",
                render: (i) => (
                  <>
                    {i.barcode || "—"}
                    <small>{i.hsn_code}</small>
                  </>
                ),
              },
              { title: "Held", key: "reserved_stock" },
              { title: "On hand", key: "total_stock" },
              { title: "Expiring", key: "expiring_stock" },
              { title: "Expired", key: "expired_stock" },
              { title: "Reorder at", key: "reorder_level" },
              {
                title: "Next rate",
                render: (i) => money(i.next_price ?? i.selling_price_paise),
              },
              {
                title: "Prescription",
                render: (i) =>
                  i.prescription_required ? "Required" : "Not required",
              },
            ]}
          />
        ) : tab === "Batches" ? (
          <Table
            rows={batches}
            columns={[
              {
                title: "Item",
                render: (row) => (
                  <div className="stock-item-cell">
                    <CatalogThumbnail src={row.image_url} name={row.name} />
                    <strong>{row.name}</strong>
                  </div>
                ),
              },
              { title: "Batch", key: "batch_no" },
              {
                title: "Dealer / bill",
                render: (r) => (
                  <>
                    {r.supplier_name}
                    <small>{r.bill_number}</small>
                  </>
                ),
              },
              {
                title: "Expiry",
                render: (b) => (
                  <span
                    className={
                      String(b.expires_on).slice(0, 10) < today()
                        ? "text-warning"
                        : ""
                    }
                  >
                    {dateOnly(b.expires_on)}
                  </span>
                ),
              },
              { title: "Quantity", key: "quantity" },
              { title: "Unit cost", render: (b) => money(b.cost_price_paise) },
              {
                title: "",
                render: (b) =>
                  Number(b.quantity) > 0 &&
                  ["owner", "inventory", "pharmacy"].includes(user.role) && (
                    <Button write variant="text" onClick={() => setAdjust(b)}>
                      Adjust
                    </Button>
                  ),
              },
            ]}
          />
        ) : ledger.loading ? (
          <Loading />
        ) : ledger.error ? (
          <ErrorBox error={ledger.error} />
        ) : (
          <Table
            rows={movements}
            columns={[
              {
                title: "Date & time",
                render: (m) => (
                  <>
                    {dateOnly(m.created_at)}
                    <small>{time(m.created_at)}</small>
                  </>
                ),
              },
              {
                title: "Item / batch",
                render: (m) => (
                  <div className="stock-item-cell">
                    <CatalogThumbnail src={m.image_url} name={m.name} />
                    <div>
                      <strong>{m.name}</strong>
                      <small>
                        {m.sku} · {m.batch_no}
                      </small>
                    </div>
                  </div>
                ),
              },
              { title: "Action", key: "kind" },
              {
                title: "Change",
                render: (m) => (
                  <strong>
                    {Number(m.quantity) > 0 ? "+" : ""}
                    {m.quantity}
                  </strong>
                ),
              },
              {
                title: "Source",
                render: (r) => (
                  <>
                    {r.supplier_name}
                    <small>
                      {r.bill_number}{" "}
                      {r.invoice_id ? " · Sale #" + r.invoice_id : ""}
                    </small>
                  </>
                ),
              },
              { title: "Reason", key: "reason" },
              { title: "Recorded by", key: "actor" },
            ]}
          />
        )}
      </section>
      {receive && (
        <PurchaseForm
          catalog={catalog}
          onClose={() => setReceive(false)}
          onSaved={done}
        />
      )}
      {adjust && (
        <AdjustStock
          batch={adjust}
          onClose={() => setAdjust(null)}
          onSaved={done}
        />
      )}
    </>
  );
}
export function Rehab({ user, catalog, version, refresh, notify }) {
  const { data, error, loading } = useLoad("/rehab", version),
    [plan, setPlan] = useState(null),
    [detail, setDetail] = useState(null);
  const canEdit = ["doctor", "physio"].includes(user.role);
  return (
    <>
      <PageHead
        title="Physiotherapy & rehabilitation"
        description="Keep treatment plans, session notes and progress together."
        action={
          canEdit && (
            <Button write onClick={() => setPlan({})}>
              <Plus size={17} /> New care plan
            </Button>
          )
        }
      />
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        <div className="rehab-grid">
          {(data || []).map((r) => (
            <article className="panel rehab-card" key={r.id}>
              <div className="row-between">
                <span className="eyebrow">{r.patient_no}</span>
                <Status value={r.status} />
              </div>
              <h3>{r.patient_name}</h3>
              <p>{r.title}</p>
              <p className="muted">{r.doctor_name}</p>
              <div className="session-progress">
                <strong>
                  {r.completed_sessions}
                  <small> / {r.planned_sessions} sessions</small>
                </strong>
                <div className="progress">
                  <span
                    style={{
                      width:
                        (Number(r.completed_sessions) /
                          Number(r.planned_sessions)) *
                          100 +
                        "%",
                    }}
                  />
                </div>
              </div>
              <div className="row-between">
                <Button variant="text" onClick={() => setDetail(r)}>
                  View progress
                </Button>
                {canEdit && r.status === "active" && (
                  <Button write variant="small" onClick={() => setPlan(r)}>
                    Record session
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!data?.length && <Empty title="No treatment plans yet" />}
        </div>
      )}
      {plan && (
        <RehabForm
          plan={plan.id ? plan : null}
          catalog={catalog}
          onClose={() => setPlan(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
      {detail && (
        <Modal title={detail.title} onClose={() => setDetail(null)} wide>
          <h3>{detail.patient_name}</h3>
          <p>{detail.goals}</p>
          <Table
            rows={detail.sessions}
            columns={[
              { title: "Date", render: (s) => dateOnly(s.session_date) },
              { title: "Notes", key: "notes" },
              { title: "Pain score", key: "pain_score" },
              { title: "Invoice ID", key: "invoice_id" },
            ]}
          />
        </Modal>
      )}
    </>
  );
}
export function Requests({ version, refresh, notify, canWrite }) {
  const { data, error, loading } = useLoad("/requests", version);
  const [err, setErr] = useState("");
  async function change(r, status) {
    try {
      await api("/requests/" + r.id, { method: "PATCH", body: { status } });
      refresh();
      notify("Enquiry updated");
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <>
      <PageHead
        title="Patient enquiries"
        description="Website requests for lab tests, pharmacy, physiotherapy and callbacks."
      />
      <ErrorBox error={error || err} />
      {loading ? (
        <Loading />
      ) : (
        <div className="enquiry-list">
          {(data || []).map((request) => (
            <article className="enquiry" key={request.id}>
              <div className="enquiry-person">
                <h3>{request.name}</h3>
                <a href={"tel:" + request.phone}>{request.phone}</a>
                <small>{dateOnly(request.created_at)}</small>
              </div>
              <div>
                <strong>{label(request.service)}</strong>
                <p>{request.message}</p>
              </div>
              <Field label={"Status for " + request.name}>
                <select
                  disabled={!canWrite}
                  value={request.status}
                  onChange={(event) => change(request, event.target.value)}
                >
                  {["new", "contacted", "resolved"].map((status) => (
                    <option key={status} value={status}>
                      {label(status)}
                    </option>
                  ))}
                </select>
              </Field>
            </article>
          ))}
          {!data?.length && !error && <Empty title="No enquiries" />}
        </div>
      )}
    </>
  );
}
export function Reports({ user, version, notify }) {
  const [from, setFrom] = useState(
      new Date(Date.now() - 29 * 86400000).toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      }),
    ),
    [to, setTo] = useState(today());
  const { data, error, loading } = useLoad(
    "/admin/analytics?from=" + from + "&to=" + to,
    version,
  );
  async function exp(type) {
    try {
      await download("/admin/export/" + type, "mahaveer-" + type + ".csv");
      notify("Export downloaded");
    } catch (e) {
      notify(e.message, "error");
    }
  }
  return (
    <>
      <PageHead
        eyebrow="CLINIC INTELLIGENCE"
        title="Reports & referrals"
        description="Trace collections, doctor activity and referral sources."
      />
      <section className="panel">
        <div className="toolbar">
          <Field
            label="From"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <Field
            label="To"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : (
          data && (
            <>
              <div className="report-stats">
                {data.revenue.map((r) => (
                  <Stat
                    key={r.kind}
                    title={label(r.kind)}
                    value={money(r.revenue_paise)}
                    detail={r.transactions + " ledger transactions"}
                  />
                ))}
              </div>
              <RevenueChart points={data.trend} />
              <div className="panel-head">
                <h3>Doctor activity</h3>
                <span className="muted">Billed totals, before collections</span>
              </div>
              <Table
                rows={data.doctors}
                columns={[
                  { title: "Doctor", key: "name" },
                  { title: "Specialty", key: "specialization" },
                  { title: "Booked visits", key: "visits" },
                  { title: "Billed", render: (r) => money(r.billed_paise) },
                ]}
              />
              <PieChart
                title="Referred patients by source type"
                items={Object.entries(
                  data.referrals.reduce((counts, row) => {
                    const kind = label(row.kind);
                    counts[kind] = (counts[kind] || 0) + Number(row.patients);
                    return counts;
                  }, {}),
                ).map(([name, value]) => ({ label: name, value }))}
                note="Registered patients with a referral, all time."
              />
              <div className="panel-head">
                <h3>Referral sources</h3>
                <span className="muted">Patient count is all-time</span>
              </div>
              <Table
                rows={data.referrals}
                rowKey="name"
                columns={[
                  { title: "Source", key: "name" },
                  { title: "Type", key: "kind" },
                  { title: "Patients", key: "patients" },
                  {
                    title: "Billed in period",
                    render: (r) => money(r.billed_paise),
                  },
                ]}
              />
            </>
          )
        )}
      </section>
      {user.role === "owner" && (
        <section className="panel exports">
          <h3>Export clinic records</h3>
          <p>
            CSV exports contain the complete relevant ledger. Amounts are in
            paise.
          </p>
          <div className="action-strip">
            {["patients", "invoices", "stock", "payments", "referrals"].map(
              (t) => (
                <Button key={t} variant="secondary" onClick={() => exp(t)}>
                  <Download size={16} />
                  {label(t)}
                </Button>
              ),
            )}
          </div>
        </section>
      )}
    </>
  );
}
export function Catalogs({ catalog, version, refresh, notify }) {
  const [type, setType] = useState("doctors"),
    [query, searchCatalog] = useState(""),
    [form, setForm] = useState(null);
  const { data: users } = useLoad("/admin/users", version);
  const defs = {
    doctors: [
      ["Name", "name"],
      ["Specialization", "specialization"],
      ["Qualifications", "qualification"],
      ["Introduced by", "referred_by"],
    ],
    departments: [
      ["Name", "name"],
      ["Description", "description"],
    ],
    tests: [
      ["Code", "code"],
      ["Test or package", "name"],
      ["Group", "audience"],
      ["Sample", "sample_type"],
      ["Category", "category"],
    ],
    items: [
      ["SKU", "sku"],
      ["Item", "name"],
      ["Barcode", "barcode"],
      ["HSN", "hsn_code"],
      ["Unit", "unit"],
      ["Type", "kind"],
    ],
    suppliers: [
      ["Name", "name"],
      ["Phone", "phone"],
      ["Owner", "owner_name"],
      ["GSTIN", "gstin"],
    ],
    referrers: [
      ["Name", "name"],
      ["Type", "kind"],
      ["Organization", "organization"],
    ],
    programs: [
      ["Program", "name"],
      ["Category", "category"],
      ["Description", "description"],
    ],
  };
  return (
    <>
      <PageHead
        title="Clinic catalog"
        description="Maintain doctor profiles, services, fees, suppliers and care categories."
        action={
          <Button onClick={() => setForm({})}>
            <Plus size={17} /> Add record
          </Button>
        }
      />
      <section className="panel">
        <div className="tabs wrap">
          {Object.keys(defs).map((t) => (
            <button
              key={t}
              className={type === t ? "active" : ""}
              onClick={() => {
                setType(t);
                searchCatalog("");
              }}
            >
              {label(t)}
            </button>
          ))}
        </div>
        <SearchBox
          compact
          value={query}
          onChange={searchCatalog}
          placeholder="Search catalog"
        />
        <Table
          rows={(catalog[type] || []).filter((r) =>
            Object.values(r)
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
          )}
          columns={[
            ...defs[type].map(([title, key]) => ({ title, key })),
            {
              title: "",
              render: (r) => (
                <Button variant="text" onClick={() => setForm(r)}>
                  Edit record
                </Button>
              ),
            },
          ]}
        />
      </section>
      {form && (
        <CatalogForm
          type={type}
          record={form.id ? form : null}
          catalog={catalog}
          users={users || []}
          onClose={() => setForm(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
    </>
  );
}
export function StaffAccess({ user, version, refresh, notify }) {
  const { data, error, loading } = useLoad("/admin/users", version),
    [form, setForm] = useState(null);
  return (
    <>
      <PageHead
        title="Staff & permissions"
        description="Manage staff accounts and page permissions within each role."
        action={
          <Button onClick={() => setForm({})}>
            <Plus size={17} /> Add staff account
          </Button>
        }
      />
      <div className="panel">
        <ErrorBox error={error} />
        {loading ? (
          <Loading />
        ) : (
          <Table
            rows={data || []}
            columns={[
              {
                title: "Staff member",
                render: (r) => (
                  <div>
                    <strong>{r.name}</strong>
                    <small>{r.email}</small>
                  </div>
                ),
              },
              { title: "Role", render: (r) => label(r.role) },
              {
                title: "Status",
                render: (r) => (
                  <Status value={r.active ? "active" : "inactive"} />
                ),
              },
              {
                title: "Password",
                render: (r) =>
                  r.must_change_password ? "Change required" : "Set",
              },
              {
                title: "",
                render: (r) =>
                  Number(r.id) !== Number(user.id) && (
                    <Button variant="text" onClick={() => setForm(r)}>
                      Manage access
                    </Button>
                  ),
              },
            ]}
          />
        )}
      </div>
      {form && (
        <UserForm
          record={form.id ? form : null}
          onClose={() => setForm(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
    </>
  );
}
export function Audit({ version }) {
  const { data, error, loading } = useLoad("/admin/audit", version);
  return (
    <>
      <PageHead
        title="Activity & audit trail"
        description="Latest 300 recorded sign-ins, patient views and clinic changes."
      />
      <ErrorBox error={error} />
      {loading ? (
        <Loading />
      ) : (
        <ol className="audit-timeline">
          {(data || []).map((entry) => (
            <li key={entry.id}>
              <time dateTime={entry.created_at}>
                {dateOnly(entry.created_at)} · {time(entry.created_at)}
              </time>
              <div>
                <strong>{label(entry.action)}</strong>
                <p>
                  {entry.actor || "Website visitor"}
                  {entry.role ? " · " + label(entry.role) : ""}
                </p>
              </div>
              <small>
                {label(entry.entity_type)}
                {entry.entity_id ? " #" + entry.entity_id : ""}
              </small>
            </li>
          ))}
          {!data?.length && !error && (
            <li>
              <p>No activity is recorded yet.</p>
            </li>
          )}
        </ol>
      )}
    </>
  );
}
export function Settings({ version, refresh, notify }) {
  const { data, error, loading } = useLoad("/admin/settings", version),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const f = new FormData(e.currentTarget),
      v = Object.fromEntries(f);
    v.preview_mode = data.preview_mode;
    try {
      await api("/admin/settings", { method: "PATCH", body: v });
      refresh();
      notify("Clinic details updated");
    } catch (e) {
      setErr(e.message);
      notify(e.message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead
        title="Clinic settings"
        description="These details appear on the patient website."
      />
      <section className="panel settings-panel">
        <ErrorBox error={error || err} />
        {loading ? (
          <Loading />
        ) : (
          data && (
            <form onSubmit={submit} key={data.updated_at || version}>
              <div className="form-grid">
                <Field
                  label="Clinic name"
                  name="name"
                  defaultValue={data.name}
                  required
                />
                <Field
                  label="Tagline"
                  name="tagline"
                  defaultValue={data.tagline}
                />
                <Field
                  label="Reception phone"
                  name="phone"
                  defaultValue={data.phone}
                />
                <Field
                  label="Clinic email"
                  name="email"
                  type="email"
                  defaultValue={data.email}
                />
              </div>
              <div className="form-grid">
                <Field
                  label="Pharmacy billing name"
                  name="pharmacy_name"
                  defaultValue={data.pharmacy_name}
                  maxLength={200}
                />
                <Field
                  label="Pharmacy GSTIN"
                  name="pharmacy_gstin"
                  defaultValue={data.pharmacy_gstin}
                  maxLength={30}
                />
                <Field
                  label="Pharmacy licence number"
                  name="pharmacy_licence"
                  defaultValue={data.pharmacy_licence}
                  maxLength={160}
                />
              </div>
              <Field label="Clinic address">
                <textarea
                  name="address"
                  aria-label="Clinic address"
                  rows={3}
                  defaultValue={data.address}
                />
              </Field>
              <Field
                label="Opening hours"
                name="opening_hours"
                defaultValue={data.opening_hours}
              />
              <p className="muted">
                Appointment and queue dates use Asia/Kolkata.
              </p>
              <div className="form-actions">
                <Button busy={busy}>Save clinic details</Button>
              </div>
            </form>
          )
        )}
      </section>
    </>
  );
}
