import { CoreError } from './errors';
import { failure, Result, success } from './result';

export type FieldValue = string | number | boolean | Date | string[] | number[] | null;

interface Field { fieldId: string }
interface Line extends Field { sublistId: string; line: number }

interface NativeRecord {
  getValue(options: Field): FieldValue;
  setValue(options: Field & { value: FieldValue }): unknown;
  getLineCount(options: { sublistId: string }): number;
  getSublistValue(options: Line): FieldValue;
  setSublistValue(options: Line & { value: FieldValue }): unknown;
  save(): number;
}

export interface RecordSource {
  create(options: { type: string; isDynamic: false }): NativeRecord;
  load(options: { type: string; id: string | number; isDynamic: false }): NativeRecord;
}

function attempt<T>(action: () => T): Result<T> {
  try { return success(action()); }
  catch (cause) { return failure(cause); }
}

function address(sublistId: string, fieldId: string, line: number): Line {
  if (!Number.isSafeInteger(line) || line < 0) {
    throw new CoreError('INVALID_LINE', 'Line must be a non-negative integer.');
  }
  return { sublistId, fieldId, line };
}

function handle(record: NativeRecord) {
  return {
    get: (fieldId: string) => attempt(() => record.getValue({ fieldId })),
    set: (fieldId: string, value: FieldValue) => attempt(() => { record.setValue({ fieldId, value }); }),
    lineCount: (sublistId: string) => attempt(() => record.getLineCount({ sublistId })),
    getLine: (sublistId: string, fieldId: string, line: number) =>
      attempt(() => record.getSublistValue(address(sublistId, fieldId, line))),
    setLine: (sublistId: string, fieldId: string, line: number, value: FieldValue) =>
      attempt(() => { record.setSublistValue({ ...address(sublistId, fieldId, line), value }); }),
    save: () => attempt(() => record.save())
  };
}

export function createRecord(source: RecordSource) {
  return {
    create: (type: string) => attempt(() => handle(source.create({ type, isDynamic: false }))),
    load: (type: string, id: string | number) => attempt(() => handle(source.load({ type, id, isDynamic: false })))
  };
}
