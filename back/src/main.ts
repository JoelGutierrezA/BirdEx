import { bootstrap } from './bootstrap.js';
if (!(await bootstrap())) process.exitCode = 1;
