export interface RuntimeSource {
  readonly executionContext: string;
  getCurrentScript(): {
    getParameter(options: { name: string }): string | string[] | number | boolean | Date | null | undefined;
  };
}

export function createRuntime(source: RuntimeSource) {
  return {
    context: () => source.executionContext,
    parameter: (name: string) => source.getCurrentScript().getParameter({ name })
  };
}

export interface RuntimeInfoSource {
  readonly executionContext: string;
  readonly accountId: string;
  readonly envType: string | number;
  getCurrentUser(): { id: number; role: number };
}

export function runtimeInfo(source: RuntimeInfoSource) {
  const user = source.getCurrentUser();
  return {
    accountId: source.accountId,
    environment: source.envType,
    context: source.executionContext,
    userId: user.id,
    roleId: user.role
  };
}
