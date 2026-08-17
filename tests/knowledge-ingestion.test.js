const test = require('node:test');
const assert = require('node:assert/strict');
const { sameOriginLinks, htmlToText } = require('../src/lib/website');

test('website crawler keeps same-origin readable links', () => {
  const html = '<a href="/returns.html">Returns</a><a href="https://evil.example/x">x</a><a href="/logo.png">logo</a>';
  assert.deepEqual(sameOriginLinks(html,'https://demo.example/index.html'), ['https://demo.example/returns.html']);
});

test('website text extraction preserves readable policy text', () => {
  const text = htmlToText('<main><h1>Returns</h1><p>Returns within 30 days.</p></main>');
  assert.match(text,/Returns within 30 days/);
});
