export function focusFirstInvalidField(errors: Record<string, unknown>) {
  const [name] = Object.keys(errors)
  if (name) document.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus()
}
