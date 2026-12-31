/** Runs a real MongoDB on this machine without installing it. Data is kept in server/.data. */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const dbPath = path.resolve(".data");
mkdirSync(dbPath, { recursive: true });
const server = await MongoMemoryServer.create({ instance: { port: 27018, dbPath, storageEngine: "wiredTiger", dbName: "abar" } });
console.log(`MongoDB is running at ${server.getUri("abar")}  (Ctrl+C to stop)`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await server.stop({ doCleanup: false });
    process.exit(0);
  });
}
