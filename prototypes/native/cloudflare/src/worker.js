import { DurableObject } from 'cloudflare:workers';

const PORT = 8787;
const INSTANCE_ID = 'phase4-benchmark';
const INACTIVITY_TIMEOUT_MS = 60_000;

export class FFmpegContainer extends DurableObject {
  async fetch(request) {
    const container = this.ctx.container;
    if (!container) return new Response('Container binding unavailable', { status: 503 });

    if (!container.running) container.start();
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const upstream = container.getTcpPort(PORT);
    let ready = false;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        const health = await upstream.fetch('http://container/health');
        if (health.ok) {
          ready = true;
          break;
        }
      } catch {
        // The image can still be provisioning or the HTTP process starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    if (!ready) return new Response('FFmpeg container did not become ready', { status: 503 });
    return upstream.fetch(request);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/health' && !url.pathname.startsWith('/jobs/')) {
      return new Response('Not found', { status: 404 });
    }
    return env.FFMPEG_CONTAINER.getByName(INSTANCE_ID).fetch(request);
  },
};
