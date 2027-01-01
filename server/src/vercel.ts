// Where Vercel starts the API. It opens no port and starts no timers: vercel.json calls the daily jobs over HTTP.
// Everywhere else the API starts in server.ts.

import { createApp } from "./app.js";

export default createApp();
