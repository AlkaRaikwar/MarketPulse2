export default function FormError({ message }) {
  return message ? <div className="alert alert-danger py-2" role="alert">{message}</div> : null;
}

export const fieldErr = (errors, name) =>
  errors[name] ? <div className="invalid-feedback d-block">{errors[name]}</div> : null;
