// Runs PDF.js reading in a worker thread so the parent can stop it at a deadline or memory limit.
import { parentPort, workerData } from 'node:worker_threads'
import { readContent } from './content.ts'

const { bytes, maxPages } = workerData as { bytes: Uint8Array; maxPages: number }
parentPort!.postMessage(await readContent(bytes, maxPages))
