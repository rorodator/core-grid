/* eslint-disable no-console */
/**
 * Logging utility for the grid. Emits logs to console and via a callback.
 * Levels: 'error' < 'warn' < 'info' < 'debug'
 */
const LEVELS = ['error', 'warn', 'info', 'debug'];

export class GridLogger {
  /**
   * @param {{ level?: 'error'|'warn'|'info'|'debug', emit?: Function }} [opts]
   */
  constructor({ level = 'warn', emit = () => {} } = {}) {
    this.level = LEVELS.includes(level) ? level : 'warn';
    this.emit = emit;
  }

  /** Updates the minimum level to log. */
  setLevel(level) {
    if (LEVELS.includes(level)) {
      this.level = level;
    }
  }

  /**
   * Logs a message at the given level and emits a structured payload.
   * @param {'error'|'warn'|'info'|'debug'} level
   * @param {string} message
   * @param {object} [meta]
   */
  log(level, message, meta = {}) {
    if (LEVELS.indexOf(level) > LEVELS.indexOf(this.level)) {
      return;
    }
    const payload = { level, message, meta, timestamp: Date.now() };
    if (typeof console[level] === 'function') {
      console[level](`[MyGRID:${level}] ${message}`, meta);
    } else {
      console.log(`[MyGRID:${level}] ${message}`, meta);
    }
    this.emit(payload);
  }

  /** Shorthand for log('error', ...) */
  error(message, meta) {
    this.log('error', message, meta);
  }

  /** Shorthand for log('warn', ...) */
  warn(message, meta) {
    this.log('warn', message, meta);
  }

  /** Shorthand for log('info', ...) */
  info(message, meta) {
    this.log('info', message, meta);
  }

  /** Shorthand for log('debug', ...) */
  debug(message, meta) {
    this.log('debug', message, meta);
  }
}

