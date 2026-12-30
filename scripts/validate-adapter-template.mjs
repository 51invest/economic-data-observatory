// Validate the R83 / Wave E1 adapter template (offline self-test; no network).
// Run: node scripts/validate-adapter-template.mjs
import { runAdapterSelfTest, SOURCE_META_TEMPLATE, validateSourceMeta } from './adapters/_template.mjs';

const result = runAdapterSelfTest();
for (const c of result.checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.error ? ' — ' + c.error : ''}`);
if (!result.ok) process.exit(1);
const templateErrors = validateSourceMeta({ ...SOURCE_META_TEMPLATE, id: '', publisher: '', datasetName: '', sourceUrl: '', licenseName: '', licenseUrl: '', attribution: '', termsCheckedAt: '', commercialUse: '', redistribution: '', modification: '', licenseZh: '', licenseEn: '', boundaryZh: '', boundaryEn: '' });
if (templateErrors.length < 5) { console.log('FAIL placeholder template must fail validation'); process.exit(1); }
console.log(`[adapters] PASS — ${result.checks.length} self-checks; template placeholders rejected (${templateErrors.length} fields)`);