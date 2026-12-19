import { auditDates, auditCSVColumn } from '../src/core.mjs';
console.log(auditDates(['03/04/2026','25/03/2026']).verdict);      // PROVEN_DAY_FIRST
console.log(auditDates(['03/04/2026','05/06/2026']).verdict);      // UNPROVABLE — refuses to guess
console.log(auditCSVColumn('name,joined\nAsha,03/04/2026\nRavi,25/03/2026\n','joined').csv);
