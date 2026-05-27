# __MODULE_NAME_WEB__ — Frontend Guide

Web interface for __PRODUCT_NAME__ — Phoenix LiveView + LiveReact + React + TypeScript + Tailwind v4 + ShadCN.

> Conventions, security, and cross-cutting rules live in the root [AGENTS.md](../../AGENTS.md). This file owns **technology-specific** patterns for the web layer.

## Architecture in one diagram

```
┌────────────────────────────────────────────────────────────────────┐
│  Browser                                                           │
│  ┌────────────────────────┐    ┌────────────────────────────────┐  │
│  │ React component tree   │◄──►│ LiveReact bridge (pushEvent)   │  │
│  └───────────▲────────────┘    └──────────────▲─────────────────┘  │
│              │ props                          │ events             │
└──────────────┼────────────────────────────────┼────────────────────┘
               │                                │
       WebSocket │ (LiveView protocol)          │
               ▼                                ▼
┌────────────────────────────────────────────────────────────────────┐
│  Phoenix LiveView                                                  │
│  - mount/3 loads state from contexts                               │
│  - handle_event/3 calls __MODULE_NAME__ context functions          │
│  - assigns flow into <.react ... /> as props                       │
└────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
                       __MODULE_NAME__ contexts (business logic)
```

**The contract:**

- LiveView **owns state**. React receives props and emits events.
- React **never** fetches data or holds long-lived state. Local UI state (open/closed, form drafts) is fine; domain state is not.
- The event contract — names, payloads — is the API between layers. Treat it like one.

## Layout

```
apps/__OTP_APP_WEB__/
├── lib/
│   └── __OTP_APP_WEB__/
│       ├── application.ex
│       ├── endpoint.ex
│       ├── router.ex
│       ├── gettext.ex
│       ├── telemetry.ex
│       ├── components/                  # Phoenix function components, layouts
│       │   ├── core_components.ex
│       │   └── layouts/
│       ├── controllers/                 # Traditional Phoenix controllers (auth callbacks, etc.)
│       └── live/                        # LiveViews — one directory per feature area
│           └── <feature>/
│               ├── index_live.ex
│               └── show_live.ex
├── assets/
│   ├── css/
│   │   └── app.css                      # Tailwind v4 entry
│   ├── js/
│   │   ├── app.ts                       # Phoenix socket + LiveReact registration
│   │   ├── components/                  # React components (PascalCase)
│   │   ├── pages/                       # Page-level React shells, mounted from LiveView
│   │   ├── hooks/                       # Custom React hooks
│   │   ├── lib/                         # Pure TS utilities
│   │   └── i18n/                        # Locale dictionaries
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── priv/
│   ├── gettext/                         # .po files
│   └── static/
└── test/
    ├── __OTP_APP_WEB__/
    │   ├── controllers/
    │   └── live/                        # LiveView tests (Phoenix.LiveViewTest)
    └── support/
```

## LiveView — patterns

### Mount loads, handle_event mutates

```elixir
defmodule __MODULE_NAME_WEB__.OrderLive.Index do
  use __MODULE_NAME_WEB__, :live_view

  alias __MODULE_NAME__.Sales

  @impl true
  def mount(_params, %{"location_id" => location_id}, socket) do
    orders = Sales.list_orders(%{location_id: location_id})

    {:ok,
     socket
     |> assign(:location_id, location_id)
     |> assign(:orders, orders)
     |> assign(:filter_status, :all)}
  end

  @impl true
  def handle_event("filter", %{"status" => status}, socket) do
    filtered = Sales.list_orders(%{
      location_id: socket.assigns.location_id,
      status: String.to_existing_atom(status)
    })

    {:noreply, assign(socket, orders: filtered, filter_status: status)}
  end

  @impl true
  def handle_event("place_order", %{"id" => id}, socket) do
    case Sales.place_order(id, socket.assigns.location_id) do
      {:ok, _order} ->
        orders = Sales.list_orders(%{location_id: socket.assigns.location_id})
        {:noreply, socket |> assign(:orders, orders) |> put_flash(:info, "Order placed")}

      {:error, %Ecto.Changeset{} = cs} ->
        {:noreply, put_flash(socket, :error, error_summary(cs))}
    end
  end
end
```

**Rules:**

- LiveViews are **thin**. They orchestrate; they don't compute. If a `handle_event/3` has more than a few lines of business logic, push it down into the context.
- Always read `location_id` from `session` in `mount/3` and store it in assigns. Every context call threads it.
- `String.to_existing_atom/1` (never `to_atom/1`) for any user-supplied atom.
- Errors from contexts are pattern-matched on `{:ok, _}` / `{:error, _}`. Don't `rescue` — let bugs bubble up; expected failures arrive as tagged tuples.
- Surface user-visible errors via `put_flash` or the form's `:errors` assigns — not raises.

### Rendering React from LiveView

```heex
<div class="p-6">
  <h1 class="text-2xl font-semibold"><%= gettext("Orders") %></h1>

  <.react
    module="OrdersTable"
    props={%{
      orders: @orders,
      filter_status: @filter_status
    }}
  />
</div>
```

**Rules:**

- The `props` map is the React component's contract. Add a TypeScript interface that mirrors it (see [Event contracts](#event-contracts) below).
- Keep props **serialisable** — no PIDs, no atoms (convert to strings server-side), no structs without `Jason.Encoder`.
- Date/time values: send as ISO 8601 strings. Parse in React; never trust client-side reformatting back to the server.
- One React component per LiveView "viewport". Don't compose many `<.react />` blocks in the same template — it scatters the event contract.

## React — patterns

### Component shape

