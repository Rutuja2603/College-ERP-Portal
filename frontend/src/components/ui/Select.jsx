import { forwardRef } from "react";

const Select = forwardRef(function Select(
  { label, error, id, children, placeholder, ...rest },
  ref
) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label-text">
          {label}
        </label>
      )}
      <select
        id={id}
        ref={ref}
        className={`input-field ${error ? "border-red-400" : ""}`}
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {children}
      </select>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
});

export default Select;
