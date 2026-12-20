#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { auditCSVColumn } from '../src/core.mjs';

const usage = 'Usage: date-ambiguity-checker [--json] <file.csv> <column-name>';
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else {
  try {
    const json = args.includes('--json');
    if (json) args.splice(args.indexOf('--json'), 1);
    if (args.length !== 2 || args.some(arg => !arg || arg.startsWith('-'))) throw new Error(usage);

    const [file, column] = args;
    const { audit } = auditCSVColumn(readFileSync(file, 'utf8'), column);
    const { verdict, order, counts } = audit;
    console.log(json ? JSON.stringify({ verdict, order, counts }) : verdict);
    process.exitCode = audit.canConvert ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
