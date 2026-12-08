import "server-only";
import {Pool} from "pg";
const globalForDaris=globalThis as typeof globalThis & {darisPool?:Pool};
export const pool=globalForDaris.darisPool??new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false},max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:10000});
if(process.env.NODE_ENV!=="production")globalForDaris.darisPool=pool;
