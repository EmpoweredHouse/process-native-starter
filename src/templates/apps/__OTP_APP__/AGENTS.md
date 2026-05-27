# __MODULE_NAME__ — Backend Guide

Business logic, contexts, schemas, and persistence for __PRODUCT_NAME__.

> Conventions, security, and cross-cutting rules live in the root [AGENTS.md](../../AGENTS.md). This file owns **technology-specific** patterns for the Elixir/Phoenix/Ecto layer.

## Stack

- **Elixir** + **Phoenix** (no LiveView in this app — it's web-layer concern)
- **Ecto** + **PostgreSQL** for persistence
- **ExUnit** + `DataCase` for tests
- **Credo** (strict) + **Sobelow** + **mix deps.audit** as the quality gates

## Layout

```
apps/__OTP_APP__/
├── lib/
│   ├── __OTP_APP__.ex                 # Umbrella app entry (rarely touched)
│   └── __OTP_APP__/
│       ├── application.ex             # Supervision tree
│       ├── repo.ex                    # Ecto repo
│       ├── mailer.ex                  # Swoosh mailer
│       └── <context>/                 # One directory per bounded context
│           ├── <context>.ex           # Public API (the only thing other code calls)
│           ├── <schema>.ex            # Ecto schemas (internal to the context)
│           └── <query>.ex             # Optional query helpers
├── priv/
│   └── repo/migrations/               # Timestamped, additive-only
└── test/
    ├── __OTP_APP__/<context>/         # Unit tests for context functions
    ├── support/
    │   ├── data_case.ex               # Async test sandbox + fixtures
    │   └── factory.ex                 # ExMachina-style factories
    └── test_helper.exs
```

## Contexts — the only API boundary

Other apps (`__OTP_APP_WEB__`, jobs, scripts) call **only** the public context module. Schemas and queries are internal.

### Pattern: public context function

```elixir
defmodule __MODULE_NAME__.Sales do
  @moduledoc """
  Sales bounded context — orders, line items, fulfilment state.
  """

  alias __MODULE_NAME__.Repo
  alias __MODULE_NAME__.Sales.Order

  @spec list_orders(map()) :: [Order.t()]
  def list_orders(%{location_id: location_id} = filters) do
    Order
    |> Order.scope_to_location(location_id)
    |> Order.apply_filters(filters)
    |> Repo.all()
  end

  @spec create_order(map()) :: {:ok, Order.t()} | {:error, Ecto.Changeset.t()}
  def create_order(attrs) do
    %Order{}
    |> Order.changeset(attrs)
    |> Repo.insert()
  end
end
```

**Rules:**

- Every public function gets a `@spec` — strict Credo enforces this.
- Return tagged tuples: `{:ok, value}` / `{:error, reason}`. Raising is reserved for programmer errors, not user-input failures.
- Filters always arrive as a map. Named keyword args are fine for internal helpers, not public API.
- **Cross-context calls go through the public module only.** Never `alias OtherContext.SomeSchema` from inside a context — call `OtherContext.fetch_some_thing/1`.

### Pattern: railway-oriented composition

`with` is the canonical sequencer. Don't nest `case` for happy-path flows.

```elixir
def fulfil_order(order_id, location_id) do
  with {:ok, order} <- fetch_order(order_id, location_id),
       :ok <- ensure_paid(order),
       {:ok, _stock} <- Inventory.reserve_for_order(order),
       {:ok, fulfilled} <- mark_fulfilled(order) do
    Notifications.notify_fulfilment(fulfilled)
    {:ok, fulfilled}
  end
end
```

## Schemas

```elixir
defmodule __MODULE_NAME__.Sales.Order do
  use Ecto.Schema
  import Ecto.Changeset
  import Ecto.Query

  @type t :: %__MODULE__{}

  schema "orders" do
    field :reference, :string
    field :status, Ecto.Enum, values: [:draft, :placed, :fulfilled, :cancelled], default: :draft
    field :total_cents, :integer
    field :placed_at, :utc_datetime

    belongs_to :location, __MODULE_NAME__.Locations.Location
    has_many :line_items, __MODULE_NAME__.Sales.LineItem, on_replace: :delete

    timestamps(type: :utc_datetime)
  end

  @required ~w(reference status total_cents location_id)a
  @optional ~w(placed_at)a

  @spec changeset(t() | %__MODULE__{}, map()) :: Ecto.Changeset.t()
  def changeset(order, attrs) do
    order
    |> cast(attrs, @required ++ @optional)
    |> validate_required(@required)
    |> validate_number(:total_cents, greater_than_or_equal_to: 0)
    |> assoc_constraint(:location)
    |> unique_constraint(:reference)
    |> cast_assoc(:line_items, with: &__MODULE_NAME__.Sales.LineItem.changeset/2)
  end

  @spec scope_to_location(Ecto.Queryable.t(), integer()) :: Ecto.Query.t()
  def scope_to_location(queryable, location_id) do
    from o in queryable, where: o.location_id == ^location_id
  end
end
```

**Rules:**

- `@type t :: %__MODULE__{}` so contexts can spec against the schema.
- All schemas with tenant-scoped data **must** expose `scope_to_location/2` (or equivalent). Forgetting this is the #1 source of cross-location data leaks.
- Use `Ecto.Enum` for finite states — never raw atoms or magic strings.
- Validations live in the changeset, not in the context. The context composes changesets; it doesn't reach into field-level rules.
- `assoc_constraint`/`unique_constraint` mirror DB constraints — always pair the migration index with a constraint call.

## Migrations — additive-only

```elixir
defmodule __MODULE_NAME__.Repo.Migrations.AddPlacedAtToOrders do
  use Ecto.Migration

  def change do
    alter table(:orders) do
      add :placed_at, :utc_datetime, null: true
    end

    create index(:orders, [:placed_at])
  end
end
```

**Rules:**

- **No column drops, no table drops, no renames in product migrations.** If you need to remove a column, ship it as deprecated (stop writing first), then drop in a dedicated migration after a full release cycle has confirmed no readers remain.
- New columns are `null: true` or carry a `default:`. Backfills go in a separate migration after the schema change is deployed.
- Indexes are concurrent in production. Locally `mix ecto.migrate` runs them inline; in CI / prod use `create index(..., concurrently: true)` and run with `--migrations-path`.
- Foreign keys go on the child table with `on_delete: :restrict` (default) unless cascade is genuinely desired.
- `mix ecto.gen.migration <name>` — name in `snake_case`, imperative verb (`add_…`, `backfill_…`, `index_…`).

## Querying — location scoping is mandatory

Every query touching a tenant-scoped table threads `location_id` through `scope_to_location/2`. Don't reach into a schema's table directly from a context without scoping.

```elixir
# ❌ Anti-pattern — leaks across locations
def total_revenue(date_range) do
  from(o in Order, where: o.placed_at in ^date_range, select: sum(o.total_cents))
  |> Repo.one()
end

# ✅ Always pin to the caller's location
def total_revenue(location_id, date_range) do
  Order
  |> Order.scope_to_location(location_id)
  |> where([o], o.placed_at in ^date_range)
  |> select([o], sum(o.total_cents))
  |> Repo.one()
end
```

If a function is genuinely cross-location (admin reports, jobs), name it `*_across_locations/*` so the absence of a `location_id` is intentional and visible at the call site.

## Error handling

The contract for context functions:

| Outcome              | Return                                | Notes                                   |
|----------------------|---------------------------------------|-----------------------------------------|
| Success              | `{:ok, value}`                        | `value` is the resource or `:ok`        |
| Validation failure   | `{:error, Ecto.Changeset.t()}`        | Render in LiveView; no exceptions       |
| Not found            | `{:error, :not_found}`                | Pattern-match in `with`                 |
| Domain rule failed   | `{:error, atom_or_struct}`            | Use atoms for known states, structs for rich detail |
| Programmer error     | Raise                                 | E.g. impossible state — don't swallow   |

Don't return bare `nil` or bare `false` from public functions — they don't compose with `with`.

## Testing

```elixir
defmodule __MODULE_NAME__.SalesTest do
  use __MODULE_NAME__.DataCase, async: true

  alias __MODULE_NAME__.Sales

  describe "create_order/1" do
    test "persists a valid order" do
      location = insert(:location)

      assert {:ok, order} = Sales.create_order(%{
        reference: "ORD-001",
        status: :placed,
        total_cents: 12_500,
        location_id: location.id
      })

      assert order.reference == "ORD-001"
    end

    test "returns changeset error when total is negative" do
      location = insert(:location)

      assert {:error, changeset} = Sales.create_order(%{
        reference: "ORD-002",
        status: :placed,
        total_cents: -1,
        location_id: location.id
      })

      assert "must be greater than or equal to 0" in errors_on(changeset).total_cents
    end
  end
end
```

**Rules:**

- `use __MODULE_NAME__.DataCase, async: true` — the sandbox handles isolation. Don't manually wrap transactions.
- Tests live in `test/__OTP_APP__/<context>/` and mirror the `lib/` tree.
- Factories live in `test/support/factory.ex`. One `factory :thing` per schema; compose via `build`/`insert_pair`/etc.
- **Coverage target: 90%+** (`mix coveralls.html`). Critical-path contexts (auth, payments, fulfilment) get exhaustive coverage; CRUD wrappers get smoke-level.
- Don't test `Repo` directly — test the context's behaviour. If you find yourself mocking `Repo`, you're testing the wrong thing.

## Adding a new context — checklist

1. Create `lib/__OTP_APP__/<context>/` with the context module and at least one schema.
2. Generate migration: `mix ecto.gen.migration add_<context>_<table>` — include `location_id` FK + index if tenant-scoped.
3. Add `scope_to_location/2` to every tenant-scoped schema.
4. Add factory in `test/support/factory.ex`.
5. Write context tests in `test/__OTP_APP__/<context>/`.
6. Run the full gate: `mix format`, `mix credo --strict`, `mix sobelow`, `mix test`, `mix coveralls`.
7. If the context introduces a new architectural pattern, write an ADR in `.decisions/adr/`.

## Reference modules

Copy patterns from the first domain context once it exists. Until then, this guide is the canonical pattern.

## Key commands

```bash
cd apps/__OTP_APP__

mix deps.get
mix ecto.create
mix ecto.migrate
mix ecto.gen.migration name_in_snake_case
mix test
mix coveralls.html
mix format --check-formatted
mix credo --strict
mix sobelow
```

Cross-cutting commands (server, full umbrella test, deps audit) live in the root [AGENTS.md](../../AGENTS.md) — Key Commands.
