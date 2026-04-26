# Frontend Testing Strategy

Strategy for testing the React rendering layer in the Phoenix + LiveView + LiveReact architecture.

## Architectural context

React is a rendering layer. The data flow:

```
LiveView mount → load from contexts → assign props → <.react /> → React renders
User action → pushEvent → LiveView handle_event → context function → new assigns → re-render
```

Business logic lives in Elixir contexts (already tested via ExUnit). LiveView tests verify mount/handle_event behavior. Frontend tests cover what only React tests can catch: rendering correctness, local UI state, event contract integrity, and bridge hook behavior.

## Framework

**Vitest + React Testing Library + jsdom**

Rationale:
- Vitest: native ESM, fast watch mode, built-in coverage, compatible with Vite
- React Testing Library: tests user behavior, not implementation details
- jsdom: lightweight DOM simulation (sufficient for rendering layer tests)

## Testing tiers

### Tier 1: Always test (highest value)
- **Custom hooks** that manage local state or side effects
- **Local UI logic** — toggle states, form validation, derived display values
- **Event contract integrity** — verify pushEvent calls match LiveView expectations

### Tier 2: Test selectively (moderate value)
- **LiveReact bridge hooks** — mock pushEvent and verify event payloads
- **Complex conditional rendering** — components with multiple visual states
- **Error boundaries and fallback states**

### Tier 3: Skip (low value)
- **Simple presentational components** — buttons, labels, static text
- **Direct prop rendering** — components that just display what LiveView sends
- **Third-party component wrappers** — thin wrappers around ShadCN/Radix

## Anti-patterns to avoid

1. **Testing implementation details** — Don't test internal state names or private functions. Test what users see and do.
2. **Snapshot overuse** — Snapshots break on every minor change. Test specific assertions instead.
3. **Mocking too much** — If you mock everything, you test nothing. Mock only external boundaries (pushEvent, fetch, timers).
4. **Testing LiveView behavior in React** — Don't re-test what ExUnit already covers. React tests verify rendering, not business logic.

## Test utilities pattern

Create shared test utilities for common mocking patterns:

```typescript
// test/helpers/live-react-mock.ts
export function createMockPushEvent() {
  return vi.fn().mockResolvedValue({ status: "ok" });
}

export function renderWithLiveReact(
  component: React.ReactElement,
  options?: { pushEvent?: ReturnType<typeof createMockPushEvent> }
) {
  const pushEvent = options?.pushEvent ?? createMockPushEvent();
  // Wrap component with necessary providers and LiveReact context mock
  return {
    ...render(component),
    pushEvent,
  };
}
```

## Example test structure

```typescript
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithLiveReact, createMockPushEvent } from "../helpers/live-react-mock";
import { ExamplePage } from "../../src/pages/ExamplePage";

describe("ExamplePage", () => {
  it("renders items from props", () => {
    renderWithLiveReact(
      <ExamplePage items={[{ id: 1, name: "Item 1" }]} />
    );
    expect(screen.getByText("Item 1")).toBeInTheDocument();
  });

  it("sends event on action", async () => {
    const pushEvent = createMockPushEvent();
    renderWithLiveReact(
      <ExamplePage items={[{ id: 1, name: "Item 1" }]} />,
      { pushEvent }
    );

    await userEvent.click(screen.getByRole("button", { name: /action/i }));

    expect(pushEvent).toHaveBeenCalledWith("action_event", {
      id: 1,
    });
  });
});
```

## CI integration

Frontend tests run in the CI pipeline:

```yaml
- name: Run Vitest
  run: npm test
  working-directory: apps/__OTP_APP_WEB__/assets
```

Coverage thresholds are enforced at 80% for statements, branches, functions, and lines.

## Decision record

Testing strategy decisions should be captured in `.decisions/adr/` when the team makes significant choices about testing approach, tool selection, or coverage requirements.
