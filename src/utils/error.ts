export type ErrorDetail = { field?: string; message: string; code?: string };

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "AppError";
  }

  static validation(details: ErrorDetail[], message = "Data tidak valid") {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }
  static unauthenticated(message = "Anda belum login atau token tidak valid") {
    return new AppError(401, "UNAUTHENTICATED", message);
  }
  static forbidden(message = "Anda tidak berhak mengakses sumber daya ini") {
    return new AppError(403, "FORBIDDEN", message);
  }
  static notFound(message = "Data tidak ditemukan") {
    return new AppError(404, "NOT_FOUND", message);
  }
  static conflict(message: string, code = "CONFLICT") {
    return new AppError(409, code, message);
  }
  // Aturan bisnis dilanggar (422). `rule` = kode spesifik, mis. PERIODE_TUTUP.
  static businessRule(rule: string, message: string) {
    return new AppError(422, "BUSINESS_RULE", message, [{ code: rule, message }]);
  }
}