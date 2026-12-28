import { runAction } from './run.mjs'

const result = await runAction()
process.exit(result.exitCode)
