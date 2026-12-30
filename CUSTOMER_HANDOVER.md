# SwiftShip | Customer Handover

To: VP of Operations, SwiftShip

From: Priyangshu Ghosh

## 1. Executive Diagnosis and Recovery Opportunity

Start with a 30-day pilot that pursues valid billing disputes while Operations investigates repeat delivery misses. The synthetic review flagged **$26,101.57 at risk**. That included $10,530.04 in potentially disputable charges, $15,286.53 in modeled delivery penalties, and $285.00 in estimated handling costs. Thirty of 126 eligible orders missed their delivery commitment (23.81%). Begin with invoices that Finance can match to an agreed rate, then use verified customer records to size the monthly opportunity. The demo shows potential exposure. Confirmed recovery requires a posted credit or payment tied to the original case.

## 2. Day 1 Operational Plan

Have Finance and Operations review one invoice discrepancy and one missed delivery together. The Control Tower shows the order, tracking events, and invoice side by side, with drafts the team can review before contacting a carrier or customer. Start with Bridgeway Freight if its invoices, rate cards, and tracking history are available. It had the largest synthetic exposure. Check shipment volume and breach rates before drawing conclusions about performance. If Bridgeway cannot supply complete records promptly, choose a carrier with clearer evidence and an available contact.

## 3. Weeks 2–4 Implementation Plan

- **Week 2.** IT approves a private pilot and read-only access. The ERP owner supplies order IDs, delivery promises, and cancellations. Finance provides effective rate cards, invoices, credits, and settlement records. Carrier Operations confirms access to event history, delivery logs, and resends. Engineering checks import totals and joins against the source extracts.
- **Week 3.** Finance reviews the agreed invoice sample and raises supported disputes through the existing carrier contact. Give the carrier the invoice reference and rate comparison so they can investigate without a second evidence request. Operations tests one change to prevent a recurring missed delivery.
- **Week 4.** Expand only after two consecutive weekly checks reconcile to source totals, Finance completes the invoice review, and open issues have named owners. Finance, Operations, and IT approve expansion together.

## 4. Carrier Feed Outage Runbook

Investigate after one missed expected feed interval and escalate after two. Escalate sooner for critical shipments. Operations owns the incident. IT compares the last successful import with carrier delivery logs, and the carrier contact confirms the gap. Mark affected tracking as stale and communicate the last verified status. Ask Customer Support to prioritize shipments with a delivery promise at risk. After service resumes, request the missing events and replay them using the original event IDs. Check batch counts, recent tracking, and affected exceptions before closing the incident. Arrange live alerting and carrier resends as part of the pilot setup.

## 5. Quarantine Management Runbook

Data Operations reviews new rejects the same business day. Escalate three failures on the same field in one batch or any item open longer than one business day. Notify IT immediately if a whole feed fails or a critical shipment or payment is blocked. Inspect the original record and the rejection reason. Correct a field only when source evidence supports the change, then validate, replay, and check the result. Send repeated format failures to the source owner for a shared fix.

## 6. 30-Day Success Metrics

- **Finance, weekly.** Review every invoice in the agreed sample. Record the evidence and decision for each discrepancy. Agree a dollar target after validating the charges. Report pending disputes separately from posted credits or cash received, and match each confirmed amount to an invoice and case.
- **Operations, weekly.** Establish the live breach rate by tier in Week 2. Test one preventive change and compare the results using the same eligibility rules.
- **IT and Data Operations, daily.** Log every missed feed interval and track same-day quarantine triage against import timestamps and queue history. Bring unresolved incidents to the weekly review.
