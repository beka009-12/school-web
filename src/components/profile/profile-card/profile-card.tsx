import type { ProfileUser } from "@/src/features/profile/profile-types"
import styles from "./profile-card.module.scss"

interface ProfileCardLabels {
  teacherRole: string
  directorRole: string
  phone: string
  active: string
}

interface ProfileCardProps {
  profile: ProfileUser
  labels: ProfileCardLabels
}

export function ProfileCard({ profile, labels }: ProfileCardProps) {
  const initials = `${profile.firstName[0]}${profile.lastName[0]}`.toUpperCase()
  const role = profile.role === "admin" ? labels.directorRole : labels.teacherRole

  return (
    <section className={styles.card} aria-label={`${profile.firstName} ${profile.lastName}`}>
      <span className={styles.binding} aria-hidden="true" />
      <div className={styles.avatar} aria-hidden="true">{initials}</div>
      <div className={styles.identity}>
        <span className={styles.role}>{role}</span>
        <h2>{profile.firstName}<br />{profile.lastName}</h2>
      </div>
      <dl className={styles.details}>
        <div>
          <dt>{labels.phone}</dt>
          <dd>{profile.phone}</dd>
        </div>
        <div>
          <dt>{labels.active}</dt>
          <dd className={styles.status}><span aria-hidden="true" />{labels.active}</dd>
        </div>
      </dl>
    </section>
  )
}
