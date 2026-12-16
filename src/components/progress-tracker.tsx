"use client";

type Props = {
  kycStatus: string;
  loans: { status: string }[];
  onGo: (section: string) => void;
};

type StepState = "done" | "wait" | "todo";

export default function ProgressTracker({ kycStatus, loans, onGo }: Props) {
  const hasApp = loans.length > 0;
  const approved = loans.some((l) => l.status === "approved");
  const pending = loans.some((l) => l.status === "pending");

  const steps: {
    title: string;
    state: StepState;
    note: string;
    cta?: { label: string; go: string };
  }[] = [
    {
      title: "Identity check",
      state:
        kycStatus === "approved"
          ? "done"
          : kycStatus === "pending"
            ? "wait"
            : "todo",
      note:
        kycStatus === "approved"
          ? "Verified"
          : kycStatus === "pending"
            ? "In review"
            : "Verify who you are",
      cta: { label: "Start identity check", go: "kyc" },
    },
    {
      title: "Application",
      state: hasApp ? "done" : "todo",
      note: hasApp ? `${loans.length} submitted` : "Share your loan details",
      cta: { label: "Start application", go: "apply" },
    },
    {
      title: "Review",
      state: hasApp && !pending ? "done" : pending ? "wait" : "todo",
      note: pending
        ? "Being reviewed"
        : hasApp
          ? "Decision recorded"
          : "Starts after you apply",
      cta: { label: "View my loans", go: "loans" },
    },
    {
      title: "Approved",
      state: approved ? "done" : "todo",
      note: approved ? "You have an approved loan" : "Not yet",
      cta: { label: "View my loans", go: "loans" },
    },
  ];

  const currentIdx = steps.findIndex((s) => s.state !== "done");

  return (
    <ol className="tracker">
      {steps.map((s, i) => {
        const isCurrent = i === currentIdx;
        return (
          <li
            key={s.title}
            className={`trk ${s.state === "done" ? "done" : ""} ${isCurrent ? "current" : ""}`}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span className="trk-dot" aria-hidden="true">
              {s.state === "done" ? "✓" : i + 1}
            </span>
            <div className="trk-text">
              <b>{s.title}</b>
              <span>{s.note}</span>
              {isCurrent && s.cta && s.state !== "wait" && (
                <button
                  type="button"
                  className="button-outline trk-cta"
                  onClick={() => onGo(s.cta!.go)}
                >
                  {s.cta.label} →
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
