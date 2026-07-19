import { forwardRef } from "react";

const Input = forwardRef(function Input({ label, error, id, type = "text", ...rest }, ref) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label-text">
          {label}
        </label>
      )}
      <input
        id={id}
        ref={ref}
        type={type}
        className={`input-field ${error ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""}`}
        {...rest}
      />
      {error && <p className="error-text">{error}</p>}
    </div>
  );
});

export default Input;
