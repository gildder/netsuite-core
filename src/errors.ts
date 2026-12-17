export class CoreError extends Error {
  constructor(readonly code: string, publicMessage: string) {
    super(publicMessage);
    this.name = 'CoreError';
  }
}
