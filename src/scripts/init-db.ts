import {
  getDbPool,
  initDatabase,
  isDatabaseConnected,
} from "../services/database.service";

await initDatabase(false);
if (!isDatabaseConnected()) process.exitCode = 1;
await getDbPool().end();
