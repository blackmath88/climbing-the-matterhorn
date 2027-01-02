#!/usr/bin/env node
import {main} from './easy-long.mjs';
try {await main(process.argv.slice(2));}
catch(e){console.error('Zwillingsprüfung abgebrochen: '+e.message);process.exitCode=1;}
