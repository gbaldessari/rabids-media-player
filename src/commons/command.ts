export const inApp = () => "__TAURI_INTERNALS__" in window;

export function failure(err: unknown) {
  if (typeof err === "string" && err.trim()) return err;
  if (err instanceof Error && err.message.trim()) return err.message;
  return "No se pudo abrir la imagen";
}
