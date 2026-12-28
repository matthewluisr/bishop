// Runs one of the TypeScript files in this folder with the site's own sources: `npm run bake`, `npm run stills`. Names after it limit it to those things.
import { runnerImport } from 'vite'
const [, , what, ...only] = process.argv
const { module } = await runnerImport(`${import.meta.dirname}/${what}.ts`, { configFile: false, logLevel: 'error' })
await module[what](only)
process.exit()
