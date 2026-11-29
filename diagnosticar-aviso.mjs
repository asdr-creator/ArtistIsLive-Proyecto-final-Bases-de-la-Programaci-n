#!/usr/bin/env node
/**
 * Diagnóstico de lectura pública de una publicación de Weverse.
 * No inicia sesión, no carga cookies, no pulsa botones de consentimiento
 * ni intenta superar verificaciones o restricciones.
 */
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

// Aviso público usado como muestra de diagnóstico; puede cambiarse para otra prueba puntual.
const TARGET = 'https://weverse.io/nct127/notice/37555';
// Nombre de la captura diagnóstica generada en la carpeta de trabajo.
const OUT = path.resolve('weverse-notice-diagnostico.png');

/** Ejecuta una lectura pública de diagnóstico y guarda evidencia de la página renderizada. */
async function main() {
  let browser;
  let browserName = '';
  const candidates = [
    { name: 'Microsoft Edge', options: { channel: 'msedge', headless: true } },
    { name: 'Google Chrome', options: { channel: 'chrome', headless: true } },
    { name: 'Chromium Playwright', options: { headless: true } },
  ];
  let lastError;
  for (const candidate of candidates) {
    try {
      browser = await chromium.launch(candidate.options);
      browserName = candidate.name;
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (!browser) throw new Error(`No se pudo iniciar Edge, Chrome ni Chromium: ${lastError?.message || 'sin detalle'}`);

  try {
    const context = await browser.newContext({ locale: 'en-US' });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(30000);
    let response = null;
    let navError = null;
    try {
      response = await page.goto(TARGET, { waitUntil: 'commit', timeout: 30000 });
    } catch (error) {
      navError = error;
    }
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    // Give the public page time to hydrate. Do not wait for networkidle.
    await page.waitForTimeout(6000);

    // Inspecciona únicamente el DOM visible y sus metadatos; no interactúa con contenido privado.
    const details = await page.evaluate(() => {
      const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
      const body = document.body;
      const allText = body?.innerText || '';
      const selectors = ['h1', 'h2', 'h3', '[role="heading"]', 'main', 'article'];
      const bySelector = {};
      for (const selector of selectors) {
        bySelector[selector] = [...document.querySelectorAll(selector)]
          .map((node) => clean(node.innerText || node.textContent))
          .filter(Boolean)
          .slice(0, 15);
      }
      const meta = [...document.querySelectorAll('meta')].map((node) => ({
        name: node.getAttribute('name') || '',
        property: node.getAttribute('property') || '',
        content: node.getAttribute('content') || '',
      })).filter((item) => /title|description|og:/i.test(item.name + ' ' + item.property));
      const anchors = [...document.querySelectorAll('a[href]')].slice(0, 60).map((node) => ({
        text: clean(node.innerText || node.getAttribute('aria-label')),
        href: node.href,
      }));
      const noticeMatches = [...document.querySelectorAll('body *')]
        .filter((node) => {
          const text = clean(node.innerText || node.textContent);
          return /\[NOTICE\]|37555|NEO CITY|TICKET RESERVATION/i.test(text) && text.length >= 12 && text.length <= 1600;
        })
        .sort((a, b) => clean(a.innerText || a.textContent).length - clean(b.innerText || b.textContent).length)
        .slice(0, 8)
        .map((node) => ({
          tag: node.tagName.toLowerCase(),
          text: clean(node.innerText || node.textContent).slice(0, 700),
          outerHTML: (node.outerHTML || '').slice(0, 1200),
        }));
      const consentText = [...document.querySelectorAll('button,[role="button"]')]
        .map((node) => clean(node.innerText || node.getAttribute('aria-label')))
        .filter(Boolean)
        .slice(0, 30);
      return {
        documentTitle: document.title,
        url: location.href,
        readyState: document.readyState,
        bodyLength: allText.length,
        bodyText: allText.slice(0, 3500),
        bySelector,
        meta,
        anchors,
        noticeMatches,
        buttonTexts: consentText,
      };
    });

    await page.screenshot({ path: OUT, fullPage: false }).catch(() => {});
    console.log('=== DIAGNÓSTICO WEVERSE ===');
    console.log(`Navegador: ${browserName}`);
    console.log(`HTTP: ${response?.status() ?? 'sin respuesta'}`);
    console.log(`URL final: ${page.url()}`);
    console.log(`Navegación: ${navError ? `advertencia: ${navError.message}` : 'commit correcto'}`);
    console.log(`Título del documento: ${details.documentTitle}`);
    console.log(`Estado del documento: ${details.readyState}`);
    console.log(`Longitud del texto visible: ${details.bodyLength}`);
    console.log('\n=== TEXTO VISIBLE ===');
    console.log(details.bodyText || '(NO HAY TEXTO VISIBLE)');
    console.log('\n=== ENCABEZADOS / CONTENEDORES ===');
    console.log(JSON.stringify(details.bySelector, null, 2));
    console.log('\n=== METADATOS ===');
    console.log(JSON.stringify(details.meta, null, 2));
    console.log('\n=== ELEMENTOS QUE COINCIDEN CON EL AVISO ===');
    console.log(JSON.stringify(details.noticeMatches, null, 2));
    console.log('\n=== ENLACES ===');
    console.log(JSON.stringify(details.anchors, null, 2));
    console.log('\n=== TEXTOS DE BOTONES ===');
    console.log(JSON.stringify(details.buttonTexts, null, 2));
    console.log(`\nCaptura guardada en: ${OUT}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('DIAGNÓSTICO FALLIDO:', error.stack || error.message || error);
  process.exitCode = 1;
});
