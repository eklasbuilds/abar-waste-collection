import { app } from "./app.js";
import { env, features } from "./env.js";

// Vercel imports the app and does the listening itself.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`Abar API on ${env.SERVER_URL} (port ${env.PORT})`);
    for (const [name, on] of Object.entries(features)) if (!on) console.log(`  ${name}: not configured`);
  });
}

export default app;
