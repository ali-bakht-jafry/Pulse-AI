/* global process, console */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const container = process.argv[2];
assert(container && /^[a-zA-Z0-9_.-]+$/.test(container), 'Provide the owned container name');
const inspect = JSON.parse(execFileSync('docker', ['inspect', container], { encoding: 'utf8' }))[0];
const config = inspect.HostConfig;
assert.equal(inspect.Config.User, 'node');
assert.equal(config.ReadonlyRootfs, true);
assert(config.CapDrop.includes('ALL'));
assert(config.SecurityOpt.includes('no-new-privileges:true'));
assert.equal(config.PidsLimit, 128);
assert.equal(config.Memory, 512 * 1024 * 1024);
assert.equal(config.NanoCpus, 1_000_000_000);
assert.equal(config.Init, true);
assert(config.Tmpfs['/tmp'].includes('noexec'));
assert.equal(inspect.State.Health.Status, 'healthy');
const result = execFileSync('docker', ['exec', '-i', container, 'node', '--input-type=module'], {
  encoding: 'utf8',
  input: `
import assert from 'node:assert/strict';
import {existsSync,writeFileSync,unlinkSync,readFileSync} from 'node:fs';
assert.equal(process.getuid(),1000);
for(const path of ['/workspace/.env','/usr/local/bin/npm','/usr/local/bin/npx','/workspace/node_modules/prisma','/workspace/node_modules/typescript'])assert(!existsSync(path),path+' must be absent');
assert.throws(()=>writeFileSync('/workspace/write-probe','denied'));
writeFileSync('/tmp/pulseai-probe','temporary');unlinkSync('/tmp/pulseai-probe');
const status=readFileSync('/proc/self/status','utf8');assert(/CapEff:\\s+0+/.test(status));assert(/NoNewPrivs:\\s+1/.test(status));
for(const endpoint of ['/api/health','/api/ready','/','/api/incidents','/api/payloads']){const r=await fetch('http://127.0.0.1:3000'+endpoint,{signal:AbortSignal.timeout(5000)});assert.equal(r.status,200,endpoint);}
console.log('Runtime restrictions, compiled DB access, health and frontend verified');
`,
});
console.log(result.trim());
console.log('Container configuration verified; no environment values were printed.');
