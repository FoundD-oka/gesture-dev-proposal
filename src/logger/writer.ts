import { filterSensitiveData } from "./filter.js";

export type WriteFunction = (line: string) => void;

export class LogWriter {
  private writeFn: WriteFunction;
  private enableFilter: boolean;

  constructor(writeFn: WriteFunction, enableFilter = true) {
    this.writeFn = writeFn;
    this.enableFilter = enableFilter;
  }

  write(record: Record<string, unknown>): void {
    const processed = this.enableFilter
      ? filterSensitiveData(record)
      : record;
    const line = JSON.stringify(processed);
    this.writeFn(line + "\n");
  }
}
