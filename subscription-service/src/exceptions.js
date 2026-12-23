// Exception domain dengan status HTTP, diterjemahkan error handler
// terpusat menjadi envelope { message }.
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class ValidationError extends ApiError {
  constructor(message) {
    super(422, message);
  }
}

class NotFoundError extends ApiError {
  constructor(message) {
    super(404, message);
  }
}

class ConflictError extends ApiError {
  constructor(message) {
    super(409, message);
  }
}

class UnauthorizedError extends ApiError {
  constructor(message) {
    super(401, message);
  }
}

module.exports = {
  ApiError,
  ValidationError,
  NotFoundError,
  ConflictError,
  UnauthorizedError,
};