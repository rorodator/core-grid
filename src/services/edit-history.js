/**
 * Simple undo/redo stack for managed inline edits.
 */
export class EditHistory {
  constructor(limit = 100) {
    this.limit = limit;
    this.undoStack = [];
    this.redoStack = [];
  }

  /**
   * @param {{ rowIndex: number, field: string, oldValue: any, newValue: any }} entry
   */
  push(entry) {
    if (!entry || entry.oldValue === entry.newValue) return;
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  /** @returns {{ rowIndex: number, field: string, oldValue: any, newValue: any }|null} */
  undo() {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    this.redoStack.push(entry);
    return entry;
  }

  /** @returns {{ rowIndex: number, field: string, oldValue: any, newValue: any }|null} */
  redo() {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    this.undoStack.push(entry);
    return entry;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }
}
