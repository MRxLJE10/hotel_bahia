import { LoggerService } from '@nestjs/common';

// Logger que escribe una línea JSON por evento, para que Render y otras
// plataformas de logs puedan filtrar por nivel, contexto y mensaje.
export type LogSink = (line: string) => void;

const toStdout: LogSink = (line) => process.stdout.write(`${line}\n`);
const toStderr: LogSink = (line) => process.stderr.write(`${line}\n`);

const STACK_PATTERN = /\n\s+at\s/;

export class JsonLogger implements LoggerService {
  constructor(
    private readonly out: LogSink = toStdout,
    private readonly err: LogSink = toStderr,
  ) {}

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('info', message, optionalParams, this.out);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('warn', message, optionalParams, this.out);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('debug', message, optionalParams, this.out);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('verbose', message, optionalParams, this.out);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('error', message, optionalParams, this.err);
  }

  private emit(
    level: string,
    message: unknown,
    params: unknown[],
    sink: LogSink,
  ): void {
    const { stack, context } = splitParams(level, params);
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message: messageText(message),
    };
    if (context) entry.context = context;
    if (stack) entry.stack = stack;
    if (message instanceof Error && message.stack && !stack) {
      entry.stack = message.stack;
    }
    if (
      typeof message === 'object' &&
      message !== null &&
      !(message instanceof Error)
    ) {
      entry.data = message;
    }
    sink(JSON.stringify(entry));
  }
}

// Nest pasa el contexto como último parámetro y, en error(), el stack antes.
function splitParams(
  level: string,
  params: unknown[],
): { stack?: string; context?: string } {
  const strings = params.filter((p): p is string => typeof p === 'string');
  if (level !== 'error') {
    const context = strings.length ? strings[strings.length - 1] : undefined;
    return { context };
  }
  if (params.length >= 2) {
    return {
      stack: typeof params[0] === 'string' ? params[0] : undefined,
      context: typeof params[1] === 'string' ? params[1] : undefined,
    };
  }
  const only = params[0];
  if (typeof only === 'string' && STACK_PATTERN.test(only)) {
    return { stack: only };
  }
  return { context: typeof only === 'string' ? only : undefined };
}

function messageText(message: unknown): string {
  if (typeof message === 'string') return message;
  if (message instanceof Error) return message.message;
  try {
    return JSON.stringify(message) ?? String(message);
  } catch {
    return String(message);
  }
}
