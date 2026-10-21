type StatusLevel = "info" | "success" | "danger";

// Statuses listed by the Region, shown as it sends them. Any other one keeps the neutral badge.
const STATUS_LEVELS: Record<string, StatusLevel> = {
  "demande déposée": "info",
  "demande en cours d'instruction": "success",
  "demande clôturée": "danger",
};

// A plain .badge: the Badge component has no outlined variant (see routes/index.css).
const BADGE_CLASSES = "badge rounded-pill bg-white text-nowrap";

type RequestStatusProps = {
  status: string;
};

export const RequestStatus = ({ status }: RequestStatusProps) => {
  const level = STATUS_LEVELS[status.toLocaleLowerCase("fr")];

  return (
    <span
      className={
        level ? `${BADGE_CLASSES} request-status-${level}` : BADGE_CLASSES
      }
    >
      {status}
    </span>
  );
};
