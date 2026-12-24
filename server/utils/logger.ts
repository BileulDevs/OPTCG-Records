import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { createLogger, format, transports } from 'winston'

const FILE = 'app.log'
const MAX_FILE_BYTES = 5 * 1024 * 1024
const MAX_FILES = 10
const MAX_PATH_LENGTH = 300
/** Lines waiting for the disk; past it they only go to the output. */
const MAX_WAITING = 1000

/** A client chooses the length of its URL: long ones would push the older lines out. */
const shortPath = format((info) =>
  typeof info.path === 'string'
    ? { ...info, path: info.path.slice(0, MAX_PATH_LENGTH) }
    : info,
)

/** One JSON line per entry, in the server's output and, with LOG_DIR, in app.log (docs/deployment.md). */
export const logger = createLogger({
  level: 'info',
  format: format.combine(shortPath(), format.timestamp(), format.json()),
  transports: [new transports.Console()],
})

/**
 * Fed by hand rather than as a second transport: Winston hides the errors of its file, and one
 * that no longer writes would silence the output too.
 */
function writeTo(dirname: string): void {
  try {
    appendFileSync(join(dirname, FILE), '')
  } catch (error) {
    logger.error({
      message: `No log file: ${describeError(error).message}`,
    })
    return
  }
  const file = new transports.File({
    dirname,
    filename: FILE,
    maxsize: MAX_FILE_BYTES,
    maxFiles: MAX_FILES,
    tailable: true,
  })
  file.on('error', (error: Error) =>
    process.stderr.write(`Cannot write the log: ${error.message}\n`),
  )
  logger.on('data', (entry) => {
    if (file.writableLength < MAX_WAITING) file.write(entry)
  })
}

if (process.env.LOG_DIR) writeTo(process.env.LOG_DIR)

/** The original error when this one wraps it, as h3 does. */
export const originOf = (thrown: unknown): unknown =>
  thrown instanceof Error && thrown.cause instanceof Error
    ? thrown.cause
    : thrown

export function describeError(thrown: unknown): {
  message: string
  stack?: string
} {
  const origin = originOf(thrown)
  return origin instanceof Error
    ? {
        message: origin.message.trim() || `${origin.name} without a message`,
        stack: origin.stack,
      }
    : { message: String(origin) }
}
