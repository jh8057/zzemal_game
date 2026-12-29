// 설치 없이 여는 파일 하나로 묶는다: npm run single → dist/single.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

execSync('npx vite build', { stdio: 'inherit' });
// 도트 글꼴은 웹 글꼴 서비스에 없어 파일 안에 넣는다
const font = readFileSync('src/ui/retro-font.css', 'utf8').replace(/url\('(galmuri[^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(`node_modules/${f}`).toString('base64')})`);
const css = font + readFileSync('src/ui/style.css', 'utf8');
const js = readFileSync(`dist/assets/${readdirSync('dist/assets').find((f) => f.endsWith('.js'))}`, 'utf8').replaceAll('</script', '<\\/script');
const body = readFileSync('index.html', 'utf8').match(/<body>([\s\S]*?)<script/)[1];
writeFileSync('dist/single.html', `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>전설과 함께 걷는 모험</title>
<meta name="claude:search" content="혼자 하는 덱빌딩 카드게임의 숲 챕터 플레이 버전. 전설 하나와 함께 숲을 직접 걸어 다니며 20장 덱으로 괴물과 싸우고 보스까지 간다. 그림체를 레트로 도트와 사실적인 그림 가운데 바꿔 볼 수 있다.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&display=swap">
<style>${css}</style></head><body>${body}<script type="module">${js}</script></body></html>`);
