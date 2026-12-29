// 설치 없이 여는 파일 하나로 묶는다: npm run single → dist/single.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

execSync('npx vite build', { stdio: 'inherit' });
const css = readFileSync('src/ui/style.css', 'utf8');
const js = readFileSync(`dist/assets/${readdirSync('dist/assets').find((f) => f.endsWith('.js'))}`, 'utf8').replaceAll('</script', '<\\/script');
const body = readFileSync('index.html', 'utf8').match(/<body>([\s\S]*?)<script/)[1];
writeFileSync('dist/single.html', `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>전설과 함께 걷는 모험</title>
<meta name="claude:search" content="혼자 하는 덱빌딩 카드게임의 숲 챕터 플레이 버전. 전설 하나와 함께 20장 덱을 직접 짜고, 동료를 한 줄로 세워 괴물의 낌새를 읽으며 숲길을 지나 보스까지 간다. 햇빛이 드는 숲을 배경으로 용, 여우, 곰과 동물 동료 카드가 나온다.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&display=swap">
<style>${css}</style></head><body>${body}<script type="module">${js}</script></body></html>`);
