import { handleAi } from '../server/ai-route.ts'

export function POST(request: Request) {
  return handleAi(request, process.env)
}
