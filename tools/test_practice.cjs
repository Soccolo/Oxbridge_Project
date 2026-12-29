// Serve the repo at http://127.0.0.1:8765 and run with Node, Playwright and Chrome.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const site = process.env.SITE_URL || 'http://127.0.0.1:8765';

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(site+'/logic.html');
    assert.equal(await page.locator('#proof-audit ~ .q details.sol').count(),5);
    await page.goto(site+'/functions.html');
    await page.waitForSelector('#af-1-1 .katex');
    assert.equal(await page.locator('[id^="af-"] details.sol').count(),30);
    assert.equal(await page.locator('.q .katex-error').count(),0);

    // Check the worksheet keys independently of the web question data.
    const keys = {
      abstract1: 'DCEADEDBCEABCAD', abstract2: 'BDCECCDEABDACAE',
      targeted: 'ABEEABDCEABECDCABABEACBCEABBEADE', challenge: 'CDEEDCEEBEACDEDACCEB'
    };
    for (const [set,key] of Object.entries(keys)) {
      await page.goto(site+'/practice.html?set='+set);
      for (const [j,letter] of [...key].entries()) {
        assert((await page.locator('#progressText').textContent()).startsWith('Question '+(j+1)+' of '+key.length));
        const n = await page.locator('.opt').count();
        assert(n===5 || (set==='challenge' && n===6));
        await page.locator('.opt').nth('ABCDEF'.indexOf(letter)).click();
        assert.equal(await page.locator('.verdict.good').count(),1);
        assert.equal(await page.locator('#qArea .katex-error').count(),0);
        await page.click('#nextBtn');
      }
      assert.equal(await page.locator('.bigscore').textContent(),key.length+' / '+key.length);
    }
    await page.click('[data-topic=functions]');
    assert.match(await page.locator('#progressText').textContent(),/Question 1 of 10/);

    await page.goto(site+'/practice.html?set=abstract');
    const prompts = new Set();
    for (let round=0; round<2; round++) {
      if (round) await page.click('#againBtn');
      for (let i=0; i<10; i++) {
        assert.equal(await page.locator('#qArea .pill').textContent(),'Abstract functions');
        prompts.add(await page.locator('#qArea .q > p').textContent());
        assert.equal(await page.locator('.opt').count(),5);
        await page.locator('.opt').first().click();
        assert.equal(await page.locator('.opt.correct').count(),1);
        assert.equal(await page.locator('#qArea .katex-error').count(),0);
        await page.click('#nextBtn');
      }
      assert.match(await page.locator('.bigscore').textContent(),/\/ 10$/);
    }
    assert.equal(prompts.size,20);
    assert.deepEqual(errors,[]);
    console.log('PASS: proof checks, all four worksheet keys, scores and 20 distinct random abstract questions');
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
