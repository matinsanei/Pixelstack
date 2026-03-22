import React from "react";

interface StepperProps {
  className?: string;
  children: React.ReactNode;
  currentStep?: number;
}

export const Stepper: React.FC<StepperProps> = ({
  className,
  children,
  currentStep,
}) => (
  <div className={className}>
    {typeof currentStep === "number" && (
      <div className="mb-2 text-xs text-primary-600">
        Current Step: {currentStep}
      </div>
    )}
    {children}
  </div>
);

interface StepperStepProps {
  children: React.ReactNode;
}

export const StepperStep: React.FC<StepperStepProps> = ({ children }) => (
  <div>{children}</div>
);

export default Stepper;