/* eslint-disable no-console */
const LEVELS = ['error', 'warn', 'info', 'debug'];

export class GridLogger {
  constructor({ level = 'warn', emit = () => {} } = {}) {
    this.level = LEVELS.includes(level) ? level : 'warn';
    this.emit = emit;
  }

  setLevel(level) {
    if (LEVELS.includes(level)) {
      this.level = level;
    }
  }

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

  error(message, meta) {
    this.log('error', message, meta);
  }

  warn(message, meta) {
    this.log('warn', message, meta);
  }

  info(message, meta) {
    this.log('info', message, meta);
  }

  debug(message, meta) {
    this.log('debug', message, meta);
  }
}

