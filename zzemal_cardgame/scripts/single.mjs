// 설치 없이 여는 파일 하나로 묶는다: npm run single → dist/single.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

execSync('npx vite build', { stdio: 'inherit' });
const css = readFileSync('src/ui/style.css', 'utf8');
const js = readFileSync(`dist/assets/${readdirSync('dist/assets').find((f) => f.endsWith('.js'))}`, 'utf8').replaceAll('</script', '<\\/script');
const body = readFileSync('index.html', 'utf8').match(/<body>([\s\S]*?)<script/)[1];
writeFileSync('dist/single.html', `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>정령계를 걷는 모험</title>
<meta name="claude:search" content="혼자 하는 덱빌딩 카드게임의 숲 챕터 플레이 버전. 전설의 정령 하나와 함께 정령계의 숲을 직접 걸어 다니며 20장 덱으로 괴물과 싸우고 보스까지 간다. 굵은 먹선과 강한 색 대비의 손그림 그림체다.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hahmlet:wght@700;900&family=IBM+Plex+Sans+KR:wght@500;700&display=swap">
<style>${css}</style></head><body>${body}<script type="module">${js}</script></body></html>`);
