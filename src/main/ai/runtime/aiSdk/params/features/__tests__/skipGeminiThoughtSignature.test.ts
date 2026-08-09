import type { LanguageModelV3CallOptions } from '@ai-sdk/provider'
import type { LanguageModelMiddleware } from 'ai'
import { describe, expect, it } from 'vitest'

import { skipGeminiThoughtSignatureFeature } from '../skipGeminiThoughtSignature'

async function getMiddleware(): Promise<LanguageModelMiddleware> {
  const [plugin] = skipGeminiThoughtSignatureFeature.contributeModelAdapters!({} as never)
  const context: { middlewares?: LanguageModelMiddleware[] } = {}
  await plugin.configureContext!(context as never)
  return context.middlewares![0]
}

async function transform(params: LanguageModelV3CallOptions): Promise<LanguageModelV3CallOptions> {
  const middleware = await getMiddleware()
  return middleware.transformParams!({ params, type: 'generate', model: {} as never })
}

describe('skipGeminiThoughtSignatureFeature', () => {
  it('applies to Gemini 2.5 models, which also require a thought signature for tool calls', () => {
    expect(skipGeminiThoughtSignatureFeature.applies!({ model: { id: 'gemini::gemini-2.5-flash' } } as never)).toBe(
      true
    )
  })

  it('adds the Gemini skip signature to an MCP tool call without mutating the original prompt', async () => {
    const params: any = {
      prompt: [
        {
          role: 'assistant' as const,
          content: [
            {
              type: 'tool-call' as const,
              toolCallId: 'call_1',
              toolName: 'mcp__cherry-tools__web_search',
              input: { query: 'Cherry Studio' },
              providerOptions: { openaiCompatible: { existing: true } }
            }
          ]
        }
      ]
    }

    const transformed = await transform(params as never)
    const part = ((transformed as any).prompt[0] as any).content[0]

    expect(part.providerOptions).toEqual({
      openaiCompatible: {
        existing: true,
        extra_content: { google: { thought_signature: 'skip_thought_signature_validator' } }
      }
    })
    expect((params.prompt[0] as any).content[0].providerOptions).toEqual({ openaiCompatible: { existing: true } })
  })
})
