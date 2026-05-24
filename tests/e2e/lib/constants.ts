// Constants shared between scripts/smoke.sh and the eval suite.
// Keep values consistent with what scripts/smoke.sh passes to `pns init`.
//
// If you change a value here, update scripts/smoke.sh in lockstep — these
// are the SSoT for the bootstrap parameters used during tier-2.

export interface ProjectVars {
  slug: string;
  otp: string;
  module: string;
  product: string;
  client: string;
  defaultLocale: string;
}

export const BARE: ProjectVars = {
  slug: "northwind-coffee",
  otp: "northwind_coffee",
  module: "NorthwindCoffee",
  product: "Northwind Coffee",
  client: "Northwind Coffee Roasters",
  defaultLocale: "en",
};

export const DISCO: ProjectVars = {
  slug: "northwind-coffee-disco",
  otp: "northwind_coffee_disco",
  module: "NorthwindCoffeeDisco",
  product: "Northwind Coffee",
  client: "Northwind Coffee Roasters",
  defaultLocale: "en",
};

// Placeholder keys that must NEVER appear in a generated project.
// Source of truth: src/commands/init.ts builds the same set.
export const PLACEHOLDER_KEYS: readonly string[] = [
  "__OTP_APP__",
  "__OTP_APP_WEB__",
  "__MODULE_NAME__",
  "__MODULE_NAME_WEB__",
  "__PRODUCT_NAME__",
  "__CLIENT_NAME__",
  "__PROJECT_SLUG__",
  "__DEFAULT_LOCALE__",
  "__ASSETS_DIR__",
  "__DATE__",
];
