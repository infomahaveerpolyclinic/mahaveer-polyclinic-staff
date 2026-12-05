import React, { useEffect, useState } from "react";
import {
  LayoutDashboard, CalendarDays, HeartPulse, Pill, Receipt,
  Settings2, ChevronDown, LogOut, KeyRound, X,
} from "lucide-react";
import { Brand } from "./components/ui";
import { label } from "./api";

// Fewer visible navigation choices at once: all existing permissions and pages remain.
// Every route is placed in exactly one group; the active group expands automatically.
const GROUPS = [
  { id: "front", title: "Front desk", Icon: CalendarDays,
    keys: ["overview", "queue", "appointments", "patients", "requests", "refreshments"] },
  { id: "clinical", title: "Clinical care", Icon: HeartPulse,
    keys: ["crm", "doctors", "lab", "lab-exchange", "rehab"] },
  { id: "stock", title: "Pharmacy & stock", Icon: Pill,
    keys: ["pharmacy", "orders", "inventory", "purchases"] },
  { id: "finance", title: "Finance & reports", Icon: Receipt,
    keys: ["payment-review", "billing", "insights", "reports"] },
  { id: "manage", title: "Administration", Icon: Settings2,
    keys: ["catalog", "users", "operations", "settings", "alerts", "audit"] },
];
const homeRoute = "overview";
function groupFor(page) {
  return GROUPS.find((group) => group.keys.includes(page))?.id || "front";
}
export default function SidebarNav({ allowed, active, user, isOwner, mobile, onClose, navigate, onPassword, onLogout }) {
  const [expanded, setExpanded] = useState(() => groupFor(active));
  useEffect(() => setExpanded(groupFor(active)), [active]);
  const routeMap = new Map(allowed.map((route) => [route[0], route]));
  const available = GROUPS.map(group => ({
    ...group,
    pages: group.keys.map(key => routeMap.get(key)).filter(Boolean),
  })).filter(group => group.pages.length);
  const overview = routeMap.get(homeRoute);
  return (
    <aside className={"sidebar novo-sidebar " + (mobile ? "open" : "")} aria-label="Clinic navigation">
      <div className="novo-top">
        <Brand subtitle={isOwner ? "OWNER WORKSPACE" : "STAFF WORKSPACE"} />
        <button className="novo-close" onClick={onClose} aria-label="Close navigation"><X size={18} /></button>
      </div>
      <nav className="novo-menu" aria-label="Main pages">
        {overview && <button type="button" className={"novo-quick " + (active === homeRoute ? "active" : "")} aria-current={active === homeRoute ? "page" : undefined} onClick={() => navigate(homeRoute)}>
          <LayoutDashboard size={18}/><span>Overview</span>
        </button>}
        <div className="novo-nav-caption">WORKSPACES</div>
        {available.map(group => {
          const groupPages = group.pages.filter(page => page[0] !== homeRoute);
          if (!groupPages.length) return null;
          const groupActive = groupPages.some(page => page[0] === active);
          const isOpen = expanded === group.id;
          const Icon = group.Icon;
          return <div className={"novo-group " + (isOpen ? "open" : "") + (groupActive ? " has-active" : "")} key={group.id}>
            <button type="button" className="novo-group-toggle" aria-expanded={isOpen} aria-controls={"novo-group-" + group.id}
              onClick={() => setExpanded(isOpen ? "" : group.id)}>
              <Icon size={18}/><span>{group.title}</span><ChevronDown className="novo-chevron" size={16}/>
            </button>
            <div className="novo-subpages" id={"novo-group-" + group.id} hidden={!isOpen}>
              {groupPages.map(([key, title, Icon]) => <button type="button" key={key}
                onClick={() => navigate(key)} className={"novo-subpage " + (active === key ? "active" : "")}
                aria-current={active === key ? "page" : undefined}>
                <Icon size={16} strokeWidth={1.7}/><span>{title}</span>
              </button>)}
            </div>
          </div>;
        })}
      </nav>
      <div className="novo-bottom">
        <div className="novo-profile"><span className="novo-avatar">{user.name?.[0]?.toUpperCase() || "M"}</span>
          <div><strong>{user.name}</strong><small>{label(user.role)}</small></div>
        </div>
        <div className="novo-footer-actions">
          <button type="button" onClick={onPassword} title="Change password"><KeyRound size={17}/><span>Password</span></button>
          <button type="button" onClick={onLogout} title="Sign out"><LogOut size={17}/><span>Sign out</span></button>
        </div>
      </div>
    </aside>
  );
}
