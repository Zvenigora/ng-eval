export type { EvalOptions, EvalKnownOptions } from './eval-options';
export { EvalContext } from './eval-context';
export { EvalResult } from './eval-result';
export { EvalState } from './eval-state';
export type { EvalLookup } from './eval-lookup';
export type { EvalMemberWrite } from './eval-member-write';
export { defaultParserOptions } from './parser-options';
export { type EvalTraceItem, EvalTrace } from './eval-trace';
export { EvalScope, type EvalScopeOptions } from './eval-scope';
export { EvalHooks, type EvalHookPhase, type EvalNodeHook, type EvalNodeHookEvent,
         type EvalReadHook, type EvalReadEvent, type EvalReadKind, type EvalNodeTiming,
         type EvalHookError, type EvalHookErrorPolicy, type Unsubscribe,
         ASYNC_HOOK_MESSAGE, EMPTY_COMPLETION } from './eval-hooks';
export { createTimingHook, type EvalTimingHook } from './hooks/timing-hook';
export { createDependencyTracker, type EvalDependencyTracker } from './hooks/dependency-tracker';
