import { Component, DestroyRef, inject, signal } from '@angular/core';
import { createAsyncRuleEngine } from '@zvenigora/ng-eval-rules';
import type { RuleEngineReport } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

interface Order {
  id: string;
  scoreMs: number;
  saveMs: number;
}

/** An event the page or the sink emitted, and what the page has heard of it since. */
interface Line {
  readonly event: string;
  readonly depth: number;
  readonly state: string;
  readonly ended: boolean;
  /** The Cancel button's, and the signal of the event's chain. */
  readonly controller: AbortController;
  readonly chain: AbortSignal;
}

/** Settles after `ms`, or rejects with the signal's reason when it aborts first. */
const wait = (ms: number, abort?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    abort?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(abort.reason);
    });
  });

/** What a report says became of its event. */
const endOf = ({ cancelled, error, outcome, runs }: RuleEngineReport): string => {
  if (cancelled) {
    return `cancelled, ${(error as DOMException).name}, outcome ${outcome}`;
  }
  return runs.length === 0 ? 'ended, no rule ran' : outcome;
};

@Component({
  selector: 'demo-rules-async-engine',
  template: `
    <p>
      <label>Timeout, in ms, or empty for none <input #timeoutBox class="timeout" type="number" min="0" /></label>
      <button type="button" class="emit" (click)="emit(timeoutBox.value)">Emit order-changed</button>
    </p>
    <table>
      <thead>
        <tr><th>#</th><th>Event</th><th>Depth</th><th>State</th><th></th></tr>
      </thead>
      <tbody>
        @for (line of lines(); track $index) {
          <tr>
            <td>{{ $index + 1 }}</td>
            <td>{{ line.event }}</td>
            <td>{{ line.depth }}</td>
            <td>{{ line.state }}</td>
            <td>
              @if (!line.ended && !line.chain.aborted) {
                <button type="button" class="cancel" (click)="line.controller.abort()">Cancel</button>
              }
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class RulesAsyncEngineExample {
  private readonly order = inject(DATA) as Order;

  readonly lines = signal<readonly Line[]>([]);

  private readonly engine = createAsyncRuleEngine({
    facts: () => ({ order: { id: this.order.id } }),
    functions: {
      score: async (id: string) => {
        this.running({ state: 'waiting for the score' });
        await wait(this.order.scoreMs);
        return id === 'A7' ? 82 : 40;
      },
    },
    effects: { setLimit: {} },
    sink: async (effects, { emit, signal: abort }) => {
      const { controller, chain, depth } = this.running({ state: 'waiting for the save' });
      await wait(this.order.saveMs, abort);
      this.add({ event: 'limit-saved', depth: depth + 1, controller, chain });
      emit('limit-saved');
    },
    onRun: (report) => {
      this.running({ state: endOf(report), depth: report.depth, ended: true });
    },
  });

  constructor() {
    const loaded = this.engine.load([
      {
        id: 'limit',
        triggers: [{ event: 'order-changed' }],
        calculations: [{ name: 'score', value: 'await score(order.id)' }],
        decisions: [{ name: 'risk', cases: [{ if: 'calc.score >= 80', value: 'low' }, { value: 'high' }] }],
        outputs: [{ on: { decision: 'risk', is: 'low' }, items: ['setLimit(order.id, 5000)'] }],
      },
    ]);
    if (!loaded.ok) {
      throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
    }
    inject(DestroyRef).onDestroy(() => this.lines().forEach((line) => line.controller.abort()));
    this.emit('');
  }

  /** Emits an event the Cancel button cancels, and the timeout too if there is one. */
  emit(timeout: string): void {
    const controller = new AbortController();
    const chain = timeout === ''
      ? controller.signal
      : AbortSignal.any([controller.signal, AbortSignal.timeout(Number(timeout))]);
    chain.addEventListener('abort', () => this.markAborted(chain));
    this.add({ event: 'order-changed', depth: 0, controller, chain });
    void this.engine.emit('order-changed', undefined, { signal: chain });
  }

  private add(line: Omit<Line, 'state' | 'ended'>): void {
    this.lines.update((lines) => [...lines, { ...line, state: 'queued', ended: false }]);
  }

  /** Changes the line of the running event, the first that has not ended, and gives it. */
  private running(change: Partial<Line>): Line {
    const at = this.lines().findIndex((line) => !line.ended);
    this.lines.update((lines) => lines.map((line, index) => (index === at ? { ...line, ...change } : line)));
    return this.lines()[at];
  }

  /** An event cancelled in the queue is reported when its turn comes: until then, its line says so. */
  private markAborted(chain: AbortSignal): void {
    this.lines.update((lines) => lines.map((line) =>
      line.chain === chain && line.state === 'queued' ? { ...line, state: 'queued, signal aborted' } : line
    ));
  }
}
