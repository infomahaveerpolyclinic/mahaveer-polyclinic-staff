import React, { useState } from "react";
import { Button, Empty, PageHead } from "./components/ui";
import { PatientForm } from "./components/PatientForms";
import { NewAppointment } from "./components/AppointmentForms";
import { LabOrderForm, RehabForm } from "./components/ClinicalForms";
import { PharmacySale } from "./components/FinanceForms";
import { ExpenseForm, PurchaseForm, RefreshmentProductForm } from "./OpsPages";
import { canUsePage } from "./PageAccess";

export function WriteOnlyPage({ page, title, user, catalog, notify, refresh }) {
  const [open, setOpen] = useState(false);
  const actions = {
    patients: ["Register patient", PatientForm],
    appointments: user.role === "receptionist" && canUsePage(user, "patients", "read") && ["Book appointment", NewAppointment],
    lab: canUsePage(user, "patients", "read") && ["Create lab order", LabOrderForm],
    pharmacy: canUsePage(user, "patients", "read") && ["New OTC sale", PharmacySale],
    purchases: ["inventory", "pharmacy"].includes(user.role) && ["Receive against bill", PurchaseForm],
    inventory: canUsePage(user, "purchases", "write") && ["Receive stock", PurchaseForm],
    insights: ["Record expense", ExpenseForm],
    refreshments: ["Add product", RefreshmentProductForm],
    rehab: canUsePage(user, "patients", "read") && ["Create plan", RehabForm],
  };
  const action = actions[page];
  const Editor = action?.[1];
  return (
    <>
      <PageHead title={title} description="Write only" />
      {Editor ? (
        <div className="panel write-workspace">
          <Button onClick={() => setOpen(true)}>{action[0]}</Button>
        </div>
      ) : (
        <Empty title="This workspace requires a record selection"
          text="Ask the owner for read and write access to open records and perform actions here." />
      )}
      {Editor && open && <Editor
        catalog={catalog}
        writeOnly
        onClose={() => setOpen(false)}
        onSaved={(result) => {
          setOpen(false);
          refresh();
          notify(typeof result === "string" ? result : "Clinic record saved");
        }}
      />}
    </>
  );
}
