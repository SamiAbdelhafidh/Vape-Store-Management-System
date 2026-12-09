import app from './app';
import { env } from './config/env';

app.listen(env.port, () => {
  console.log(`API Vape Store démarrée sur http://localhost:${env.port}`);
});
