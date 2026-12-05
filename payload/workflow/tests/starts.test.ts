// "The app starts" (workflow/tools/starts.mjs): which server routes take a folder of the page's own files, how the main screen is
// seen, and what in the browser's events counts as a broken page (lib/pagewatch.mjs). The browser itself is not started here.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pageProblem } from '../../workflow/tools/lib/pagewatch.mjs';
import { criticalOn, mainScreenShown, overlapLines, prefixClaims } from '../../workflow/tools/lib/starts.mjs';

describe('a server route that takes a folder of the page', () => {
  it('reads the folders a route claims every address under, in the shapes servers write them', () => {
    const code = [
      "app.get('/map/*', tiles);",
      "if (url.pathname.startsWith('/tiles/')) return tiles(req);",
      "router.get('/api/goals/:id', getGoal);",
      "app.use('/admin', adminRouter);",
      "{ method: 'GET', path: '/maps/{*rest}', handler }",
      "if (/^\\/old\\//.test(p)) gone();",
    ].join('\n');
    assert.deepEqual(prefixClaims(code).map((c) => [c.prefix, c.line]), [['map', 1], ['tiles', 2], ['admin', 4], ['maps', 5], ['old', 6]]);
  });
  it('leaves out the server\'s own /api/, exact addresses, the page fallback, folders served as files and comments', () => {
    const code = ["app.use('/api', api);", "if (p.startsWith('/api/')) return api(req);", "app.get('/api/goals', list);", "app.get('*', page);", "app.use('/assets', express.static('dist/assets'));", "app.use('/assets/*', serveStatic({ root: './dist' }));", "if (p.startsWith('/assets/')) return sendFile(res, p);", "// app.get('/map/*', x)"].join('\n');
    assert.deepEqual(prefixClaims(code), []);
  });
  it('fails a claim on a folder of the page, with the file, the line and what to do', () => {
    const claims = [{ file: 'src/server/routes.ts', prefix: 'map', line: 12 }, { file: 'src/server/routes.ts', prefix: 'api/goals', line: 13 }];
    const lines = overlapLines(claims, ['src/web/map', 'src/web/parts'], ['src/web/', 'public/']);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^src\/server\/routes\.ts:12: the server claims every address under \/map\/, and src\/web\/map\/ holds the page's own files there/);
    assert.match(lines[0], /exact addresses/);
    assert.deepEqual(overlapLines(claims, ['public/map'], ['src/web/', 'public/']).length, 1, 'a folder under public/ too');
  });
});

describe('the main screen and the phases', () => {
  it('looks for the words or the element the project names, else anything shown', () => {
    assert.match(mainScreenShown('css:#app main'), /querySelector\("#app main"\)/);
    assert.match(mainScreenShown('Your routes'), /includes\("your routes"\)/);
    assert.match(mainScreenShown(), /innerText\.trim\(\)/);
  });
  it('walks the critical paths from pilot on, never in a prototype', () => {
    assert.deepEqual(['prototype', 'pilot', 'production'].map(criticalOn), [false, true, true]);
  });
});

describe('what counts as a broken page', () => {
  const res = (type: string, url: string, status: number, mimeType = 'text/javascript') => pageProblem('Network.responseReceived', { type, response: { url, status, mimeType } });
  it('a file of the page that comes back with an error', () => {
    assert.equal(res('Script', 'http://localhost:5/map/app.js', 404), '/map/app.js came back with 404');
    assert.equal(res('Stylesheet', 'http://localhost:5/s.css', 500, 'text/css'), '/s.css came back with 500');
    assert.equal(res('Fetch', 'http://localhost:5/api/me', 401, 'application/json'), null, 'a data request may be refused: signed out');
    assert.equal(res('Fetch', 'http://localhost:5/api/me', 503, 'application/json'), '/api/me came back with 503');
    assert.equal(res('Image', 'http://localhost:5/favicon.ico', 404, 'text/html'), null, 'the browser asks for that one itself');
  });
  it('a script that comes back as a page: a route took its address', () => {
    assert.equal(res('Script', 'http://localhost:5/map/app.js', 200, 'text/html'), '/map/app.js came back as text/html, not a script');
    assert.equal(res('Script', 'http://localhost:5/app.js', 200), null);
  });
  it('a file that never arrives, unless the page itself let it go', () => {
    const urls = new Map([['7', 'http://localhost:5/app.js']]);
    assert.equal(pageProblem('Network.loadingFailed', { requestId: '7', type: 'Script', errorText: 'net::ERR_CONNECTION_REFUSED' }, urls), '/app.js did not load (net::ERR_CONNECTION_REFUSED)');
    assert.equal(pageProblem('Network.loadingFailed', { requestId: '7', type: 'Script', errorText: 'net::ERR_ABORTED', canceled: true }, urls), null);
  });
  it('an error in the console or thrown by the page, in its first line', () => {
    assert.equal(pageProblem('Runtime.consoleAPICalled', { type: 'error', args: [{ value: 'no map' }, { value: 42 }] }), 'the console shows an error: no map 42');
    assert.equal(pageProblem('Runtime.consoleAPICalled', { type: 'log', args: [{ value: 'hi' }] }), null);
    assert.equal(pageProblem('Runtime.exceptionThrown', { exceptionDetails: { exception: { description: 'TypeError: x is undefined\n    at a.js:1' } } }), 'the page threw: TypeError: x is undefined');
    assert.equal(pageProblem('Log.entryAdded', { entry: { level: 'error', source: 'security', text: 'Refused to load the script' } }), 'the console shows an error: Refused to load the script');
    assert.equal(pageProblem('Log.entryAdded', { entry: { level: 'error', source: 'network', text: 'Failed to load resource' } }), null, 'read from the network events instead');
  });
});
