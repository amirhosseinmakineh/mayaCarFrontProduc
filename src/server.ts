import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';

import express from 'express';
import { createApiProxy } from './api-proxy';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();

const angularApp = new AngularNodeAppEngine();

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
  next();
});

app.use(createApiProxy());

app.use(
  express.static(browserDistFolder, {
    maxAge: 0,
    setHeaders: (res, path) => {
      if (/-[A-Z0-9]{8}\.(?:js|css)$/i.test(path)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\.(?:png|jpe?g|jfif|webp|svg|avif)$/i.test(path)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    },
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next()
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {

  const port = Number(process.env['PORT']) || 3000;
  const host = process.env['HOST'] || '0.0.0.0';

  app.listen(port, host, () => {
    console.log(`Node server listening on http://${host}:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
