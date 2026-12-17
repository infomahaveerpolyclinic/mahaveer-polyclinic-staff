import { WebsiteProducts } from "./WebsiteProducts";
import { Store as WebStore } from "lucide-react";
import { PageAccess, canUsePage } from "./PageAccess";
import { WriteOnlyPage } from "./WriteOnlyPage";
import { Experience, PasswordInput } from "./Experience";
import SidebarNav from "./SidebarNav";
import {
  QueueDesk,
  PaymentsReview,
  DoctorCRM,
  AlertsPage,
  Purchases,
  PharmacyOrders,
  LabExchange,
  Refreshments,
  Insights,
  OperationsSetup,
} from "./OpsPages";
import "./connected.css";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Stethoscope,
  FlaskConical,
  Pill,
  Package,
  Receipt,
  Activity,
  BarChart3,
  BookOpen,
  ShieldCheck,
  Settings,
  Search,
  Menu,
  X,
  AlertCircle,
  ArrowUpRight,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
  LockKeyhole,
  Plus,
  MessageSquare,
  ScrollText,
} from "lucide-react";
import { api, setCSRF, label } from "./api";
import { OWNER_PORTAL } from "./config";
import {
  Brand,
  Button,
  Field,
  ErrorBox,
  Loading,
  Empty,
} from "./components/ui";
import { PasswordForm } from "./components/AdminForms";
import { InvoiceDetail } from "./components/FinanceForms";
import {
  Dashboard,
  Patients,
  Appointments,
  Doctors,
  Labs,
  Pharmacy,
  Billing,
  Inventory,
  Rehab,
  Requests,
  Reports,
  Catalogs,
  StaffAccess,
  Audit,
  Settings as ClinicSettings,
} from "./pages";
import "./style.css";
import "./novo-theme.css";
import "./refreshments.css";
import "./commerce.css";
const routes = [
  [
    "queue",
    "Live token desk",
    CalendarDays,
    ["owner", "receptionist", "doctor", "physio", "lab", "lab_manager"],
  ],
  ["crm", "My practice & schedule", Activity, ["doctor", "physio"]],
  [
    "payment-review",
    "Verify online payments",
    Receipt,
    ["owner", "receptionist", "accountant", "lab", "lab_manager", "pharmacy"],
  ],
  ["orders", "Pharmacy orders", Pill, ["owner", "pharmacy"]],
  [
    "purchases",
    "Purchases & dealers",
    Package,
    ["owner", "pharmacy", "inventory", "accountant"],
  ],
  [
    "lab-exchange",
    "Lab exchange",
    FlaskConical,
    ["owner", "lab", "lab_manager"],
  ],
  [
    "refreshments",
    OWNER_PORTAL ? "Refreshment inventory" : "Refreshment counter",
    Plus,
    ["owner", "receptionist"],
  ],
  ["insights", "Clinic performance", BarChart3, ["owner", "accountant"]],
  [
    "alerts",
    "Alerts",
    MessageSquare,
    [
      "owner",
      "receptionist",
      "doctor",
      "physio",
      "lab",
      "lab_manager",
      "pharmacy",
      "inventory",
      "accountant",
    ],
  ],
  ["operations", "Operations setup", Settings, ["owner"]],
  [
    "overview",
    "Overview",
    LayoutDashboard,
    [
      "owner",
      "receptionist",
      "doctor",
      "physio",
      "lab",
      "lab_manager",
      "pharmacy",
      "inventory",
      "accountant",
    ],
  ],
  [
    "appointments",
    "Appointments",
    CalendarDays,
    ["owner", "receptionist", "doctor", "physio", "accountant"],
  ],
  [
    "patients",
    "Patients",
    Users,
    [
      "owner",
      "receptionist",
      "doctor",
      "physio",
      "lab",
      "lab_manager",
      "pharmacy",
      "accountant",
    ],
  ],
  [
    "doctors",
    "Doctors & schedules",
    Stethoscope,
    ["owner", "receptionist", "doctor", "physio"],
  ],
  [
    "lab",
    "Laboratory",
    FlaskConical,
    ["owner", "receptionist", "doctor", "physio", "lab", "lab_manager"],
  ],
  ["pharmacy", "Pharmacy", Pill, ["owner", "doctor", "pharmacy"]],
  [
    "rehab",
    "Physiotherapy",
    Activity,
    ["owner", "receptionist", "doctor", "physio"],
  ],
  [
    "products",
    "Website products",
    WebStore,
    ["owner", "pharmacy", "inventory"],
  ],
  ["inventory", "Inventory", Package, ["owner", "pharmacy", "inventory"]],
  [
    "billing",
    "Billing & payments",
    Receipt,
    ["owner", "receptionist", "lab", "lab_manager", "pharmacy", "accountant"],
  ],
  ["requests", "Patient enquiries", MessageSquare, ["owner", "receptionist"]],
  ["reports", "Reports & referrals", BarChart3, ["owner", "accountant"]],
  ["catalog", "Clinic catalog", BookOpen, ["owner"]],
  ["users", "Staff & permissions", ShieldCheck, ["owner"]],
  ["audit", "Activity log", ScrollText, ["owner"]],
  ["settings", "Clinic settings", Settings, ["owner"]],
];
const emptyCatalog = {
  doctors: [],
  departments: [],
  tests: [],
  referrers: [],
  suppliers: [],
  items: [],
  programs: [],
};
function Login({ onLogin }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      if (OWNER_PORTAL && d.user.role !== "owner") {
        setCSRF(d.csrfToken);
        await api("/auth/logout", { method: "POST" });
        throw new Error(
          "This portal is for the clinic owner. Use the care-team website for your staff account.",
        );
      }
      onLogin(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={"login-page " + (OWNER_PORTAL ? "owner-login" : "")}>
      <section className="login-story">
        <Brand subtitle={OWNER_PORTAL ? "OWNER CONSOLE" : "CARE TEAM"} />
        <div>
          <span className="eyebrow">MAHAVEER POLY CLINIC</span>
          <h1>
            {OWNER_PORTAL ? (
              <>
                Every detail.
                <br />
                One clear <em>view.</em>
              </>
            ) : (
              <>
                Connected care.
                <br />
                Starts with <em>you.</em>
              </>
            )}
          </h1>
          <p>
            {OWNER_PORTAL
              ? "Patients, people and performance. A complete view of the clinic you are building."
              : "One patient history. One team. A calmer way to keep every step of care connected."}
          </p>
          <div className="login-feature-grid">
            {[Users, FlaskConical, Pill, Activity].map((I, i) => (
              <div key={i}>
                <I size={24} />
                <span>
                  {["Patients", "Diagnostics", "Pharmacy", "Recovery"][i]}
                </span>
              </div>
            ))}
          </div>
        </div>
        <span className="login-footer">
          DOCTORS · DIAGNOSTICS · PHARMACY · PHYSIOTHERAPY
        </span>
      </section>
      <section className="login-form-section">
        <div className="login-form">
          <span className="login-lock">
            <LockKeyhole size={27} />
          </span>
          <span className="eyebrow">
            {OWNER_PORTAL ? "OWNER SIGN-IN" : "STAFF SIGN-IN"}
          </span>
          <h2>Welcome back.</h2>
          <p>Sign in with your clinic account to continue.</p>
          <form onSubmit={submit}>
            <Field
              label="Email address"
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <ErrorBox error={error} />
            <Button busy={busy} className="full">
              Sign in <ArrowUpRight size={17} />
            </Button>
          </form>
          <p className="login-help">
            Need access or a password reset? Contact your clinic owner.
          </p>
        </div>
      </section>
    </div>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [checking, setChecking] = useState(true),
    [page, setPage] = useState(location.hash.slice(1) || "overview"),
    [version, setVersion] = useState(0),
    [catalog, setCatalog] = useState(emptyCatalog),
    [settings, setSettings] = useState(null),
    [dataError, setDataError] = useState(""),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState(null),
    [reloading, setReloading] = useState(false),
    [invoice, setInvoice] = useState(null),
    [password, setPassword] = useState(false);
  const refresh = () => setVersion((v) => v + 1);
  const notify = (message, kind = "success") => setToast({ message, kind });
  const menuToggle = useRef(null);
  const openNavigation = () => setMobile(true);
  function closeNavigation() {
    setMobile(false);
    requestAnimationFrame(() => menuToggle.current?.focus());
  }
  useEffect(() => {
    if (!mobile) return;
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") closeNavigation();
    };
    const desktop = matchMedia("(min-width: 901px)");
    const onResize = () => {
      if (desktop.matches) closeNavigation();
    };
    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = lock;
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
    };
  }, [mobile]);
  useEffect(() => {
    const before = () => {
      document
        .querySelectorAll("dialog.print-target")
        .forEach((d) => d.classList.remove("print-target"));
      const ds = document.querySelectorAll("dialog[open]");
      ds[ds.length - 1]?.classList.add("print-target");
    };
    const after = () =>
      document
        .querySelectorAll("dialog.print-target")
        .forEach((d) => d.classList.remove("print-target"));
    addEventListener("beforeprint", before);
    addEventListener("afterprint", after);
    return () => {
      removeEventListener("beforeprint", before);
      removeEventListener("afterprint", after);
    };
  }, []);
  useEffect(() => {
    api("/auth/me")
      .then((d) => {
        setCSRF(d.csrfToken);
        setUser(d.user);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
    api("/public/catalog")
      .then((d) => setSettings(d.settings))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!user || user.must_change_password) return;
    let alive = true;
    api("/catalog")
      .then((d) => {
        if (alive) {
          setCatalog(d);
          setDataError("");
          if (reloading) notify("Clinic catalog refreshed");
        }
      })
      .catch((e) => {
        if (alive) {
          setDataError(e.message);
          if (e.status === 401) setUser(null);
          else if (reloading) notify(e.message, "error");
        }
      })
      .finally(() => {
        if (alive) setReloading(false);
      });
    return () => {
      alive = false;
    };
  }, [user, version]);
  useEffect(() => {
    if (!user || user.role === "owner") return;
    let alive = true;
    const loadAccess = () =>
      api("/auth/me")
        .then(({ user: current }) => {
          if (!alive) return;
          setUser((previous) =>
            previous &&
            JSON.stringify(previous.page_access) !==
              JSON.stringify(current.page_access)
              ? current
              : previous,
          );
        })
        .catch(() => {});
    const timer = setInterval(loadAccess, 30_000);
    window.addEventListener("focus", loadAccess);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", loadAccess);
    };
  }, [user?.id]);
  useEffect(() => {
    const f = () => setPage(location.hash.slice(1) || "overview");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const t = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector("dialog[open]") &&
        [
          "overview",
          "appointments",
          "lab",
          "pharmacy",
          "products",
          "inventory",
          "orders",
        ].includes(page)
      )
        refresh();
    }, 45000);
    return () => clearInterval(t);
  }, [page]);
  const navigate = (p) => {
    location.hash = p;
    setPage(p);
    setMobile(false);
    window.scrollTo(0, 0);
    if (mobile)
      requestAnimationFrame(() =>
        document.getElementById("workspace")?.focus(),
      );
  };
  const login = (d) => {
    setCSRF(d.csrfToken);
    setUser(d.user);
    navigate("overview");
  };
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      setCSRF("");
      setUser(null);
      setCatalog(emptyCatalog);
    } catch (e) {
      notify(e.message, "error");
    }
  }
  if (checking)
    return (
      <div className="app-boot">
        <Brand />
        <Loading />
      </div>
    );
  if (!user) return <Login onLogin={login} />;
  if (OWNER_PORTAL && user.role !== "owner")
    return (
      <div className="access-denied">
        <Brand subtitle="OWNER CONSOLE" />
        <Empty
          title="Owner access is required"
          text="Your current account belongs to the care team. Sign out to use an owner account."
          action={<Button onClick={logout}>Sign out</Button>}
        />
      </div>
    );
  const allowed = routes.filter(
    (r) =>
      r[3].includes(user.role) &&
      (r[0] !== "products" ||
        (canUsePage(user, "inventory", "read") &&
          canUsePage(user, "products", "read"))) &&
      (canUsePage(user, r[0], "read") || canUsePage(user, r[0], "write")) &&
      (OWNER_PORTAL ||
        !["catalog", "users", "audit", "settings", "operations"].includes(
          r[0],
        )),
  );
  const active = allowed.some((r) => r[0] === page) ? page : allowed[0]?.[0];
  const canRead = canUsePage(user, active, "read");
  const canWrite =
    canUsePage(user, active, "write") &&
    (active !== "products" || canUsePage(user, "inventory", "write"));
  const canReadBills = canUsePage(user, "billing", "read");
  const canWriteBills = canUsePage(user, "billing", "write");
  const props = {
    user,
    catalog,
    version,
    refresh,
    notify,
    navigate,
    canWrite,
    openInvoice: (id) => {
      if (canReadBills) setInvoice(id);
      else notify("Billing access is required to open this invoice.", "error");
    },
  };
  const components = {
    overview: Dashboard,
    queue: QueueDesk,
    crm: DoctorCRM,
    "payment-review": PaymentsReview,
    orders: PharmacyOrders,
    purchases: Purchases,
    "lab-exchange": LabExchange,
    refreshments: Refreshments,
    insights: Insights,
    alerts: AlertsPage,
    operations: OperationsSetup,
    patients: Patients,
    appointments: Appointments,
    doctors: Doctors,
    lab: Labs,
    pharmacy: Pharmacy,
    billing: Billing,
    inventory: Inventory,
    products: WebsiteProducts,
    rehab: Rehab,
    requests: Requests,
    reports: Reports,
    catalog: Catalogs,
    users: StaffAccess,
    audit: Audit,
    settings: ClinicSettings,
  };
  const Current = components[active];
  return (
    <div
      className={
        "app-shell " +
        (OWNER_PORTAL ? "owner-shell" : "staff-shell") +
        " page-" +
        active +
        " role-" +
        user.role
      }
    >
      <a
        href="#workspace"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("workspace").focus();
        }}
      >
        Skip navigation
      </a>
      {mobile && <div className="sidebar-backdrop" onClick={closeNavigation} />}
      <SidebarNav
        allowed={allowed}
        active={active}
        user={user}
        isOwner={OWNER_PORTAL}
        mobile={mobile}
        onClose={closeNavigation}
        navigate={navigate}
        onPassword={() => setPassword(true)}
        onLogout={logout}
      />
      <div className="workspace" inert={mobile}>
        <header className="topbar">
          <div>
            <button
              className="icon-btn mobile-toggle"
              onClick={openNavigation}
              ref={menuToggle}
              aria-expanded={mobile}
              aria-controls="clinic-navigation"
              aria-label="Open navigation"
            >
              <Menu />
            </button>
            <span className="breadcrumb">
              {OWNER_PORTAL ? "Clinic management" : "Care team"}{" "}
              <ChevronRight size={13} />{" "}
              <strong>{allowed.find((r) => r[0] === active)?.[1]}</strong>
            </span>
          </div>
          <div className="top-actions">
            {canUsePage(user, "patients", "read") && (
              <button
                className="find-patient"
                onClick={() => navigate("patients")}
              >
                <Search size={17} />
                <span>Find a patient</span>
              </button>
            )}
            <button
              className="icon-btn refresh-button"
              aria-label="Refresh clinic records"
              disabled={reloading || user.must_change_password}
              aria-busy={reloading}
              onClick={() => {
                setReloading(true);
                refresh();
              }}
            >
              <RefreshCw size={16} className={reloading ? "spin" : undefined} />
            </button>
            {canUsePage(user, "alerts", "read") && (
              <button
                className="icon-btn"
                aria-label="Open alerts"
                onClick={() => navigate("alerts")}
              >
                <MessageSquare size={18} />
              </button>
            )}
          </div>
        </header>
        <main className="workspace-main" id="workspace" tabIndex={-1}>
          <ErrorBox error={dataError} />
          {user.must_change_password ? (
            <Empty
              title="Set your own password to continue"
              text="Your account is using a temporary password."
            />
          ) : !Current ? (
            <Empty
              title="No workspaces assigned"
              text="Ask the owner to enable the pages you need."
            />
          ) : !canRead ? (
            <WriteOnlyPage
              key={active}
              page={active}
              title={allowed.find((route) => route[0] === active)[1]}
              {...props}
            />
          ) : (
            <PageAccess.Provider value={{ canWrite }}>
              {!canWrite && <span className="access-label">Read only</span>}
              <Current key={active} {...props} owner={OWNER_PORTAL} />
            </PageAccess.Provider>
          )}
          <footer className="workspace-footer">
            <span>Mahaveer Poly Clinic</span>
            <span>All times in IST · Amounts in INR</span>
          </footer>
        </main>
      </div>
      {toast && (
        <div
          className={"toast toast-" + toast.kind}
          role={toast.kind === "error" ? "alert" : "status"}
        >
          {toast.kind === "error" ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          {toast.message}
          <button
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {invoice && canReadBills && (
        <InvoiceDetail
          id={invoice}
          user={user}
          canWrite={canWriteBills}
          onClose={() => setInvoice(null)}
          onSaved={(s) => {
            refresh();
            notify(s);
          }}
        />
      )}
      {(password || user.must_change_password) && (
        <PasswordForm
          required={user.must_change_password}
          onClose={() => setPassword(false)}
          onSaved={() => {
            setPassword(false);
            setUser({ ...user, must_change_password: false });
            notify("Password updated");
          }}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <>
    <Experience />
    <App />
  </>,
);
