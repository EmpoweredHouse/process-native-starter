#!/usr/bin/env bun
import { Command } from "commander";
import { registerInitCommand } from "./commands/init.js";
import { registerValidateCommand } from "./commands/validate.js";
import { registerAppCommand } from "./commands/app.js";

const program = new Command();

program
  .name("pns")
  .description("Process Native Starter — bootstrap new Process Native projects")
  .version("0.1.0");

registerInitCommand(program);
registerValidateCommand(program);
registerAppCommand(program);

program.parse();
