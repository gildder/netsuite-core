import { failure, Result, success } from './result';

export interface DocumentOptions<FileType extends string | number> {
  name: string;
  fileType: FileType;
  contents?: string;
  folder?: number;
}

interface NativeFile {
  getContents(): string;
  save(): number;
}

export interface FileSource<FileType extends string | number> {
  create: (options: DocumentOptions<FileType>) => NativeFile;
  load(options: { id: string | number }): NativeFile;
}

function attempt<T>(action: () => T): Result<T> {
  try { return success(action()); }
  catch (cause) { return failure(cause); }
}

function handle(file: NativeFile) {
  return {
    read: () => attempt(() => file.getContents()),
    save: () => attempt(() => file.save())
  };
}

export function createFile<FileType extends string | number>(source: FileSource<FileType>) {
  return {
    create: (options: DocumentOptions<FileType>) => attempt(() => handle(source.create(options))),
    load: (id: string | number) => attempt(() => handle(source.load({ id })))
  };
}
