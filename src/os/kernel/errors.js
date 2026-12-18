// Error types of the TapeMind OS sandbox runtime. Each carries a stable code for tests and evidence.
export class OsError extends Error {
  constructor(code, message, detail = null) { super(message); this.name = 'OsError'; this.code = code; this.detail = detail; }
}
export class PermissionDenied extends OsError { constructor(m, d) { super('PERMISSION_DENIED', m, d); this.name = 'PermissionDenied'; } }
export class LiveActionDisabled extends OsError { constructor(m, d) { super('LIVE_ACTION_DISABLED', m, d); this.name = 'LiveActionDisabled'; } }
export class EmergencyStopped extends OsError { constructor(m, d) { super('EMERGENCY_STOP_ACTIVE', m, d); this.name = 'EmergencyStopped'; } }
export class ResourceLimit extends OsError { constructor(m, d) { super('RESOURCE_LIMIT', m, d); this.name = 'ResourceLimit'; } }
export class InvalidInput extends OsError { constructor(m, d) { super('INVALID_INPUT', m, d); this.name = 'InvalidInput'; } }
export class HumanControlRequired extends OsError { constructor(m, d) { super('HUMAN_CONTROL_REQUIRED', m, d); this.name = 'HumanControlRequired'; } }

/** Throw InvalidInput unless cond holds. */
export function need(cond, message, detail) { if (!cond) throw new InvalidInput(message, detail); }