```tsx
// assets/js/pages/OrdersTable.tsx
import { useLiveReact } from "../hooks/useLiveReact";

interface Order {
  id: number;
  reference: string;
  status: "draft" | "placed" | "fulfilled" | "cancelled";
  total_cents: number;
  placed_at: string | null;
}

interface OrdersTableProps {
  orders: Order[];
  filter_status: "all" | Order["status"];
}

export function OrdersTable({ orders, filter_status }: OrdersTableProps) {
  const { pushEvent } = useLiveReact();

  return (
    <div>
      <FilterBar
        current={filter_status}
        onChange={(status) => pushEvent("filter", { status })}
      />
      <ul className="divide-y">
        {orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            onPlace={() => pushEvent("place_order", { id: order.id })}
          />
        ))}
      </ul>
    </div>
  );
}
```

**Rules:**

- **No `any`.** TypeScript strict mode is enforced via `tsc --noEmit`.
- Props interfaces live next to the component. If shared, hoist into `assets/js/lib/types.ts`.
- Components are pure functions of props. No `useEffect` for fetching, no global stores. Local UI state via `useState`/`useReducer` only.
- Filenames: `PascalCase.tsx` for components, `useCamelCase.ts` for hooks, `kebab-case.ts` for utilities.
- Tailwind classes go on JSX. Don't write CSS files for component styling unless you need a `@layer` directive.
- Use ShadCN primitives (`Button`, `Dialog`, `Input`, …) before hand-rolling. If you must wrap, keep the wrapper thin and re-export the primitive's prop type.

### Event contracts

The pair of `pushEvent(name, payload)` in React and `handle_event(name, payload, socket)` in LiveView is **one API**. Treat the payload type as a contract.

```ts
// assets/js/lib/events.ts — single source of truth for event payloads
export type FilterEvent = { status: "all" | "draft" | "placed" | "fulfilled" | "cancelled" };
export type PlaceOrderEvent = { id: number };
```

When changing an event:

1. Update the TypeScript type.
2. Update the LiveView `handle_event/3` clause.
3. Run `tsc --noEmit` and `mix test` — both layers must compile.
4. Ship as one atomic commit.

### Hooks

Custom hooks live in `assets/js/hooks/`. The most common ones:

- `useLiveReact()` — wraps the LiveReact bridge, returns `{ pushEvent }`. Mock this in tests.
- Form draft hooks, debounce hooks, etc. Keep them small and pure.

Don't write a hook for "fetch data" — the data comes from props.

## i18n

- All user-visible strings go through `gettext` (LiveView/HEEx) or the React i18n helper (`t("key")` from `assets/js/i18n`).
- Default locale: `__DEFAULT_LOCALE__`. Add other locales as new `.po` files under `priv/gettext/<lang>/LC_MESSAGES/` and matching JSON dictionaries under `assets/js/i18n/<lang>.json`.
- Locale detection: server-side, written into the session in a Plug. The client reads it from a prop passed by the LiveView. Don't `navigator.language` in React — it splits the source of truth.
- **Translation keys are stable IDs**, not English copy. Prefer `orders.place_cta` over `Place order`.

## Testing

### LiveView tests (ExUnit)

```elixir
defmodule __MODULE_NAME_WEB__.OrderLive.IndexTest do
  use __MODULE_NAME_WEB__.ConnCase, async: true
  import Phoenix.LiveViewTest

  setup :register_and_log_in_user

  test "filters orders by status", %{conn: conn, location: location} do
    insert(:order, location: location, status: :placed)
    insert(:order, location: location, status: :draft)

    {:ok, view, _html} = live(conn, ~p"/orders")

    assert view |> render_hook("filter", %{"status" => "placed"}) =~ "ORD-"
  end
end
```

### React tests (Vitest + RTL)

See [`.ai/reference/tech/FRONTEND-TESTING-STRATEGY.md`](../../.ai/reference/tech/FRONTEND-TESTING-STRATEGY.md) for the canonical strategy. The short version:

- **Test what only React tests can catch**: rendering correctness, local UI state, event contract integrity, custom hook behaviour.
- **Don't re-test LiveView behaviour** — ExUnit owns that.
- Mock `pushEvent` via the shared helper. Assert payload shape against the TypeScript event types.
- Coverage target: 80% on statements/branches/functions/lines in `apps/__OTP_APP_WEB__/assets/`.

## Adding a new LiveView — checklist

1. Add route in `lib/__OTP_APP_WEB__/router.ex` under the right pipeline.
2. Create `lib/__OTP_APP_WEB__/live/<feature>/<verb>_live.ex` with `mount/3` + `handle_event/3` clauses.
3. Create the React page in `assets/js/pages/<Feature>.tsx` with a typed props interface.
4. Add event payload types in `assets/js/lib/events.ts`.
5. Write LiveView test in `test/__OTP_APP_WEB__/live/<feature>/`.
6. Write React test in `assets/test/` covering rendering + pushEvent payloads.
7. Run: `mix test`, `cd assets && bun run test && bunx tsc --noEmit && bunx eslint .`
8. If the LiveView introduces a new interaction pattern, write an ADR.

## Reference modules

Copy patterns from the first LiveView + React page once they exist. Until then, this guide is the canonical pattern.

## Key commands

```bash
# Elixir layer (run from this app)
cd apps/__OTP_APP_WEB__
mix test
mix sobelow --config --exit --threshold medium --root .

# Asset layer
cd apps/__OTP_APP_WEB__/assets
bun install
bun run dev          # Vite dev server
bun run test         # Vitest
bunx tsc --noEmit    # strict TS check
bunx eslint .
bun run build        # production assets
```

Server, full umbrella commands, and security audits live in the root [AGENTS.md](../../AGENTS.md) — Key Commands.
