import { usePageAccess } from "../PageAccess";
import { PasswordInput } from "../Experience";
import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Search,
  LoaderCircle,
  Plus,
  ArrowUpRight,
  Inbox,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { api, label } from "../api";
export function Brand({ subtitle = "CARE TEAM" }) {
  return (
    <div className="brand vector-brand">
      <img src="/logo.svg" alt="Mahaveer Polyclinic" />
      <small>{subtitle}</small>
    </div>
  );
}
export function Button({
  busy,
  write,
  children,
  variant = "",
  className = "",
  ...props
}) {
  const { canWrite } = usePageAccess();
  if (write && !canWrite) return null;
  return (
    <button
      {...props}
      disabled={busy || props.disabled}
      aria-busy={busy || undefined}
      className={"btn " + variant + " " + className}
    >
      {busy && <LoaderCircle size={16} className="spin" />}
      {children}
    </button>
  );
}
export function Field({ label: caption, children, ...props }) {
  return (
    <label className="field">
      <span>{caption}</span>
      {children ||
        (props.type === "password" ? (
          <PasswordInput {...props} />
        ) : (
          <input {...props} />
        ))}
    </label>
  );
}
export function Status({ value }) {
  return <span className={"status status-" + value}>{label(value)}</span>;
}
export function Empty({
  title = "Nothing here yet",
  text = "Records will appear here when they are created.",
  action,
}) {
  return (
    <div className="empty">
      <Inbox size={31} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle size={17} className="spin" aria-hidden="true" />
      <span>Loading clinic records...</span>
    </div>
  );
}
export function ErrorBox({ error }) {
  return error ? (
    <div className="error" role="alert">
      <AlertCircle size={17} />
      {error}
    </div>
  ) : null;
}
export function Modal({ title, subtitle, children, onClose, wide = false }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    return () => {};
  }, []);
  return (
    <dialog
      ref={ref}
      className={"modal " + (wide ? "wide" : "")}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <header className="modal-head no-print">
        <div>
          <span className="eyebrow">{subtitle || "MAHAVEER POLY CLINIC"}</span>
          <h2>{title}</h2>
        </div>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={22} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function SearchBox({ value, onChange, placeholder = "Search records", compact = false }) {
  return (
    <div className={"search-box " + (compact ? "search-compact" : "")}>
      <Search size={compact ? 17 : 18} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {compact && value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search">
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
export function PageHead({ title, description, action }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}
export function Table({
  columns,
  rows,
  rowKey = "id",
  empty = "No matching records",
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i}>{c.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r[rowKey] ?? i}>
              {columns.map((c, j) => (
                <td key={j}>{c.render ? c.render(r) : r[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty title={empty} />}
    </div>
  );
}
export function useLoad(path, version = 0) {
  const [record, setRecord] = useState({ path, data: null, error: "", pending: true });
  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    setRecord((current) => ({
      path, data: current.path === path ? current.data : null, error: "", pending: true,
    }));
    api(path, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setRecord({ path, data, error: "", pending: false });
      })
      .catch((error) => {
        if (!request.signal.aborted)
          setRecord((current) => ({ ...current, error: error.message, pending: false }));
      });
    return () => request.abort();
  }, [path, version]);
  const setData = (value) => setRecord((current) => ({
    ...current, data: typeof value === "function" ? value(current.data) : value,
  }));
  if (!path) return { data: null, error: "", loading: false, refreshing: false, setData };
  if (record.path !== path) return { data: null, error: "", loading: true, refreshing: false, setData };
  return {
    data: record.data,
    error: record.error,
    loading: record.pending && record.data === null,
    refreshing: record.pending && record.data !== null,
    setData,
  };
}
export function PatientPicker({ value, onChange, initialName = "" }) {
  const [q, setQ] = useState(initialName),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timer = setTimeout(() => {
      api("/patients?q=" + encodeURIComponent(q))
        .then((d) => alive && setRows(d.rows))
        .catch((e) => alive && setError(e.message));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, open]);
  return (
    <div className="patient-picker">
      <Field label="Find patient by name, phone or patient ID">
        <input
          value={q}
          placeholder="Search existing patient"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            onChange(null);
            setOpen(true);
          }}
        />
      </Field>
      {value && (
        <span className="selection-note">
          Selected: {value.patient_no} · {value.name}
        </span>
      )}
      {open && (
        <div className="picker-results">
          {rows.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => {
                onChange(p);
                setQ(p.name);
                setOpen(false);
              }}
            >
              <strong>{p.name}</strong>
              <small>
                {p.patient_no} · {p.phone} · DOB{" "}
                {String(p.date_of_birth).slice(0, 10)}
              </small>
            </button>
          ))}
          {!rows.length && (
            <p>
              {error ||
                "No matching patients. Reception can register a new patient."}
            </p>
          )}
          <button type="button" onClick={() => setOpen(false)}>
            Close search
          </button>
        </div>
      )}
    </div>
  );
}
export function Stat({ title, value, detail, icon: Icon, tone = "" }) {
  return (
    <div className={"stat " + tone}>
      <div>
        <span>{title}</span>
        {Icon && <Icon size={19} />}
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
export function Details({ items }) {
  return (
    <dl className="details-grid">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "Not recorded"}</dd>
        </div>
      ))}
    </dl>
  );
}
