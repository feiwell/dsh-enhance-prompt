import type {} from '@deepseek-ai/dsh-llm/types'

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap {
    'enhance-prompt': true
  }
}
