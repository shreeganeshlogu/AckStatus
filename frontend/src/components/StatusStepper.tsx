interface StatusStepperProps {
  steps: string[];
  currentStep: number;
}

export default function StatusStepper({ steps, currentStep }: StatusStepperProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
      {steps.map((step, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <div
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "12px",
              fontWeight: "bold",
              background: i <= currentStep ? "#16213e" : "#ddd",
              color: i <= currentStep ? "#fff" : "#666",
            }}
          >
            {i + 1}
          </div>
          <span style={{ fontSize: "12px", color: i <= currentStep ? "#16213e" : "#999" }}>
            {step}
          </span>
          {i < steps.length - 1 && (
            <div
              style={{
                width: "24px",
                height: "2px",
                background: i < currentStep ? "#16213e" : "#ddd",
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
