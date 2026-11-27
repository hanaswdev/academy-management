# prismjs — CodeBlock 문법 강조

- 판 · 출처: prismjs 1.30.0 — npm 레지스트리 `prismjs-1.30.0.tgz`(sha512-DEvV2ZF2r2/63V+tK8hQvrR2ZGn10srHbXviTlcv7Kpzw8jWiNTqbVgjO3IY8RxrrOUF8VPMQQFysYYYv0YZxw==) · MIT(`LICENSE` 원본 그대로) · 의존 없음.
- 넣은 것: `components/prism-core.js` 와 언어 원본 31개(바탕 clike · markup-templating 과 자주 쓰는 언어 29 — markup · css · scss · javascript · jsx · typescript · tsx · json · bash · powershell · python · java · kotlin · c · cpp · csharp · go · rust · swift · dart · ruby · php · sql · yaml · toml · markdown · graphql · diff · docker)를 이어 붙인 `prism.js` 한 파일(ESM).
- 고친 곳: core 의 `_self` 를 빈 객체로(window · worker 에 붙지 않아 전역 `Prism` 이 없고 문서를 훑는 자동 강조가 돌지 않음) · 끝의 `module.exports` · `global.Prism` 줄을 뺌 · 파일 끝에 `export default Prism`. 언어 원본은 고치지 않는다.
- 판 올리기(보안 고침 등): `npm pack prismjs@<판>` → 빈 폴더에 풀기 → `node scripts/vendor-prism.mjs <풀린 package 폴더>` 로 `prism.js` · `LICENSE` 를 새로 쓰고 이 README 의 판 · sha512 를 바꾼다. 언어를 더하거나 뺄 때는 스크립트의 `LANGS` 를 고친다.
- 언어 더하기: `scripts/vendor-prism.mjs` 의 `LANGS` 에 prism 언어 이름(`components/prism-<이름>.js` · 먼저 쓰는 언어(`components.json` 의 require) 뒤 자리)을 넣고 위 명령으로 `prism.js` 를 다시 쓴다 — CodeBlock 은 고칠 것 없음.
