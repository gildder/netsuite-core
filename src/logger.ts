type Level = 'debug' | 'audit' | 'error' | 'emergency';
export type LogSink = Record<Level, (entry: { title: string; details: unknown }) => void>;

export function createLogger(sink: LogSink, scope: string) {
  const write = (level: Level) => (operation: string, details: unknown) => {
    sink[level]({ title: ('[' + scope + '] ' + operation).slice(0, 99), details });
  };

  return {
    debug: write('debug'),
    audit: write('audit'),
    error: write('error'),
    emergency: write('emergency')
  };
}
