import React, { useEffect, useRef, useState } from "react";
import { LogOut, KeyRound, X, Search } from "lucide-react";
import { label } from "./api";

const groups = [
  ["Daily operations", ["overview", "queue", "appointments", "patients", "requests", "refreshments"]],
  ["Clinical services", ["crm", "doctors", "lab", "lab-exchange", "rehab"]],
  ["Pharmacy & stock", ["orders", "pharmacy", "inventory", "products", "purchases"]],
  ["Billing & reporting", ["payment-review", "billing", "insights", "reports"]],
  ["Administration", ["catalog", "users", "operations", "settings", "alerts", "audit"]],
];

export default function SidebarNav({ allowed, active, user, isOwner, mobile, onClose, navigate, onPassword, onLogout }) {
  const [search, setSearch] = useState("");
  const selected = useRef(null);
  const close = useRef(null);
  const menu = useRef(null);
  const routeMap = new Map(allowed.map((route) => [route[0], route]));
  const filter = search.trim().toLowerCase();
  const available = groups.map(([title, keys]) => ({
    title,
    routes: keys.map((key) => routeMap.get(key)).filter((route) =>
      route && (route[1].toLowerCase().includes(filter) || title.toLowerCase().includes(filter))),
  })).filter(({ routes }) => routes.length);

  useEffect(() => {
    if (mobile) close.current?.focus();
  }, [mobile]);

  useEffect(() => {
    if (selected.current && menu.current) {
      const itemBounds = selected.current.getBoundingClientRect();
      const menuBounds = menu.current.getBoundingClientRect();
      if (itemBounds.bottom > menuBounds.bottom || itemBounds.top < menuBounds.top) {
        menu.current.scrollTop += itemBounds.top - menuBounds.top - 26;
      }
    }
  }, [active, mobile]);

  return (
    <aside id="clinic-navigation" className={"sidebar clinic-sidebar " + (mobile ? "open" : "")} aria-label="Clinic navigation">
      <div className="rail-brand">
        <img src="/favicon.svg" width="32" height="32" alt="" />
        <div><strong>Mahaveer Polyclinic</strong><small>{isOwner ? "Admin" : "Staff portal"}</small></div>
        <button type="button" className="rail-close" ref={close} onClick={onClose} aria-label="Close navigation"><X size={17} /></button>
      </div>
      {allowed.length > 10 && (
        <label className="rail-search">
          <Search size={14} aria-hidden="true" />
          <input type="search" aria-label="Find a page" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a page" />
        </label>
      )}
      <nav ref={menu} className="rail-links" aria-label="Main pages">
        {available.map(({ title, routes }) => (
          <section className="rail-group" key={title} aria-label={title}>
            <h2>{title}</h2>
            {routes.map(([key, title, Icon]) => (
              <button type="button" key={key} ref={active === key ? selected : undefined}
                onClick={() => { setSearch(""); navigate(key); }}
                aria-current={active === key ? "page" : undefined}>
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" /><span>{title}</span>
              </button>
            ))}
          </section>
        ))}
        {!available.length && <p role="status" className="rail-no-match">No matching pages.</p>}
      </nav>
      <div className="rail-footer">
        <span className="rail-initial" aria-hidden="true">{user.name?.[0]?.toUpperCase() || "M"}</span>
        <div className="rail-account"><strong title={user.name}>{user.name}</strong><small>{label(user.role)}</small></div>
        <button type="button" onClick={onPassword} title="Change password" aria-label="Change password"><KeyRound size={16} /></button>
        <button type="button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button>
      </div>
    </aside>
  );
}
