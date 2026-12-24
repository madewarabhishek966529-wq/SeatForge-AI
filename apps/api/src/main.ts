import { createApp } from './app';

const port = Number(process.env.PORT || 3000);
const { app, close } = createApp();

export const server = app.listen(port, () => {
  console.log(`SeatForge API listening on http://localhost:${port}/api/v1`);
});

const shutdown = () => {
  server.close(() => {
    close();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
