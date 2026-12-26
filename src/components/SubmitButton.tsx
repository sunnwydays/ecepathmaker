import { FC } from "react";
import { SubmitButtonProps } from "../types/types";
import { buttonDanger, buttonPrimary } from "../styles/ui";

const SubmitButton: FC<SubmitButtonProps & { variant?: 'primary' | 'danger' }> = ({
  children,
  additionalStyles,
  disabled,
  testId,
  variant = 'primary'
}) => {
  const variants = { primary: buttonPrimary, danger: buttonDanger };

  return (
    <button
      type="submit"
      className={`
        whitespace-nowrap
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100 disabled:active:scale-100
        ${variants[variant]}
        ${additionalStyles ?? ""}
      `}
      disabled={disabled}
      data-testid={testId}
    >
      {children}
    </button>
  );
};

export default SubmitButton;
