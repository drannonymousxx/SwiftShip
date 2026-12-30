import Image from "next/image";

import styles from "./customer-profiles.module.css";

const profiles = [
  [
    { name: "Maya Rao", role: "Carrier billing analyst", photo: 1, note: "The invoice says one thing and the contract says another. I need both in front of me before I raise a dispute." },
    { name: "Jon Bell", role: "Operations lead", photo: 2, note: "When a shipment misses its window, I start with the last carrier scan and the original delivery promise." },
    { name: "Amara Okafor", role: "Data operations analyst", photo: 3, note: "If a row is rejected, I want the exact field and the original payload before I correct and replay it." },
  ],
  [
    { name: "Daniel Park", role: "Customer support lead", photo: 4, note: "A customer update starts with what we know: the order reference, last known status and when it was recorded." },
    { name: "Sofia Marin", role: "Finance operations lead", photo: 5, note: "I look at the highest-value cases first, then separate modeled penalties from charges we can dispute." },
    { name: "Owen Clarke", role: "Carrier operations analyst", photo: 6, note: "After an issue is escalated, the audit history should show who changed it and why." },
  ],
] as const;

export function CustomerProfiles() {
  return <div className={styles.profiles}>
    <div className={styles.columns}>
      {profiles.map((column, index) => <div className={styles.window} key={column[0].name}>
        <div className={styles.track} data-direction={index === 0 ? "up" : "down"}>
          {[false, true].map(copy => <div className={styles.group} data-copy={copy} aria-hidden={copy || undefined} key={String(copy)}>
            {column.map(profile => <figure className={styles.profile} key={profile.name}>
              <blockquote>{profile.note}</blockquote>
              <figcaption>
                <Image unoptimized src={`/demo-profiles/profile-${profile.photo}.webp`} width={36} height={36} alt="" />
                <div><strong>{profile.name}</strong><span>{profile.role}</span></div>
              </figcaption>
            </figure>)}
          </div>)}
        </div>
      </div>)}
    </div>
  </div>;
}
