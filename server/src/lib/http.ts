export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, errors?: Record<string, string>) =>
  new ApiError(400, message, "BAD_REQUEST", errors);
export const forbidden = (message = "You do not have access to this resource.") =>
  new ApiError(403, message, "FORBIDDEN");
export const notFound = (what: string) => new ApiError(404, `${what} not found.`, "NOT_FOUND");
export const conflict = (message: string, code = "CONFLICT") => new ApiError(409, message, code);
