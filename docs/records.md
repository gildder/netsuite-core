# Records, sublists and documents

Inject the native modules with `createRecord(record)` and `createFile(file)`.
Each operation returns a discriminated `Result`: check `ok` before using
`data`. Native failures do not expose private error details.

Use `records.load(type, id)` for an existing record or `records.create(type)`
for a new one. Both use standard mode. Handles expose `get(fieldId)`,
`set(fieldId, value)`, `lineCount(sublistId)`, `getLine(sublistId, fieldId, line)`
and `setLine(sublistId, fieldId, line, value)`. Line numbers start at zero.
Setters modify the in-memory record. Call `save()` explicitly after all
intended edits succeed; its success value is the record ID.

For a File Cabinet document, call `files.load(idOrPath)` or
`files.create({ name, fileType, contents, folder })`. Use the native file
type (for example, `file.Type.CSV`) and provide a destination folder for
new files you plan to save. `read()` returns the in-memory contents, not a
stream; it is subject to native getContents limits. Only `save()` writes
the file and returns the File Cabinet ID. Neither adapter retries a save.

The caller owns its script budget. For a batch, use the existing governance
service's `hasAtLeast(minimum)` before beginning each item; reserve enough
units to finish that item, including its explicit save.
