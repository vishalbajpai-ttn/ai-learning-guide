import { createOpenAI } from "@ai-sdk/openai";
import { generateText, streamText, type LanguageModel } from "ai";
import { env } from "../config/env.js";
import { mapToLlmError, withRetry } from "./errors.js";
import { logUsage } from "./usage.js";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

/** AI SDK v7: system text must use `instructions`, not `messages`. */
export function toSdkPrompt(messages: ChatMessage[]): {
  instructions?: string;
  messages: ConversationMessage[];
} {
  const systemParts: string[] = [];
  const conversation: ConversationMessage[] = [];
  for (const message of messages) {
    if (message.role === "system") {
      systemParts.push(message.content);
    } else {
      conversation.push({
        role: message.role,
        content: message.content,
      });
    }
  }
  return {
    instructions:
      systemParts.length > 0 ? systemParts.join("\n\n") : undefined,
    messages: conversation,
  };
}

function tokenCounts(usage: unknown): {
  promptTokens: number;
  completionTokens: number;
} {
  const u = usage as
    | {
        promptTokens?: number;
        completionTokens?: number;
        inputTokens?: number;
        outputTokens?: number;
      }
    | undefined;
  return {
    promptTokens: u?.promptTokens ?? u?.inputTokens ?? 0,
    completionTokens: u?.completionTokens ?? u?.outputTokens ?? 0,
  };
}

export function createLanguageModel(): LanguageModel {
  if (env.LLM_PROVIDER === "ollama") {
    const provider = createOpenAI({
      baseURL: `${env.OLLAMA_HOST.replace(/\/$/, "")}/v1`,
      apiKey: "ollama",
    });
    return provider(env.OLLAMA_MODEL);
  }
  const provider = createOpenAI({ apiKey: env.OPENAI_API_KEY! });
  return provider(env.OPENAI_MODEL);
}

export function mergeAbortSignals(...signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      return controller.signal;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), {
      once: true,
    });
  }
  return controller.signal;
}

export function requestAbortSignal(userSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(env.LLM_REQUEST_TIMEOUT_MS);
  return userSignal
    ? mergeAbortSignals(userSignal, timeoutSignal)
    : timeoutSignal;
}

export type CompleteOptions = {
  messages: ChatMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
  /** Test seam: inject a mock model instead of env provider. */
  model?: LanguageModel;
};

export async function complete(options: CompleteOptions): Promise<{
  text: string;
  modelId: string;
}> {
  const model = options.model ?? createLanguageModel();
  const modelId =
    env.LLM_PROVIDER === "ollama" ? env.OLLAMA_MODEL : env.OPENAI_MODEL;
  const signal = requestAbortSignal(options.abortSignal);
  const { instructions, messages } = toSdkPrompt(options.messages);

  const started = Date.now();

  try {
    const result = await withRetry(async () => {
      try {
        return await generateText({
          model,
          instructions,
          messages,
          temperature: options.temperature ?? env.LLM_COMPLETE_TEMPERATURE,
          maxOutputTokens: options.maxOutputTokens,
          abortSignal: signal,
        });
      } catch (error) {
        throw mapToLlmError(error);
      }
    });

    const tokens = tokenCounts(result.usage);
    logUsage({
      model: modelId,
      promptTokens: tokens.promptTokens,
      completionTokens: tokens.completionTokens,
      latencyMs: Date.now() - started,
    });

    return { text: result.text, modelId };
  } catch (error) {
    throw mapToLlmError(error);
  }
}

export type StreamChatOptions = {
  messages: ChatMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
  onToken?: (token: string) => void;
  /** Test seam: inject a mock model instead of env provider. */
  model?: LanguageModel;
};

export async function streamChat(
  options: StreamChatOptions,
): Promise<{ modelId: string }> {
  const model = options.model ?? createLanguageModel();
  const modelId =
    env.LLM_PROVIDER === "ollama" ? env.OLLAMA_MODEL : env.OPENAI_MODEL;
  const signal = requestAbortSignal(options.abortSignal);
  const { instructions, messages } = toSdkPrompt(options.messages);
  const started = Date.now();

  try {
    const result = streamText({
      model,
      instructions,
      messages,
      temperature: options.temperature ?? env.LLM_CHAT_TEMPERATURE,
      maxOutputTokens: options.maxOutputTokens,
      abortSignal: signal,
    });

    for await (const part of result.textStream) {
      options.onToken?.(part);
    }

    const usage = await result.usage;
    const tokens = tokenCounts(usage);
    logUsage({
      model: modelId,
      promptTokens: tokens.promptTokens,
      completionTokens: tokens.completionTokens,
      latencyMs: Date.now() - started,
    });

    return { modelId };
  } catch (error) {
    throw mapToLlmError(error);
  }
}