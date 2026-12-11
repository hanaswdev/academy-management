import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 운영은 배포 모드(nginx가 dist를 바로 준다, 2026-12-11~). 아래 개발 서버는 개발 모드로 되돌릴 때만 쓴다.
// 개발 서버는 서버 안(127.0.0.1:5173)에서만 듣고, 바깥에서는 nginx를 거쳐
// https://ankle-breaker.sports-academy.net/app/ 으로 본다 (ankle-breaker-nginx의 개발 블록).
// 5010은 nginx가 쓰므로 개발 서버가 쓰지 않는다.
const backend = "http://127.0.0.1:5011";
const publicHost = "ankle-breaker.sports-academy.net";
const proxy = {
  "/api": backend,
  "/uploads": backend,
};

export default defineConfig({
  base: "/app/",
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    allowedHosts: [publicHost],
    // 브라우저는 nginx(443)를 거쳐 HMR 웹소켓에 붙는다
    hmr: { protocol: "wss", host: publicHost, clientPort: 443 },
    proxy,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
    proxy,
  },
});
