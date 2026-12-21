// Strict CSP disallows runtime compilation. Use Zod's standard interpreter.
import { config } from 'zod'
config({ jitless: true })
