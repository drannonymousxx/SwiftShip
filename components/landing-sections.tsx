import { ChevronDown, Database, FileSearch, Waypoints } from "lucide-react";
import { CustomerProfiles } from "./customer-profiles";

import styles from "./landing-sections.module.css";

const screens = [
  {
    label: "Overview", icon: Waypoints, title: "See what needs attention",
    description: "Start with exposure and SLA performance, then narrow down by carrier, customer tier or exception type.",
    rows: [{ label: "Total exposure", value: "$26,101.57" }, { label: "SLA breach rate", value: "23.81%" }],
  },
  {
    label: "Exception detail", icon: FileSearch, title: "Check the evidence",
    description: "Compare the promise, the tracking history and the charge before deciding what to do next.",
    rows: [{ label: "Order", value: "SS-0006" }, { label: "Finding", value: "SLA breach" }],
  },
  {
    label: "Data Health", icon: Database, title: "Fix the rejected record",
    description: "See why a row was rejected, validate a correction and replay it while preserving the original.",
    rows: [{ label: "Record", value: "SS-BAD-CARRIER" }, { label: "Reason", value: "Missing carrier" }],
  },
];

const questions = [
  { title: "What does SwiftShip reconcile?", answer: "The Control Tower matches ERP orders, carrier tracking events and billing records. It flags missed SLAs, overcharges, stalled shipments, and unmatched or contradictory records." },
  { title: "Can I try the dashboard without signing in?", answer: "Yes. Open Control Tower creates an anonymous demo session with synthetic data. You do not need an account or an API key." },
  { title: "What does total financial exposure mean?", answer: "Exposure combines modeled SLA penalties, disputable charges and estimated handling costs for the selected analysis window. The demo does not track actual settlements." },
  { title: "What happens when a source record is rejected?", answer: "Data Health shows the validation reason and preserves the original row. You can validate and replay supported corrections within your demo session." },
  { title: "Are dispute notices or customer updates sent automatically?", answer: "The Control Tower prepares drafts from the available evidence. Your team reviews and sends them through its own channels." },
];

export function MobileWorkspace() {
  return <section className={`landing-section ${styles.mobileWorkspace}`} aria-labelledby="mobile-workspace-title">
    <header>
      <h2 id="mobile-workspace-title" tabIndex={-1}>Take the investigation with you</h2>
      <p>Three views from the synthetic demo.</p>
    </header>
    <div className={styles.screens}>
      {screens.map(({ label, icon: Icon, title, description, rows }) => <article key={label}>
        <div className={styles.phoneStage}>
          <div className={styles.phone}>
            <div className={styles.phoneCamera} aria-hidden />
            <div className={styles.phoneTitle}><Icon size={15} aria-hidden />{label}</div>
            <dl>{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
          </div>
        </div>
        <div className={styles.screenCaption}><h3>{title}</h3><p>{description}</p></div>
      </article>)}
    </div>
  </section>;
}

export function CustomerRoles() {
  return <section className={`landing-section ${styles.customers}`} aria-labelledby="customer-roles-title">
    <header>
      <h2 id="customer-roles-title" tabIndex={-1}>For the teams behind every shipment</h2>
      <p>Finance, operations and support can work from the same order, tracking and billing evidence.</p>
      <p className={styles.profileDisclosure}>Illustrative profiles from the synthetic demo.</p>
    </header>
    <CustomerProfiles />
  </section>;
}

export function ProductFaq() {
  return <section className={styles.faq} aria-labelledby="faq-title">
    <div className={`landing-section ${styles.faqInner}`}>
      <h2 id="faq-title" tabIndex={-1}>Frequently asked questions</h2>
      <div className="landing-faq">
        {questions.map(({ title, answer }) => <details className={styles.question} key={title}>
          <summary>{title}<ChevronDown size={18} aria-hidden /></summary>
          <p>{answer}</p>
        </details>)}
      </div>
    </div>
  </section>;
}
